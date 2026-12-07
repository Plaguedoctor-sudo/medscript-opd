'use client';

import { useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import { PDFViewer, PDFDownloadLink } from '@react-pdf/renderer';
import QRCode from 'qrcode';
import { PrescriptionPDF } from '@/components/PrescriptionPDF';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Printer,
  Edit,
  Download,
  Trash2,
  User,
  Loader2,
  AlertCircle,
  Settings,
  MessageCircle,
  Phone,
  Receipt,
  FileText,
  Eye,
  Calendar,
  PlusCircle,
  FlaskConical,
  Share2,
  ShieldCheck,
  HeartPulse,
  Thermometer,
  Wind,
  Weight,
  Ruler,
  Gauge,
  Droplets,
  Stethoscope,
  MapPin,
  ClipboardList,
  Pill,
  BadgeCheck,
  CalendarDays,
  Sparkles,
  CheckCircle2,
  Activity,
} from 'lucide-react';
import { deletePrescription } from '@/app/prescription/new/actions';
import { toast } from '@/components/ui/toast';
import { ClinicSettings, SafeClinicSettings, Patient, Prescription, Medication, UserRole } from '@/types';
import { formatDate } from '@/lib/utils';
import { formatDigitalSealCode } from '@/lib/seal-formatter';
import { DigitalRxSeal } from '@/components/DigitalRxSeal';
import { logClinicalAuditAction } from '@/app/login/actions';
import { PrescriptionDispatchModal } from '@/components/PrescriptionDispatchModal';
import { sendPrescriptionDirectly } from '@/lib/prescription-message';
import { LabEntryModal } from '@/app/labs/LabEntryModal';
import { canDo } from '@/lib/role-scope';
import { printElement, usePrintShortcut } from '@/lib/print-service';
import {
  formatDosageMeaning,
  parseInvestigationList,
  buildPrescriptionQrPayload,
  getPrescriptionPrintMarginCss,
  PrescriptionCopyType,
} from '@/lib/prescription-print-helpers';

interface AttendingDoctorInfo {
  name?: string | null;
  qualifications?: string | null;
  regNumber?: string | null;
  department?: string | null;
}

interface PrescriptionPreviewProps {
  prescription: Prescription;
  patient: Patient;
  settings: SafeClinicSettings | ClinicSettings;
  attendingDoctor?: AttendingDoctorInfo;
  isDefaultSettings?: boolean;
  userRole?: UserRole;
  autoPrint?: boolean;
  autoSend?: 'whatsapp' | 'sms' | null;
}

const emptySubscribe = () => () => {};

export default function PrescriptionPreview({
  prescription,
  patient,
  settings,
  attendingDoctor,
  isDefaultSettings,
  userRole = 'doctor',
  autoPrint = false,
  autoSend = null,
}: PrescriptionPreviewProps) {
  const router = useRouter();
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [viewMode, setViewMode] = useState<'letterhead' | 'pdf'>('letterhead');
  const [pageSize, setPageSize] = useState<'A4' | 'A5'>('A4');
  const [preprintedPad, setPreprintedPad] = useState<boolean>(false);
  const [padTopMm, setPadTopMm] = useState<number>(35);
  const [copyLabel, setCopyLabel] = useState<PrescriptionCopyType>('PATIENT COPY');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDispatchOpen, setIsDispatchOpen] = useState(false);
  const [dispatchChannel, setDispatchChannel] = useState<'whatsapp' | 'sms'>('whatsapp');

  const displayDoctorName = prescription.doctorName || attendingDoctor?.name || settings.doctorName || 'Doctor Name';
  const displayDoctorQualifications = attendingDoctor?.qualifications || settings.qualifications || '';
  const displayDoctorRegNo = attendingDoctor?.regNumber || settings.regNumber || 'N/A';
  const displayDoctorDept = attendingDoctor?.department || '';

  const sealCode = prescription.signatureHash
    ? formatDigitalSealCode(prescription.signatureHash)
    : `RX-${prescription.id}`;

  const fileName = `Prescription_${patient.name.replace(/\s+/g, '_')}_#${prescription.id}.pdf`;
  const printMarginCss = getPrescriptionPrintMarginCss(pageSize, preprintedPad, padTopMm);

  // Generate compact, zero-PHI verification QR code (PNG data URL) for printed & PDF prescriptions
  useEffect(() => {
    let active = true;
    const issuedDate = prescription.createdAt
      ? new Date(prescription.createdAt).toISOString().split('T')[0]
      : '';
    const payload = buildPrescriptionQrPayload({
      prescriptionId: prescription.id,
      sealCode,
      doctorRegNo: displayDoctorRegNo,
      issuedDate,
    });

    QRCode.toDataURL(payload, {
      width: 140,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrCodeDataUrl(url);
      })
      .catch(() => {
        if (active) setQrCodeDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [prescription.id, prescription.createdAt, sealCode, displayDoctorRegNo]);

  const handlePrintAudit = useCallback(() => {
    logClinicalAuditAction(
      'PRESCRIPTION_PRINTED',
      `Prescription #${prescription.id} printed (${pageSize}${preprintedPad ? ', preprinted pad' : ''}) for patient ${patient.name}`
    ).catch(() => {});
    toast.dismissAll?.();
    const target = document.getElementById('prescription-print-area');
    if (target) {
      printElement(target, {
        title: `Prescription_${patient.name.replace(/\s+/g, '_')}_#${prescription.id}`,
        pageSize,
        orientation: 'portrait',
        margin: printMarginCss,
      });
    } else {
      window.print();
    }
  }, [prescription.id, patient.name, pageSize, preprintedPad, printMarginCss]);

  usePrintShortcut(handlePrintAudit);

  // Cleanly dismiss any onscreen notifications before printing starts (including via Ctrl+P)
  useEffect(() => {
    const handleBeforePrint = () => {
      toast.dismissAll?.();
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => window.removeEventListener('beforeprint', handleBeforePrint);
  }, []);

  const handleDownloadPdfAudit = useCallback(() => {
    logClinicalAuditAction(
      'PRESCRIPTION_PDF_DOWNLOADED',
      `Prescription #${prescription.id} PDF downloaded for patient ${patient.name}`
    ).catch(() => {});
  }, [prescription.id, patient.name]);

  // Direct 1-Click WhatsApp or SMS Dispatch
  const handleDirectSend = useCallback((channel: 'whatsapp' | 'sms' = 'whatsapp') => {
    const rawDigits = (patient.phone || '').replace(/\D/g, '');
    if (rawDigits.length >= 10) {
      sendPrescriptionDirectly(prescription, patient, settings, { channel });
    } else {
      setDispatchChannel(channel);
      setIsDispatchOpen(true);
    }
  }, [prescription, patient, settings]);

  // Trigger print automatically if redirected from "Save & Print"
  useEffect(() => {
    if (autoPrint) {
      const timer = setTimeout(() => {
        handlePrintAudit();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [autoPrint, handlePrintAudit]);

  // Trigger 1-click WhatsApp send automatically if redirected from "Save & Send"
  useEffect(() => {
    if (autoSend) {
      const timer = setTimeout(() => {
        handleDirectSend(autoSend);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [autoSend, handleDirectSend]);

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this prescription? This action cannot be undone.')) {
      return;
    }

    setIsDeleting(true);
    try {
      await deletePrescription(prescription.id);
      toast.show({
        title: 'Prescription Deleted',
        description: 'The prescription record has been removed.',
        type: 'info',
      });
      router.push(`/patient/${patient.id}`);
    } catch {
      toast.show({
        title: 'Error',
        description: 'Failed to delete prescription.',
        type: 'error',
      });
      setIsDeleting(false);
    }
  };

  let medications: Medication[] = [];
  try {
    medications = JSON.parse(prescription.medications || '[]');
  } catch {
    medications = [];
  }

  const investigations = parseInvestigationList(prescription.labTests);

  const hasVitals = !!(
    prescription.weight ||
    prescription.height ||
    prescription.bmi ||
    prescription.bp ||
    prescription.pulse ||
    prescription.temp ||
    prescription.spo2 ||
    prescription.rbs ||
    prescription.respiratoryRate
  );

  const isA5 = pageSize === 'A5';
  const topMarginPt = Math.round(padTopMm * 2.83465);

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/60 via-[#eef4f8] to-teal-50/40 flex flex-col print:bg-white print:min-h-0 print:h-auto print:block">
      {/* Print-specific style overrides */}
      <style jsx global>{`
        @media print {
          @page {
            size: ${pageSize} portrait;
            margin: ${printMarginCss};
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-hidden,
          .print\\:hidden,
          [data-base-ui-portal],
          [data-base-ui-portal] *,
          [data-slot^="toast"],
          [data-slot^="toast"] *,
          [role="region"][aria-label="Notifications"],
          [role="region"][aria-label="Notifications"] *,
          [data-slot="toast-viewport"],
          [data-slot="toast-portal"],
          [data-slot="toast"],
          [data-slot="toast-content"],
          [data-slot="toast-title"],
          [data-slot="toast-description"] {
            display: none !important;
            visibility: hidden !important;
            opacity: 0 !important;
            height: 0 !important;
            width: 0 !important;
            max-height: 0 !important;
            max-width: 0 !important;
            overflow: hidden !important;
            position: absolute !important;
            left: -99999px !important;
            top: -99999px !important;
          }
          .print-block,
          .print\\:block {
            display: block !important;
          }
          .prescription-sheet {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
            min-height: 0 !important;
            border-radius: 0 !important;
          }
          tr, .avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Primary Top Print & Navigation Bar - Hidden on Print */}
      <header className="bg-card/95 backdrop-blur-sm border-b border-border shadow-2xs print:hidden sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/">
              <Button variant="ghost" size="icon" title="Back to Dashboard" className="h-9 w-9 text-slate-600">
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                  Prescription #{prescription.id}
                </h1>
                {patient.regNo && (
                  <span className="font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200 text-[11px] font-semibold">
                    UHID: {patient.regNo}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                <Link href={`/patient/${patient.id}`} className="text-slate-700 hover:text-slate-950 hover:underline flex items-center gap-1 font-semibold">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  {patient.name}
                </Link>
                <span>•</span>
                <span>{prescription.createdAt ? formatDate(prescription.createdAt) : 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Print Configuration & Primary Export Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Toggle */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setViewMode('letterhead')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  viewMode === 'letterhead'
                    ? 'bg-white text-sky-700 font-semibold shadow-2xs ring-1 ring-sky-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> Letterhead
              </button>
              <button
                type="button"
                onClick={() => setViewMode('pdf')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  viewMode === 'pdf'
                    ? 'bg-white text-violet-700 font-semibold shadow-2xs ring-1 ring-violet-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" /> PDF View
              </button>
            </div>

            {/* Paper Size Selector */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setPageSize('A4')}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  pageSize === 'A4'
                    ? 'bg-white text-teal-700 font-semibold shadow-2xs ring-1 ring-teal-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                A4
              </button>
              <button
                type="button"
                onClick={() => setPageSize('A5')}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  pageSize === 'A5'
                    ? 'bg-white text-teal-700 font-semibold shadow-2xs ring-1 ring-teal-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                A5
              </button>
            </div>

            {/* Copy Label Selector */}
            <select
              value={copyLabel}
              onChange={(e) => setCopyLabel(e.target.value as PrescriptionCopyType)}
              aria-label="Prescription Copy Stamp"
              title="Select printed copy watermark label"
              className="h-8 px-2 text-xs rounded-lg border border-teal-200 bg-teal-50 text-teal-800 font-medium focus:outline-none focus:ring-2 focus:ring-teal-300 cursor-pointer"
            >
              <option value="PATIENT COPY">Patient Copy</option>
              <option value="PHARMACY COPY">Pharmacy Copy</option>
              <option value="CLINIC RECORD">Clinic Record</option>
              <option value="NONE">No Copy Label</option>
            </select>

            {/* Pre-printed Pad Stationery Mode Toggle */}
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreprintedPad((prev) => !prev)}
                className={`h-8 gap-1 text-xs border transition-colors cursor-pointer ${
                  preprintedPad
                    ? 'bg-amber-50 border-amber-300 text-amber-900 font-semibold'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title="Toggle Pre-printed Pad Mode (hides digital header to print onto clinic stationery)"
              >
                Pad Mode {preprintedPad ? `(${padTopMm}mm)` : ''}
              </Button>
              {preprintedPad && (
                <select
                  value={padTopMm}
                  onChange={(e) => setPadTopMm(Number(e.target.value))}
                  aria-label="Pre-printed pad top clearance"
                  className="h-8 px-1.5 text-xs rounded-lg border border-amber-300 bg-amber-50 text-amber-900 font-mono cursor-pointer"
                  title="Top margin clearance for physical letterhead pad"
                >
                  <option value={25}>25mm</option>
                  <option value={35}>35mm</option>
                  <option value={45}>45mm</option>
                  <option value={55}>55mm</option>
                </select>
              )}
            </div>

            {/* Primary Print Button */}
            <Button
              size="sm"
              onClick={handlePrintAudit}
              className="h-8 gap-1.5 bg-gradient-to-r from-[#0b3c5d] to-[#0e7490] hover:from-[#0a3552] hover:to-[#0c637d] text-white font-semibold shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Print Rx
            </Button>

            {/* PDF Download */}
            {isClient && (
              <PDFDownloadLink
                document={
                  <PrescriptionPDF
                    prescription={prescription}
                    patient={patient}
                    settings={settings}
                    attendingDoctor={attendingDoctor}
                    pageSize={pageSize}
                    preprintedPad={preprintedPad}
                    topMarginPt={topMarginPt}
                    copyLabel={copyLabel}
                    qrCodeDataUrl={qrCodeDataUrl}
                  />
                }
                fileName={fileName}
                onClick={handleDownloadPdfAudit}
              >
                {({ loading }) => (
                  <Button variant="outline" size="sm" disabled={loading} className="h-8 gap-1.5 text-indigo-700 border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100 cursor-pointer">
                    <Download className="w-4 h-4" />
                    {loading ? 'Preparing...' : 'PDF'}
                  </Button>
                )}
              </PDFDownloadLink>
            )}
          </div>
        </div>

        {/* Secondary Clinical & Dispatch Action Strip */}
        <div className="border-t border-teal-100 bg-gradient-to-r from-sky-50/80 via-white to-teal-50/70">
          <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                onClick={() => handleDirectSend('whatsapp')}
                className="h-7 gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-xs shadow-2xs cursor-pointer"
                title={patient.phone ? `Send directly to ${patient.phone} via WhatsApp` : 'Send Prescription via WhatsApp'}
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Rx
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDirectSend('sms')}
                className="h-7 gap-1.5 text-slate-700 border-slate-200 hover:bg-slate-100 text-xs cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-teal-600" /> SMS Rx
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDispatchChannel('whatsapp');
                  setIsDispatchOpen(true);
                }}
                className="h-7 px-2 text-slate-600 hover:text-slate-900 text-xs cursor-pointer"
              >
                Preview Message
              </Button>

              <span className="text-slate-300 mx-1">|</span>

              {canDo(userRole, 'lab:order') && (
                <LabEntryModal
                  initialPatient={patient}
                  initialPatientId={patient.id}
                  prescriptionId={prescription.id}
                  preselectedTestName={prescription.labTests ? prescription.labTests.split(/,|\n/)[0]?.trim() : undefined}
                  triggerButton={
                    <Button variant="outline" size="sm" className="h-7 gap-1.5 text-slate-700 border-slate-200 hover:bg-slate-100 text-xs cursor-pointer">
                      <FlaskConical className="w-3.5 h-3.5 text-amber-600" /> Lab Order
                    </Button>
                  }
                />
              )}

              <Link href={`/billing?patientId=${patient.id}&prescriptionId=${prescription.id}`}>
                <Button variant="outline" size="sm" className="h-7 gap-1.5 text-slate-700 border-slate-200 hover:bg-slate-100 text-xs cursor-pointer">
                  <Receipt className="w-3.5 h-3.5 text-indigo-600" /> Bill / Invoice
                </Button>
              </Link>

              <a
                href={`/api/fhir/R4/Bundle/${prescription.id}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Export standard HL7 FHIR R4 Bundle for ABDM National Health Interoperability"
              >
                <Button variant="outline" size="sm" className="h-7 gap-1.5 text-slate-700 border-slate-200 hover:bg-slate-100 text-xs cursor-pointer">
                  <Share2 className="w-3.5 h-3.5 text-violet-600" /> FHIR R4
                </Button>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(userRole === 'admin_doctor' || userRole === 'doctor') ? (
                <>
                  <Link href={`/prescription/${prescription.id}/edit`}>
                    <Button variant="outline" size="sm" className="h-7 gap-1.5 text-slate-700 text-xs cursor-pointer">
                      <Edit className="w-3.5 h-3.5" /> Edit
                    </Button>
                  </Link>

                  <Link href={`/prescription/new?patientId=${patient.id}`}>
                    <Button size="sm" variant="outline" className="h-7 gap-1.5 text-slate-800 border-slate-300 hover:bg-slate-100 text-xs cursor-pointer">
                      <PlusCircle className="w-3.5 h-3.5" /> New Consultation
                    </Button>
                  </Link>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="h-7 text-rose-700 hover:bg-rose-50 hover:text-rose-800 gap-1 text-xs cursor-pointer"
                  >
                    {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    Delete
                  </Button>
                </>
              ) : (
                <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-md">
                  Receptionist View Only
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Active Letterhead Summary Strip - Screen Only */}
      <div className="bg-white/80 border-b border-slate-200 px-4 py-1.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 print:hidden">
        <div className="max-w-6xl mx-auto w-full flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 font-semibold text-[#0b3c5d]"><Sparkles className="w-3 h-3 text-teal-600" />{settings.clinicName || 'Clinic OPD'}</span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-700 font-medium">{displayDoctorName}</span>
            {displayDoctorQualifications && <span className="text-slate-500">({displayDoctorQualifications})</span>}
            {displayDoctorRegNo && (
              <>
                <span className="text-slate-300">•</span>
                <span className="font-mono text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 text-[11px]">
                  Reg: {displayDoctorRegNo}
                </span>
              </>
            )}
          </div>
          <Link href="/settings" className="text-slate-600 hover:text-slate-900 hover:underline flex items-center gap-1 font-medium">
            <Settings className="w-3.5 h-3.5" />
            Letterhead Settings
          </Link>
        </div>
      </div>

      {/* Fallback Notice Banner - Screen Only */}
      {isDefaultSettings && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-amber-900 text-xs print:hidden">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Using default letterhead profile. Configure doctor qualifications, medical registration number, and clinic logo in Settings.
            </span>
          </div>
          <Link href="/settings">
            <Button size="sm" variant="outline" className="h-7 text-xs bg-white border-amber-300 hover:bg-amber-100 text-amber-900 shrink-0">
              Configure Settings
            </Button>
          </Link>
        </div>
      )}

      {/* Main Workspace & Paper Preview */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 print:p-0">
        <div className="max-w-5xl mx-auto space-y-4 print:max-w-none print:space-y-0">
          {/* Digital Seal Verification Badge (Screen Only) */}
          <div className="print:hidden">
            <DigitalRxSeal
              prescriptionId={prescription.id}
              initialSignatureHash={prescription.signatureHash}
            />
          </div>

          {/* VIEW MODE 1: High-Resolution Print-Ready Prescription Sheet */}
          <div className="flex justify-center print:block">
            <div
              id="prescription-print-area"
              data-printable-document="true"
              className={`prescription-sheet bg-white rounded-sm shadow-lg border border-slate-300/90 text-slate-900 font-sans w-full transition-all print:shadow-none print:border-none ${
                isA5
                  ? 'max-w-[148mm] min-h-[210mm] p-6 sm:p-7 text-[11px]'
                  : 'max-w-[210mm] min-h-[297mm] p-8 sm:p-11 text-xs'
              } ${viewMode === 'letterhead' ? 'block' : 'hidden print:block'}`}
              style={preprintedPad ? { paddingTop: `${padTopMm}mm` } : undefined}
            >
              {/* Pre-printed stationery alert banner (screen only) */}
              {preprintedPad && (
                <div className="mb-4 p-2.5 bg-amber-50 border border-amber-200 rounded-md text-amber-900 text-xs flex items-center justify-between print:hidden">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      <strong>Pre-printed Stationery Mode:</strong> Digital letterhead suppressed with{' '}
                      <span className="font-mono font-bold">{padTopMm}mm</span> top offset.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreprintedPad(false)}
                    className="text-amber-800 underline font-semibold shrink-0 hover:text-amber-950 ml-2 cursor-pointer"
                  >
                    Turn Off
                  </button>
                </div>
              )}

              {/* Brand accent rule — printed in full colour */}
              <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-[#0b3c5d] via-[#0e7490] to-[#10b981] mb-3 print:mb-2" />

              {/* Optional Copy Watermark Pill */}
              {copyLabel !== 'NONE' && (
                <div className="flex justify-end mb-2">
                  <span className="inline-flex items-center gap-1 text-[8.5px] font-bold tracking-[0.16em] uppercase text-[#0b3c5d] bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full">
                    <BadgeCheck className="w-2.5 h-2.5 text-[#0e7490]" /> {copyLabel}
                  </span>
                </div>
              )}

              {/* Institutional Letterhead Header - Hidden on Pre-printed Pad Mode */}
              {!preprintedPad && (
                <header className={`${isA5 ? 'pb-3 mb-3.5' : 'pb-4 mb-5'} border-b-2 border-[#0e7490]`}>
                  <div className="flex justify-between items-start gap-4">
                    {/* Doctor Identity */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`${isA5 ? 'w-6 h-6' : 'w-8 h-8'} rounded-lg bg-[#0b3c5d] text-white flex items-center justify-center shadow-sm shrink-0`}>
                          <Stethoscope className={isA5 ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                        </span>
                        <h1 className={`${isA5 ? 'text-base' : 'text-xl'} font-bold text-[#0b3c5d] tracking-tight leading-snug`}>
                          {displayDoctorName}
                        </h1>
                      </div>
                      {displayDoctorQualifications && (
                        <p className={`${isA5 ? 'text-[10.5px]' : 'text-xs'} font-semibold text-teal-700 mt-1`}>
                          {displayDoctorQualifications}
                        </p>
                      )}
                      {displayDoctorDept && (
                        <p className="text-[10px] text-slate-600 font-medium">{displayDoctorDept}</p>
                      )}
                      <p className="inline-flex items-center gap-1 text-[9.5px] text-emerald-800 font-semibold mt-1 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                        <BadgeCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="font-mono">Reg. No: {displayDoctorRegNo}</span>
                      </p>
                    </div>

                    {/* Clinic Logo */}
                    {settings.logoUrl && (
                      <div className={`${isA5 ? 'w-12 h-12' : 'w-16 h-16'} rounded-full border-2 border-teal-200 bg-white p-1 flex items-center justify-center shrink-0 shadow-sm`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={settings.logoUrl}
                          alt="Clinic Logo"
                          className="max-h-full max-w-full object-contain rounded-full"
                        />
                      </div>
                    )}

                    {/* Facility Identity */}
                    <div className="flex-1 min-w-0 text-right">
                      <h2 className={`${isA5 ? 'text-sm' : 'text-lg'} font-bold text-[#0e7490] uppercase tracking-tight leading-snug`}>
                        {settings.clinicName || 'Clinic OPD'}
                      </h2>
                      {settings.address && (
                        <p className="text-[10px] text-slate-600 mt-0.5 whitespace-pre-line leading-relaxed">
                          <MapPin className="w-2.5 h-2.5 inline-block mr-0.5 text-teal-600" />
                          {settings.address}
                        </p>
                      )}
                      {settings.contact && (
                        <p className="text-[10.5px] text-[#0b3c5d] mt-0.5 font-semibold inline-flex items-center gap-1">
                          <Phone className="w-2.5 h-2.5 text-teal-600" /> {settings.contact}
                        </p>
                      )}
                    </div>
                  </div>
                </header>
              )}

              {/* Structured Patient & Visit Identification Grid */}
              <section className={`relative overflow-hidden rounded-md border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-teal-50 ${isA5 ? 'p-2.5 mb-3' : 'p-3.5 mb-4'} avoid-break`}>
                <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#0b3c5d] to-[#10b981]" />
                <div className="pl-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2">
                    <div>
                      <span className="text-[9px] text-sky-700 uppercase font-bold tracking-wider flex items-center gap-1">
                        <User className="w-2.5 h-2.5 text-sky-600" /> Patient Name
                      </span>
                      <span className={`${isA5 ? 'text-xs' : 'text-sm'} font-bold text-slate-950`}>
                        {patient.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] text-sky-700 uppercase font-bold tracking-wider flex items-center gap-1">
                        <CalendarDays className="w-2.5 h-2.5 text-sky-600" /> Age / Sex
                      </span>
                      <span className="font-semibold text-slate-800">
                        {patient.age} Yrs / {patient.gender}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] text-sky-700 uppercase font-bold tracking-wider flex items-center gap-1">
                        <BadgeCheck className="w-2.5 h-2.5 text-sky-600" /> UHID / Reg. No.
                      </span>
                      <span className="font-mono font-bold text-[#0b3c5d] bg-white/70 border border-sky-200 rounded px-1.5 py-0.2 inline-block">
                        {patient.regNo || `ID #${patient.id}`}
                      </span>
                    </div>
                    <div className="text-left sm:text-right">
                      <span className="text-[9px] text-sky-700 uppercase font-bold tracking-wider block">
                        Rx #{prescription.id} &bull; Date
                      </span>
                      <span className="font-semibold text-slate-900">
                        {prescription.createdAt ? formatDate(prescription.createdAt) : 'N/A'}
                      </span>
                    </div>
                  </div>

                  {(patient.phone || patient.abhaId || patient.bloodGroup) && (
                    <div className="mt-2 pt-2 border-t border-sky-200/80 flex flex-wrap gap-x-5 gap-y-1 text-[10.5px] text-slate-600">
                      {patient.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-2.5 h-2.5 text-teal-600" />
                          <strong className="text-slate-700">Contact:</strong> {patient.phone}
                        </span>
                      )}
                      {patient.bloodGroup && (
                        <span className="inline-flex items-center gap-1">
                          <Droplets className="w-2.5 h-2.5 text-rose-600" />
                          <strong className="text-slate-700">Blood Group:</strong>{' '}
                          <span className="font-bold text-rose-700">{patient.bloodGroup}</span>
                        </span>
                      )}
                      {patient.abhaId && (
                        <span className="inline-flex items-center gap-1">
                          <ShieldCheck className="w-2.5 h-2.5 text-emerald-600" />
                          <strong className="text-slate-700">ABHA ID:</strong>{' '}
                          <span className="font-mono text-slate-800">{patient.abhaId}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {patient.allergies && (
                    <div className="mt-2 px-2.5 py-1 bg-rose-50 border border-rose-200 rounded-xs text-[10.5px] font-bold text-rose-900 flex items-center gap-1.5">
                      <AlertCircle className="w-3 h-3 text-rose-600 shrink-0" />
                      KNOWN ALLERGIES: {patient.allergies}
                    </div>
                  )}
                </div>
              </section>

              {/* Clinical Vitals Strip (if recorded) */}
              {hasVitals && (
                <section
                  className={`rounded-md border border-teal-200 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/80 ${
                    isA5 ? 'px-2.5 py-1.5 mb-3 text-[10px]' : 'px-3.5 py-2 mb-4 text-[11px]'
                  } flex flex-wrap items-center gap-1.5 tabular-nums avoid-break`}
                >
                  {prescription.bp && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-1.5 py-0.5">
                      <Activity className="w-3 h-3 text-rose-600" />
                      <span className="text-rose-700 font-bold uppercase text-[8.5px] tracking-wide">BP</span>
                      <span className="font-bold text-slate-900">{prescription.bp} mmHg</span>
                    </div>
                  )}
                  {prescription.pulse && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-1.5 py-0.5">
                      <HeartPulse className="w-3 h-3 text-rose-600" />
                      <span className="text-rose-700 font-bold uppercase text-[8.5px] tracking-wide">Pulse</span>
                      <span className="font-bold text-slate-900">{prescription.pulse} bpm</span>
                    </div>
                  )}
                  {prescription.temp && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-white px-1.5 py-0.5">
                      <Thermometer className="w-3 h-3 text-amber-600" />
                      <span className="text-amber-700 font-bold uppercase text-[8.5px] tracking-wide">Temp</span>
                      <span className="font-bold text-slate-900">
                        {prescription.temp.includes('°') ? prescription.temp : `${prescription.temp} °C`}
                      </span>
                    </div>
                  )}
                  {prescription.spo2 && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-cyan-200 bg-white px-1.5 py-0.5">
                      <Wind className="w-3 h-3 text-cyan-600" />
                      <span className="text-cyan-700 font-bold uppercase text-[8.5px] tracking-wide">SpO₂</span>
                      <span className="font-bold text-slate-900">{prescription.spo2}%</span>
                    </div>
                  )}
                  {prescription.weight && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-white px-1.5 py-0.5">
                      <Weight className="w-3 h-3 text-violet-600" />
                      <span className="text-violet-700 font-bold uppercase text-[8.5px] tracking-wide">Wt</span>
                      <span className="font-bold text-slate-900">{prescription.weight} kg</span>
                    </div>
                  )}
                  {prescription.height && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-1.5 py-0.5">
                      <Ruler className="w-3 h-3 text-indigo-600" />
                      <span className="text-indigo-700 font-bold uppercase text-[8.5px] tracking-wide">Ht</span>
                      <span className="font-bold text-slate-900">{prescription.height} cm</span>
                    </div>
                  )}
                  {prescription.bmi && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-white px-1.5 py-0.5">
                      <Gauge className="w-3 h-3 text-teal-600" />
                      <span className="text-teal-700 font-bold uppercase text-[8.5px] tracking-wide">BMI</span>
                      <span className="font-bold text-slate-900">{prescription.bmi}</span>
                    </div>
                  )}
                  {prescription.rbs && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-white px-1.5 py-0.5">
                      <Droplets className="w-3 h-3 text-orange-600" />
                      <span className="text-orange-700 font-bold uppercase text-[8.5px] tracking-wide">RBS</span>
                      <span className="font-bold text-slate-900">{prescription.rbs} mg/dL</span>
                    </div>
                  )}
                  {prescription.respiratoryRate && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-white px-1.5 py-0.5">
                      <Wind className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700 font-bold uppercase text-[8.5px] tracking-wide">RR</span>
                      <span className="font-bold text-slate-900">{prescription.respiratoryRate}/min</span>
                    </div>
                  )}
                </section>
              )}

              {/* Clinical Assessment: Chief Complaints, History, Diagnosis */}
              {(prescription.chiefComplaints || prescription.clinicalHistory || prescription.diagnosis) && (
                <section className={`${isA5 ? 'space-y-2 mb-3' : 'space-y-2.5 mb-4'}`}>
                  {prescription.chiefComplaints && (
                    <div className="avoid-break">
                      <h3 className="text-[10px] font-bold uppercase tracking-wider text-teal-800 border-b border-teal-200 pb-0.5 mb-1 flex items-center gap-1">
                        <ClipboardList className="w-3 h-3 text-teal-600" /> Chief Complaints (C/O)
                      </h3>
                      <p className="text-slate-800 leading-relaxed whitespace-pre-line">{prescription.chiefComplaints}</p>
                    </div>
                  )}
                  {prescription.clinicalHistory && (
                    <div className="avoid-break">
                      <h3 className="text-[10px] font-bold uppercase tracking-wider text-teal-800 border-b border-teal-200 pb-0.5 mb-1 flex items-center gap-1">
                        <FileText className="w-3 h-3 text-teal-600" /> Clinical History (H/O)
                      </h3>
                      <p className="text-slate-800 leading-relaxed whitespace-pre-line">{prescription.clinicalHistory}</p>
                    </div>
                  )}
                  {prescription.diagnosis && (
                    <div className="relative overflow-hidden rounded-md border border-teal-200 bg-gradient-to-r from-teal-50 via-sky-50 to-white px-3 py-2 avoid-break">
                      <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#0e7490] to-[#10b981]" />
                      <div className="flex items-start gap-2 pl-1.5">
                        <span className="w-6 h-6 rounded-md bg-[#0e7490] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Stethoscope className="w-3.5 h-3.5" />
                        </span>
                        <div>
                          <h3 className="text-[9.5px] font-bold uppercase tracking-wider text-teal-700">
                            Provisional / Clinical Diagnosis
                          </h3>
                          <p className={`${isA5 ? 'text-xs' : 'text-sm'} font-bold text-[#0b3c5d] leading-snug mt-0.5`}>
                            {prescription.diagnosis}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Prescribed Medications (Rx) Table */}
              <section className={isA5 ? 'my-3' : 'my-4'}>
                <div className="flex items-center justify-between mb-1.5 pb-1 border-b-2 border-[#0e7490]">
                  <div className="flex items-center gap-2">
                    <span className={`${isA5 ? 'w-6 h-6' : 'w-8 h-8'} rounded-lg bg-[#0e7490] text-white flex items-center justify-center shadow-sm`}>
                      <Pill className={isA5 ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className={`${isA5 ? 'text-base' : 'text-xl'} font-serif font-bold text-[#0b3c5d] leading-none`}>
                        ℞
                      </span>
                      <h3 className={`${isA5 ? 'text-xs' : 'text-sm'} font-bold uppercase tracking-wider text-[#0b3c5d]`}>
                        Prescribed Medications
                      </h3>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-full px-2 py-0.5">
                    <CheckCircle2 className="w-2.5 h-2.5" />
                    {medications.length} {medications.length === 1 ? 'Item' : 'Items'}
                  </span>
                </div>

                <table className={`w-full border-collapse border border-teal-200 text-left ${isA5 ? 'text-[10.5px]' : 'text-xs'}`}>
                  <thead className="bg-gradient-to-r from-teal-100 via-sky-100 to-cyan-100 font-bold text-[#0b3c5d] uppercase text-[9px] tracking-wider">
                    <tr>
                      <th className={`${isA5 ? 'py-1.5 px-1.5 w-7' : 'py-2 px-2 w-9'} border-r border-teal-200/70 text-center`}>#</th>
                      <th className={`${isA5 ? 'py-1.5 px-2' : 'py-2 px-2.5'} border-r border-teal-200/70`}>Medicine &amp; Composition</th>
                      <th className={`${isA5 ? 'py-1.5 px-1.5 w-16' : 'py-2 px-2.5 w-22'} border-r border-teal-200/70`}>Strength</th>
                      <th className={`${isA5 ? 'py-1.5 px-1.5 w-24' : 'py-2 px-2.5 w-32'} border-r border-teal-200/70`}>Dosage</th>
                      <th className={`${isA5 ? 'py-1.5 px-1.5 w-20' : 'py-2 px-2.5 w-26'} border-r border-teal-200/70`}>Timing</th>
                      <th className={`${isA5 ? 'py-1.5 px-1.5 w-16' : 'py-2 px-2.5 w-22'}`}>Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {medications.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-4 text-center text-slate-400 italic">
                          No medications prescribed.
                        </td>
                      </tr>
                    ) : (
                      medications.map((m, idx) => {
                        const dosageMeaning = formatDosageMeaning(m.dosage);
                        return (
                          <tr
                            key={idx}
                            className={`border-b border-teal-100 last:border-b-0 ${idx % 2 === 1 ? 'bg-sky-50/50' : 'bg-white'}`}
                          >
                            <td className={`${isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'} border-r border-teal-100 text-center align-top`}>
                              <span className={`${isA5 ? 'w-4 h-4 text-[9px]' : 'w-5 h-5 text-[10px]'} inline-flex items-center justify-center rounded-full bg-teal-50 text-teal-700 border border-teal-200 font-bold`}>
                                {idx + 1}
                              </span>
                            </td>
                            <td className={`${isA5 ? 'py-1.5 px-2' : 'py-2 px-2.5'} border-r border-teal-100 align-top`}>
                              <div className={`font-bold text-[#0b3c5d] ${isA5 ? 'text-[11px]' : 'text-[13px]'} leading-snug`}>
                                {m.prefix ? `${m.prefix} ` : ''}
                                {m.name}
                              </div>
                              {m.genericName && (
                                <div className="text-[10px] text-violet-600 font-mono uppercase mt-0.5 leading-tight">
                                  ({m.genericName})
                                </div>
                              )}
                              {m.instruction && (
                                <div className="text-[10.5px] text-slate-600 font-medium mt-0.5 italic">
                                  Note: {m.instruction}
                                </div>
                              )}
                            </td>
                            <td className={`${isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2.5'} border-r border-teal-100 text-slate-800 font-medium align-top`}>
                              {m.strength || '—'}
                            </td>
                            <td className={`${isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2.5'} border-r border-teal-100 align-top`}>
                              <span className="inline-block font-bold text-[#0b3c5d] font-mono bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5">
                                {m.dosage || '—'}
                              </span>
                              {dosageMeaning && (
                                <div className="text-[9.5px] text-teal-700 leading-tight mt-0.5 font-medium">
                                  {dosageMeaning}
                                </div>
                              )}
                            </td>
                            <td className={`${isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2.5'} border-r border-teal-100 align-top`}>
                              <span className="inline-block text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 font-medium">
                                {m.timing || '—'}
                              </span>
                            </td>
                            <td className={`${isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2.5'} align-top`}>
                              <span className="inline-block text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 font-medium">
                                {m.duration || '—'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </section>

              {/* Advice, Recommended Investigations & Follow-Up */}
              {(prescription.advice || investigations.length > 0 || prescription.followUpDate) && (
                <section className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${isA5 ? 'my-3' : 'my-4'} avoid-break`}>
                  {prescription.advice && (
                    <div className="rounded-md p-2.5 border border-emerald-200 bg-emerald-50/70">
                      <h4 className="font-bold text-emerald-800 text-[10px] uppercase tracking-wider mb-1 flex items-center gap-1">
                        <HeartPulse className="w-3 h-3 text-emerald-600" /> Advice &amp; Precautions
                      </h4>
                      <p className="text-slate-800 whitespace-pre-line leading-relaxed">
                        {prescription.advice}
                      </p>
                    </div>
                  )}

                  {investigations.length > 0 && (
                    <div className="rounded-md p-2.5 border border-amber-200 bg-amber-50/70">
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-bold text-amber-800 text-[10px] uppercase tracking-wider flex items-center gap-1">
                          <FlaskConical className="w-3 h-3 text-amber-600" /> Recommended Investigations
                        </h4>
                        {canDo(userRole, 'lab:order') && (
                          <div className="print:hidden">
                            <LabEntryModal
                              initialPatient={patient}
                              initialPatientId={patient.id}
                              prescriptionId={prescription.id}
                              preselectedTestName={investigations[0]}
                              triggerButton={
                                <Button variant="ghost" size="sm" className="h-5 px-1.5 text-[10px] text-amber-900 hover:bg-amber-100 font-semibold gap-1">
                                  <FlaskConical className="w-3 h-3" /> Enter Results
                                </Button>
                              }
                            />
                          </div>
                        )}
                      </div>
                      <ol className="list-decimal list-inside space-y-0.5 text-slate-800 leading-snug marker:text-amber-600 marker:font-bold">
                        {investigations.map((testName, idx) => (
                          <li key={idx}>{testName}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {prescription.followUpDate && (
                    <div className="col-span-1 sm:col-span-2 rounded-md bg-gradient-to-r from-indigo-50 to-violet-50 px-3 py-2 border border-indigo-200 flex items-center justify-between">
                      <span className="text-[10.5px] font-bold text-indigo-800 uppercase tracking-wider flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-indigo-600 print:hidden" /> Next Clinical Follow-Up Date
                      </span>
                      <span className="text-xs font-bold text-indigo-950 bg-white/70 border border-indigo-200 rounded px-2 py-0.5">
                        {formatDate(prescription.followUpDate)}
                      </span>
                    </div>
                  )}
                </section>
              )}

              {/* Authoritative Doctor Signature Block & QR Verification Footer */}
              <footer className={`${isA5 ? 'mt-6 pt-4' : 'mt-10 pt-5'} border-t-2 border-[#0e7490] avoid-break`}>
                <div className="flex justify-between items-end gap-4">
                  {/* Verification QR & Tamper-Evident Digital Seal */}
                  <div className="flex items-center gap-3 min-w-0">
                    {qrCodeDataUrl ? (
                      <div className="p-1 bg-white border-2 border-teal-200 rounded-md shrink-0 shadow-sm">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={qrCodeDataUrl}
                          alt="Prescription Verification QR"
                          className={isA5 ? 'w-11 h-11' : 'w-14 h-14'}
                        />
                      </div>
                    ) : null}
                    <div className="text-[9.5px] text-slate-600 font-mono space-y-0.5 leading-tight">
                      <p className="font-bold text-teal-800 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        Digital Seal: {sealCode}
                      </p>
                      <p className="font-sans text-[9.5px] text-slate-600">
                        Valid Electronic Medical Prescription &bull; Tamper-Evident Record
                      </p>
                      <p className="font-sans text-[8.5px] text-slate-400">
                        {!preprintedPad ? `${settings.clinicName || 'MedScript OPD'} • ` : ''}Rx #{prescription.id}
                      </p>
                    </div>
                  </div>

                  {/* Physician Signature Area */}
                  <div className={`text-right ${isA5 ? 'w-40' : 'w-56'} shrink-0`}>
                    <div className={`border-t-2 border-[#0b3c5d] pt-1.5 ${isA5 ? 'mt-7' : 'mt-10'}`}>
                      <p className={`font-bold text-[#0b3c5d] ${isA5 ? 'text-xs' : 'text-sm'}`}>
                        {displayDoctorName}
                      </p>
                      {displayDoctorQualifications && (
                        <p className="text-[9.5px] text-teal-700 font-medium">{displayDoctorQualifications}</p>
                      )}
                      <p className="text-[9.5px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">
                        Reg: {displayDoctorRegNo} &bull; Signature / Stamp
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 pt-1.5 border-t border-dashed border-slate-300 flex items-center justify-between gap-2 text-[8px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5 text-teal-600" />
                    {settings.clinicName || 'MedScript OPD'} &bull; Evidence-based care, digitally sealed.
                  </span>
                  <span className="font-mono">Rx #{prescription.id} &bull; {sealCode}</span>
                </div>
              </footer>
            </div>
          </div>

          {/* VIEW MODE 2: PDF Canvas View (Optional) */}
          {viewMode === 'pdf' && (
            <div className="h-[780px] bg-white shadow-lg rounded-xl overflow-hidden border border-slate-300 print:hidden">
              {isClient ? (
                <PDFViewer
                  key={`${prescription.id}-${settings?.doctorName}-${settings?.clinicName}-${pageSize}-${preprintedPad}-${padTopMm}-${copyLabel}-${Boolean(qrCodeDataUrl)}`}
                  width="100%"
                  height="100%"
                  style={{ border: 'none' }}
                  showToolbar={true}
                >
                  <PrescriptionPDF
                    prescription={prescription}
                    patient={patient}
                    settings={settings}
                    attendingDoctor={attendingDoctor}
                    pageSize={pageSize}
                    preprintedPad={preprintedPad}
                    topMarginPt={topMarginPt}
                    copyLabel={copyLabel}
                    qrCodeDataUrl={qrCodeDataUrl}
                  />
                </PDFViewer>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-500 gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-slate-600" />
                  <span>Rendering PDF document...</span>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* WhatsApp & SMS Clinical Prescription Dispatch Modal */}
      <PrescriptionDispatchModal
        prescription={prescription}
        patient={patient}
        settings={settings}
        isOpen={isDispatchOpen}
        onClose={() => setIsDispatchOpen(false)}
        defaultChannel={dispatchChannel}
      />
    </div>
  );
}
