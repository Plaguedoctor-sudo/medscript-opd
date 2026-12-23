import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { renderToBuffer } from '@react-pdf/renderer';
import { PrescriptionPDF } from '@/components/PrescriptionPDF';
import { loadDecryptedPrescriptionContext } from '@/lib/prescription-loader';
import { isAuthenticated, getCurrentUserRole, canDo } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { formatDigitalSealCode } from '@/lib/seal-formatter';
import {
  buildPrescriptionQrPayload,
  PrescriptionCopyType,
} from '@/lib/prescription-print-helpers';

const ALLOWED_COPY_LABELS = new Set<PrescriptionCopyType>([
  'PATIENT COPY',
  'PHARMACY COPY',
  'CLINIC RECORD',
  'NONE',
]);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authed = await isAuthenticated();
  const role = await getCurrentUserRole();

  if (!authed) {
    return NextResponse.json(
      { error: 'AUTHENTICATION_REQUIRED', message: 'Authentication required to export prescription PDF.' },
      { status: 401 }
    );
  }

  if (!canDo(role, 'prescription:view')) {
    await logAuditEvent({
      action: 'PRESCRIPTION_VIEWED',
      actorRole: role.toUpperCase(),
      details: 'Unauthorized prescription PDF export blocked (role lacks prescription:view)',
      status: 'FAILURE',
    });
    return NextResponse.json(
      { error: 'FORBIDDEN', message: 'Insufficient permission to view or export prescriptions.' },
      { status: 403 }
    );
  }

  const { id } = await params;
  const prescriptionId = parseInt(id, 10);
  if (!Number.isSafeInteger(prescriptionId) || prescriptionId <= 0) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

  const context = await loadDecryptedPrescriptionContext(prescriptionId);
  if (!context) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const pageSize = searchParams.get('pageSize') === 'A5' ? 'A5' : 'A4';
  const preprintedPad = searchParams.get('preprintedPad') === '1' || searchParams.get('preprintedPad') === 'true';
  const rawTopMargin = Number(searchParams.get('topMarginPt'));
  const topMarginPt =
    Number.isFinite(rawTopMargin) && rawTopMargin >= 10 && rawTopMargin <= 250
      ? rawTopMargin
      : 99;
  const rawCopyLabel = (searchParams.get('copyLabel') || 'PATIENT COPY') as PrescriptionCopyType;
  const copyLabel: PrescriptionCopyType = ALLOWED_COPY_LABELS.has(rawCopyLabel)
    ? rawCopyLabel
    : 'PATIENT COPY';
  const isInline = searchParams.get('inline') === '1';

  const { prescription, patient, settings, attendingDoctor } = context;
  const sealCode = prescription.signatureHash
    ? formatDigitalSealCode(prescription.signatureHash)
    : `RX-${prescription.id}`;
  const doctorRegNo = attendingDoctor?.regNumber || settings.regNumber || 'N/A';
  const issuedDate = prescription.createdAt
    ? new Date(prescription.createdAt).toISOString().split('T')[0]
    : '';

  const qrPayload = buildPrescriptionQrPayload({
    prescriptionId: prescription.id,
    sealCode,
    doctorRegNo,
    issuedDate,
  });

  let qrCodeDataUrl: string | null = null;
  try {
    qrCodeDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 140,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    });
  } catch {
    qrCodeDataUrl = null;
  }

  const pdfBuffer = await renderToBuffer(
    PrescriptionPDF({
      prescription,
      patient,
      settings,
      attendingDoctor,
      pageSize,
      preprintedPad,
      topMarginPt,
      copyLabel,
      qrCodeDataUrl,
    })
  );

  await logAuditEvent({
    action: isInline ? 'PRESCRIPTION_VIEWED' : 'PRESCRIPTION_PDF_DOWNLOADED',
    actorRole: role.toUpperCase(),
    details: `Prescription #${prescription.id} PDF (${pageSize}) ${isInline ? 'previewed' : 'downloaded'} (patientId=${patient.id})`,
    status: 'SUCCESS',
  });

  const safeName = patient.name.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Patient';
  const fileName = `Prescription_${safeName}_${prescription.id}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${isInline ? 'inline' : 'attachment'}; filename="${fileName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}
