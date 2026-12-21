'use server';

import { db, sqlite } from '@/db';
import { sealPatientDocument } from '@/lib/document-crypto';
import { ecgRecords, xrayRecords, patients, patientDocuments, prescriptions, ipdAdmissions } from '@/db/schema';
import { eq, desc, and, or, like } from 'drizzle-orm';
import { requirePermission, getCurrentUser, getCurrentUserRole, isDoctor } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { computeEcgSeal, verifyEcgSeal, computeXraySeal, verifyXraySeal } from '@/lib/clinical/diagnostics-crypto';
import {
  EcgRecord,
  EcgRecordWithPatient,
  XrayRecord,
  XrayRecordWithPatient,
  DiagnosticsFilterOptions,
  DiagnosticsSummaryStats,
} from '@/types';
import { revalidatePath } from 'next/cache';
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  ALLOWED_DOCUMENT_EXTENSIONS,
  verifyDocumentMagicBytes,
} from '@/lib/document-security';

/**
 * Generate sequential unique ECG Record Number: ECG-YYYYMMDD-XX
 */
export async function generateEcgRecordNumber(): Promise<string> {
  await requirePermission('diagnostic:view');
  const now = new Date();
  const yyyymmdd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const prefix = `ECG-${yyyymmdd}`;

  try {
    const existing = sqlite
      .prepare('SELECT record_no FROM ecg_records WHERE record_no LIKE ? ORDER BY id DESC')
      .all(`${prefix}%`) as { record_no?: string }[];

    let maxSeq = 0;
    if (Array.isArray(existing)) {
      for (const row of existing) {
        if (row.record_no) {
          const match = row.record_no.match(new RegExp(`^ECG-${yyyymmdd}-(\\d+)$`));
          if (match) {
            const seq = parseInt(match[1], 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        }
      }
    }
    return `${prefix}-${String(maxSeq + 1).padStart(2, '0')}`;
  } catch {
    return `${prefix}-${Date.now().toString().slice(-4)}`;
  }
}

/**
 * Generate sequential unique X-Ray Study Number: XRAY-YYYYMMDD-XX
 */
export async function generateXrayStudyNumber(): Promise<string> {
  await requirePermission('diagnostic:view');
  const now = new Date();
  const yyyymmdd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const prefix = `XRAY-${yyyymmdd}`;

  try {
    const existing = sqlite
      .prepare('SELECT study_no FROM xray_records WHERE study_no LIKE ? ORDER BY id DESC')
      .all(`${prefix}%`) as { study_no?: string }[];

    let maxSeq = 0;
    if (Array.isArray(existing)) {
      for (const row of existing) {
        if (row.study_no) {
          const match = row.study_no.match(new RegExp(`^XRAY-${yyyymmdd}-(\\d+)$`));
          if (match) {
            const seq = parseInt(match[1], 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        }
      }
    }
    return `${prefix}-${String(maxSeq + 1).padStart(2, '0')}`;
  } catch {
    return `${prefix}-${Date.now().toString().slice(-4)}`;
  }
}

/**
 * Validates uploaded image base64 data and magic bytes.
 */
function validateBase64Image(dataUrl: string): { valid: boolean; error?: string; mime?: string } {
  const match = dataUrl.match(/^data:([a-zA-Z0-9_\-\/]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { valid: false, error: 'File payload must be a well-formed base64 Data URL.' };
  }

  const mime = match[1].toLowerCase();
  const rawBase64 = match[2];

  if (!ALLOWED_DOCUMENT_MIME_TYPES.has(mime)) {
    return { valid: false, error: `Invalid image type (${mime}). Only JPEG, PNG, WebP or PDF are permitted.` };
  }

  // 5MB max check (approx 7MB base64)
  if (rawBase64.length > 7 * 1024 * 1024) {
    return { valid: false, error: 'File size exceeds 5MB limit. Please compress image.' };
  }

  // Magic bytes inspection
  if (!verifyDocumentMagicBytes(rawBase64, mime)) {
    return { valid: false, error: 'File content does not match expected image magic bytes.' };
  }

  return { valid: true, mime };
}

// ==========================================
// ECG Server Actions
// ==========================================

export async function getEcgRecordsAction(
  options: DiagnosticsFilterOptions = {}
): Promise<EcgRecordWithPatient[]> {
  await requirePermission('diagnostic:view');

  const conditions = [];

  if (options.patientId) {
    conditions.push(eq(ecgRecords.patientId, options.patientId));
  }

  if (options.urgency === 'URGENT') {
    conditions.push(eq(ecgRecords.urgentFinding, true));
  } else if (options.urgency === 'ROUTINE') {
    conditions.push(eq(ecgRecords.urgentFinding, false));
  }

  if (options.status && options.status !== 'ALL') {
    conditions.push(eq(ecgRecords.status, options.status));
  }

  if (options.rhythm && options.rhythm !== 'ALL') {
    conditions.push(like(ecgRecords.rhythm, `%${options.rhythm}%`));
  }

  const cleanQuery = options.query?.trim();
  if (cleanQuery) {
    conditions.push(
      or(
        like(ecgRecords.recordNo, `%${cleanQuery}%`),
        like(ecgRecords.clinicalIndication, `%${cleanQuery}%`),
        like(ecgRecords.interpretation, `%${cleanQuery}%`),
        like(patients.name, `%${cleanQuery}%`),
        like(patients.regNo, `%${cleanQuery}%`),
        like(patients.phone, `%${cleanQuery}%`)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select({
      id: ecgRecords.id,
      recordNo: ecgRecords.recordNo,
      patientId: ecgRecords.patientId,
      prescriptionId: ecgRecords.prescriptionId,
      ipdAdmissionId: ecgRecords.ipdAdmissionId,
      testDate: ecgRecords.testDate,
      clinicalIndication: ecgRecords.clinicalIndication,
      heartRate: ecgRecords.heartRate,
      rhythm: ecgRecords.rhythm,
      rhythmRegularity: ecgRecords.rhythmRegularity,
      prInterval: ecgRecords.prInterval,
      qrsDuration: ecgRecords.qrsDuration,
      qtInterval: ecgRecords.qtInterval,
      qtcInterval: ecgRecords.qtcInterval,
      pAxis: ecgRecords.pAxis,
      qrsAxis: ecgRecords.qrsAxis,
      tAxis: ecgRecords.tAxis,
      stSegment: ecgRecords.stSegment,
      stTerritory: ecgRecords.stTerritory,
      tWave: ecgRecords.tWave,
      conduction: ecgRecords.conduction,
      hypertrophy: ecgRecords.hypertrophy,
      interpretation: ecgRecords.interpretation,
      urgentFinding: ecgRecords.urgentFinding,
      urgentNotes: ecgRecords.urgentNotes,
      tracingImage: ecgRecords.tracingImage,
      technicianName: ecgRecords.technicianName,
      reportingDoctor: ecgRecords.reportingDoctor,
      doctorRegNo: ecgRecords.doctorRegNo,
      status: ecgRecords.status,
      digitalSeal: ecgRecords.digitalSeal,
      createdAt: ecgRecords.createdAt,
      patient: {
        id: patients.id,
        regNo: patients.regNo,
        name: patients.name,
        age: patients.age,
        gender: patients.gender,
        phone: patients.phone,
        abhaId: patients.abhaId,
        abhaAddress: patients.abhaAddress,
        allergies: patients.allergies,
        bloodGroup: patients.bloodGroup,
        createdAt: patients.createdAt,
      },
    })
    .from(ecgRecords)
    .innerJoin(patients, eq(ecgRecords.patientId, patients.id))
    .where(whereClause)
    .orderBy(desc(ecgRecords.testDate))
    .limit(options.limit || 50);

  return rows as unknown as EcgRecordWithPatient[];
}

export async function createEcgRecordAction(params: {
  patientId: number;
  prescriptionId?: number | null;
  ipdAdmissionId?: number | null;
  testDate?: Date | string;
  clinicalIndication: string;
  heartRate: number;
  rhythm: string;
  rhythmRegularity?: 'REGULAR' | 'IRREGULAR' | 'REGULARLY_IRREGULAR';
  prInterval?: number | null;
  qrsDuration?: number | null;
  qtInterval?: number | null;
  qtcInterval?: number | null;
  pAxis?: string;
  qrsAxis?: string;
  tAxis?: string;
  stSegment?: string;
  stTerritory?: string;
  tWave?: string;
  conduction?: string;
  hypertrophy?: string;
  interpretation: string;
  urgentFinding?: boolean;
  urgentNotes?: string;
  tracingImage?: string | null;
  technicianName?: string;
  reportingDoctor?: string;
  doctorRegNo?: string;
  status?: 'PENDING' | 'PRELIMINARY' | 'VERIFIED' | 'COMPLETED';
}): Promise<{ success: boolean; recordNo?: string; id?: number; error?: string }> {
  const role = await requirePermission('diagnostic:manage');
  const user = await getCurrentUser();

  if (!params.patientId || !params.clinicalIndication || !params.interpretation) {
    return { success: false, error: 'Patient, clinical indication, and interpretation are mandatory.' };
  }

  // Validate tracing image if attached
  if (params.tracingImage) {
    const val = validateBase64Image(params.tracingImage);
    if (!val.valid) {
      return { success: false, error: val.error };
    }
  }

  try {
    const recordNo = await generateEcgRecordNumber();
    const testDate = params.testDate ? new Date(params.testDate) : new Date();
    const reportingDoctor = params.reportingDoctor?.trim() || user?.name || 'Dr. Consultant';
    const doctorRegNo = params.doctorRegNo?.trim() || '';

    const digitalSeal = computeEcgSeal({
      recordNo,
      patientId: params.patientId,
      testDate,
      heartRate: params.heartRate || 72,
      rhythm: params.rhythm || 'Normal Sinus Rhythm',
      prInterval: params.prInterval,
      qrsDuration: params.qrsDuration,
      qtInterval: params.qtInterval,
      qtcInterval: params.qtcInterval,
      interpretation: params.interpretation,
      urgentFinding: Boolean(params.urgentFinding),
      reportingDoctor,
    });

    const res = sqlite
      .prepare(`
        INSERT INTO ecg_records (
          record_no, patient_id, prescription_id, ipd_admission_id, test_date,
          clinical_indication, heart_rate, rhythm, rhythm_regularity,
          pr_interval, qrs_duration, qt_interval, qtc_interval,
          p_axis, qrs_axis, t_axis, st_segment, st_territory, t_wave,
          conduction, hypertrophy, interpretation, urgent_finding, urgent_notes,
          tracing_image, technician_name, reporting_doctor, doctor_reg_no,
          status, digital_seal, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        recordNo,
        params.patientId,
        params.prescriptionId || null,
        params.ipdAdmissionId || null,
        testDate.getTime(),
        params.clinicalIndication.trim(),
        params.heartRate || 72,
        params.rhythm?.trim() || 'Normal Sinus Rhythm',
        params.rhythmRegularity || 'REGULAR',
        params.prInterval || null,
        params.qrsDuration || null,
        params.qtInterval || null,
        params.qtcInterval || null,
        params.pAxis || '+60°',
        params.qrsAxis || 'Normal',
        params.tAxis || '+45°',
        params.stSegment || 'Normal',
        params.stTerritory || null,
        params.tWave || 'Normal',
        params.conduction || 'Normal',
        params.hypertrophy || 'None',
        params.interpretation.trim(),
        params.urgentFinding ? 1 : 0,
        params.urgentNotes || null,
        params.tracingImage || null,
        params.technicianName || user?.name || null,
        reportingDoctor,
        doctorRegNo,
        params.status || 'COMPLETED',
        digitalSeal,
        Date.now()
      );

    const insertedId = Number(res.lastInsertRowid);

    // Optionally attach to patient documents so it appears across EMR
    if (params.tracingImage) {
      try {
        sqlite
          .prepare(`
            INSERT INTO patient_documents (
              patient_id, prescription_id, title, document_type,
              file_data, file_name, mime_type, notes, uploaded_by, uploaded_at
            ) VALUES (?, ?, ?, 'ECG', ?, ?, ?, ?, ?, ?)
          `)
          .run(
            params.patientId,
            params.prescriptionId || null,
            `12-Lead ECG Tracing (${recordNo})`,
            sealPatientDocument(params.tracingImage),
            `${recordNo}.png`,
            'image/png',
            params.interpretation.slice(0, 200),
            user?.name || 'Medical Staff',
            Date.now()
          );
      } catch (docErr) {
        // Non-critical mirror failure
      }
    }

    await logAuditEvent({
      action: 'ECG_RECORD_CREATED',
      actorRole: role.toUpperCase(),
      details: `12-Lead ECG recorded: ${recordNo} for Patient #${params.patientId} (HR: ${params.heartRate}, Rhythm: ${params.rhythm}, Urgent: ${params.urgentFinding ? 'YES' : 'NO'})`,
      status: 'SUCCESS',
    });

    revalidatePath('/diagnostics');
    revalidatePath(`/patient/${params.patientId}`);
    return { success: true, recordNo, id: insertedId };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to record ECG';
    return { success: false, error: msg };
  }
}

export async function deleteEcgRecordAction(
  id: number
): Promise<{ success: boolean; error?: string }> {
  const role = await requirePermission('diagnostic:manage');
  if (!isDoctor(role)) {
    return { success: false, error: 'Only attending doctors may delete clinical ECG diagnostic records.' };
  }

  const existing = sqlite
    .prepare('SELECT id, record_no, patient_id FROM ecg_records WHERE id = ?')
    .get(id) as { id: number; record_no: string; patient_id: number } | undefined;

  if (!existing) {
    return { success: false, error: 'ECG record not found.' };
  }

  sqlite.prepare('DELETE FROM ecg_records WHERE id = ?').run(id);

  await logAuditEvent({
    action: 'ECG_RECORD_DELETED',
    actorRole: role.toUpperCase(),
    details: `ECG record ${existing.record_no} (ID: ${existing.id}) deleted for Patient #${existing.patient_id}`,
    status: 'SUCCESS',
  });

  revalidatePath('/diagnostics');
  revalidatePath(`/patient/${existing.patient_id}`);
  return { success: true };
}

// ==========================================
// X-Ray Server Actions
// ==========================================

export async function getXrayRecordsAction(
  options: DiagnosticsFilterOptions = {}
): Promise<XrayRecordWithPatient[]> {
  await requirePermission('diagnostic:view');

  const conditions = [];

  if (options.patientId) {
    conditions.push(eq(xrayRecords.patientId, options.patientId));
  }

  if (options.urgency === 'URGENT') {
    conditions.push(eq(xrayRecords.urgentFinding, true));
  } else if (options.urgency === 'ROUTINE') {
    conditions.push(eq(xrayRecords.urgentFinding, false));
  }

  if (options.status && options.status !== 'ALL') {
    conditions.push(eq(xrayRecords.status, options.status));
  }

  if (options.region && options.region !== 'ALL') {
    conditions.push(like(xrayRecords.anatomicalRegion, `%${options.region}%`));
  }

  const cleanQuery = options.query?.trim();
  if (cleanQuery) {
    conditions.push(
      or(
        like(xrayRecords.studyNo, `%${cleanQuery}%`),
        like(xrayRecords.anatomicalRegion, `%${cleanQuery}%`),
        like(xrayRecords.clinicalIndication, `%${cleanQuery}%`),
        like(xrayRecords.findings, `%${cleanQuery}%`),
        like(xrayRecords.impression, `%${cleanQuery}%`),
        like(patients.name, `%${cleanQuery}%`),
        like(patients.regNo, `%${cleanQuery}%`),
        like(patients.phone, `%${cleanQuery}%`)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select({
      id: xrayRecords.id,
      studyNo: xrayRecords.studyNo,
      patientId: xrayRecords.patientId,
      prescriptionId: xrayRecords.prescriptionId,
      ipdAdmissionId: xrayRecords.ipdAdmissionId,
      studyDate: xrayRecords.studyDate,
      anatomicalRegion: xrayRecords.anatomicalRegion,
      viewPosition: xrayRecords.viewPosition,
      clinicalIndication: xrayRecords.clinicalIndication,
      findings: xrayRecords.findings,
      ctrRatio: xrayRecords.ctrRatio,
      impression: xrayRecords.impression,
      recommendations: xrayRecords.recommendations,
      urgentFinding: xrayRecords.urgentFinding,
      urgentNotes: xrayRecords.urgentNotes,
      xrayImage: xrayRecords.xrayImage,
      radiographerName: xrayRecords.radiographerName,
      reportingDoctor: xrayRecords.reportingDoctor,
      doctorRegNo: xrayRecords.doctorRegNo,
      status: xrayRecords.status,
      digitalSeal: xrayRecords.digitalSeal,
      createdAt: xrayRecords.createdAt,
      patient: {
        id: patients.id,
        regNo: patients.regNo,
        name: patients.name,
        age: patients.age,
        gender: patients.gender,
        phone: patients.phone,
        abhaId: patients.abhaId,
        abhaAddress: patients.abhaAddress,
        allergies: patients.allergies,
        bloodGroup: patients.bloodGroup,
        createdAt: patients.createdAt,
      },
    })
    .from(xrayRecords)
    .innerJoin(patients, eq(xrayRecords.patientId, patients.id))
    .where(whereClause)
    .orderBy(desc(xrayRecords.studyDate))
    .limit(options.limit || 50);

  return rows as unknown as XrayRecordWithPatient[];
}

export async function createXrayRecordAction(params: {
  patientId: number;
  prescriptionId?: number | null;
  ipdAdmissionId?: number | null;
  studyDate?: Date | string;
  anatomicalRegion: string;
  viewPosition: string;
  clinicalIndication: string;
  findings: string;
  ctrRatio?: string | null;
  impression: string;
  recommendations?: string;
  urgentFinding?: boolean;
  urgentNotes?: string;
  xrayImage?: string | null;
  radiographerName?: string;
  reportingDoctor?: string;
  doctorRegNo?: string;
  status?: 'PENDING' | 'PRELIMINARY' | 'VERIFIED' | 'COMPLETED';
}): Promise<{ success: boolean; studyNo?: string; id?: number; error?: string }> {
  const role = await requirePermission('diagnostic:manage');
  const user = await getCurrentUser();

  if (!params.patientId || !params.anatomicalRegion || !params.findings || !params.impression) {
    return { success: false, error: 'Patient, anatomical region, findings, and impression are required.' };
  }

  // Validate X-ray image if attached
  if (params.xrayImage) {
    const val = validateBase64Image(params.xrayImage);
    if (!val.valid) {
      return { success: false, error: val.error };
    }
  }

  try {
    const studyNo = await generateXrayStudyNumber();
    const studyDate = params.studyDate ? new Date(params.studyDate) : new Date();
    const reportingDoctor = params.reportingDoctor?.trim() || user?.name || 'Dr. Consultant Radiologist';
    const doctorRegNo = params.doctorRegNo?.trim() || '';

    const digitalSeal = computeXraySeal({
      studyNo,
      patientId: params.patientId,
      studyDate,
      anatomicalRegion: params.anatomicalRegion,
      viewPosition: params.viewPosition || 'PA',
      findings: params.findings,
      impression: params.impression,
      urgentFinding: Boolean(params.urgentFinding),
      reportingDoctor,
    });

    const res = sqlite
      .prepare(`
        INSERT INTO xray_records (
          study_no, patient_id, prescription_id, ipd_admission_id, study_date,
          anatomical_region, view_position, clinical_indication, findings,
          ctr_ratio, impression, recommendations, urgent_finding, urgent_notes,
          xray_image, radiographer_name, reporting_doctor, doctor_reg_no,
          status, digital_seal, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        studyNo,
        params.patientId,
        params.prescriptionId || null,
        params.ipdAdmissionId || null,
        studyDate.getTime(),
        params.anatomicalRegion.trim(),
        params.viewPosition?.trim() || 'PA',
        params.clinicalIndication?.trim() || 'Clinical Evaluation',
        params.findings.trim(),
        params.ctrRatio || null,
        params.impression.trim(),
        params.recommendations?.trim() || null,
        params.urgentFinding ? 1 : 0,
        params.urgentNotes || null,
        params.xrayImage || null,
        params.radiographerName || user?.name || null,
        reportingDoctor,
        doctorRegNo,
        params.status || 'COMPLETED',
        digitalSeal,
        Date.now()
      );

    const insertedId = Number(res.lastInsertRowid);

    // Optionally attach to patient documents
    if (params.xrayImage) {
      try {
        sqlite
          .prepare(`
            INSERT INTO patient_documents (
              patient_id, prescription_id, title, document_type,
              file_data, file_name, mime_type, notes, uploaded_by, uploaded_at
            ) VALUES (?, ?, ?, 'IMAGING_XRAY', ?, ?, ?, ?, ?, ?)
          `)
          .run(
            params.patientId,
            params.prescriptionId || null,
            `Digital X-Ray: ${params.anatomicalRegion} (${studyNo})`,
            sealPatientDocument(params.xrayImage),
            `${studyNo}.png`,
            'image/png',
            params.impression.slice(0, 200),
            user?.name || 'Radiology Staff',
            Date.now()
          );
      } catch (docErr) {
        // Non-critical mirror failure
      }
    }

    await logAuditEvent({
      action: 'XRAY_RECORD_CREATED',
      actorRole: role.toUpperCase(),
      details: `Digital X-Ray study: ${studyNo} (${params.anatomicalRegion} ${params.viewPosition}) for Patient #${params.patientId} (Urgent: ${params.urgentFinding ? 'YES' : 'NO'})`,
      status: 'SUCCESS',
    });

    revalidatePath('/diagnostics');
    revalidatePath(`/patient/${params.patientId}`);
    return { success: true, studyNo, id: insertedId };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to record X-Ray study';
    return { success: false, error: msg };
  }
}

export async function deleteXrayRecordAction(
  id: number
): Promise<{ success: boolean; error?: string }> {
  const role = await requirePermission('diagnostic:manage');
  if (!isDoctor(role)) {
    return { success: false, error: 'Only attending doctors may delete clinical X-Ray diagnostic records.' };
  }

  const existing = sqlite
    .prepare('SELECT id, study_no, patient_id FROM xray_records WHERE id = ?')
    .get(id) as { id: number; study_no: string; patient_id: number } | undefined;

  if (!existing) {
    return { success: false, error: 'X-Ray study not found.' };
  }

  sqlite.prepare('DELETE FROM xray_records WHERE id = ?').run(id);

  await logAuditEvent({
    action: 'XRAY_RECORD_DELETED',
    actorRole: role.toUpperCase(),
    details: `X-Ray study ${existing.study_no} (ID: ${existing.id}) deleted for Patient #${existing.patient_id}`,
    status: 'SUCCESS',
  });

  revalidatePath('/diagnostics');
  revalidatePath(`/patient/${existing.patient_id}`);
  return { success: true };
}

// ==========================================
// Diagnostics Summary Stats
// ==========================================

export async function getDiagnosticsStatsAction(): Promise<DiagnosticsSummaryStats> {
  await requirePermission('diagnostic:view');

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayTimestamp = todayStart.getTime();

  const ecgCount = sqlite.prepare('SELECT COUNT(*) as c FROM ecg_records').get() as { c: number };
  const xrayCount = sqlite.prepare('SELECT COUNT(*) as c FROM xray_records').get() as { c: number };
  const urgentEcg = sqlite.prepare('SELECT COUNT(*) as c FROM ecg_records WHERE urgent_finding = 1').get() as { c: number };
  const urgentXray = sqlite.prepare('SELECT COUNT(*) as c FROM xray_records WHERE urgent_finding = 1').get() as { c: number };
  const pendingEcg = sqlite.prepare("SELECT COUNT(*) as c FROM ecg_records WHERE status = 'PENDING'").get() as { c: number };
  const pendingXray = sqlite.prepare("SELECT COUNT(*) as c FROM xray_records WHERE status = 'PENDING'").get() as { c: number };
  
  const todayEcg = sqlite.prepare('SELECT COUNT(*) as c FROM ecg_records WHERE test_date >= ?').get(todayTimestamp) as { c: number };
  const todayXray = sqlite.prepare('SELECT COUNT(*) as c FROM xray_records WHERE study_date >= ?').get(todayTimestamp) as { c: number };

  return {
    totalEcg: ecgCount?.c || 0,
    totalXray: xrayCount?.c || 0,
    urgentEcg: urgentEcg?.c || 0,
    urgentXray: urgentXray?.c || 0,
    pendingEcg: pendingEcg?.c || 0,
    pendingXray: pendingXray?.c || 0,
    todayCount: (todayEcg?.c || 0) + (todayXray?.c || 0),
  };
}
