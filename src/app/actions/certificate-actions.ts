'use server';

import { db, sqlite } from '@/db';
import { medicalCertificates, patients, clinicSettings } from '@/db/schema';
import { eq, desc } from 'drizzle-orm';
import { requirePermission, isDoctor, getCurrentUser, getSessionSecret } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { MedicalCertificate, MedicalCertificateType } from '@/types';
import { revalidatePath } from 'next/cache';
import crypto from 'crypto';

export async function getMedicalCertificatesAction(patientId: number): Promise<MedicalCertificate[]> {
  await requirePermission('certificate:issue');
  const rows = await db
    .select()
    .from(medicalCertificates)
    .where(eq(medicalCertificates.patientId, patientId))
    .orderBy(desc(medicalCertificates.issuedAt));

  return rows as MedicalCertificate[];
}

export async function getCertificateByIdAction(
  certificateId: number
): Promise<{ success: boolean; certificate?: MedicalCertificate; error?: string }> {
  await requirePermission('certificate:issue');
  try {
    const cert = sqlite
      .prepare('SELECT * FROM medical_certificates WHERE id = ?')
      .get(certificateId) as MedicalCertificate | undefined;

    if (!cert) {
      return { success: false, error: 'Certificate record not found.' };
    }
    return { success: true, certificate: cert };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve certificate';
    return { success: false, error: msg };
  }
}

export async function verifyCertificateDigitalSealAction(
  certificateNo: string
): Promise<{ success: boolean; isValid?: boolean; certificate?: MedicalCertificate; error?: string }> {
  try {
    const cert = sqlite
      .prepare('SELECT * FROM medical_certificates WHERE certificate_no = ?')
      .get(certificateNo) as (MedicalCertificate & { issued_at: number; digital_seal_hash: string; patient_id: number; doctor_reg_no: string }) | undefined;

    if (!cert) {
      return { success: false, error: 'Certificate not found in authoritative records.' };
    }

    if (!cert.digitalSealHash && !cert.digital_seal_hash) {
      return { success: true, isValid: false, certificate: cert as unknown as MedicalCertificate };
    }

    const issuedAt = typeof cert.issuedAt === 'number'
      ? cert.issuedAt
      : cert.issuedAt instanceof Date
      ? cert.issuedAt.getTime()
      : cert.issued_at || 0;

    const doctorRegNo = cert.doctorRegNo || cert.doctor_reg_no || '';
    const patientId = cert.patientId || cert.patient_id;
    const diagnosis = cert.diagnosis || '';

    const sealData = `${cert.certificateNo || (cert as { certificate_no?: string }).certificate_no}:${patientId}:${cert.type}:${doctorRegNo}:${diagnosis}:${issuedAt}`;
    const expectedHash = crypto
      .createHmac('sha256', getSessionSecret())
      .update(sealData)
      .digest('hex');

    const givenHash = cert.digitalSealHash || cert.digital_seal_hash;
    const bufA = Buffer.from(givenHash, 'utf8');
    const bufB = Buffer.from(expectedHash, 'utf8');
    const isValid = bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);

    return {
      success: true,
      isValid,
      certificate: cert as unknown as MedicalCertificate,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Seal verification failed';
    return { success: false, error: msg };
  }
}

export async function issueMedicalCertificateAction(params: {
  patientId: number;
  type: MedicalCertificateType;
  diagnosis?: string;
  startDate?: string;
  endDate?: string;
  restDays?: number;
  referralHospital?: string;
  referralSpecialist?: string;
  treatmentDetails?: string;
  identificationMarks?: string;
  purpose?: string;
  fitnessStatus?: string;
  vaccineDetails?: string;
  disabilityPercentage?: number;
  causeOfDeathPrimary?: string;
  causeOfDeathSecondary?: string;
  dateTimeOfEvent?: string;
  remarks?: string;
  extraData?: string;
}): Promise<{ success: boolean; certificate?: MedicalCertificate; error?: string }> {
  await requirePermission('certificate:issue');
  const user = await getCurrentUser();
  const doctorAuthorized = Boolean(user && isDoctor(user.role));
  if (!doctorAuthorized) {
    return { success: false, error: 'Only registered medical practitioners can issue medical certificates.' };
  }

  const [settings, patient] = await Promise.all([
    db.query.clinicSettings.findFirst(),
    db.query.patients.findFirst({ where: eq(patients.id, params.patientId) }),
  ]);

  if (!patient) {
    return { success: false, error: 'Patient record not found.' };
  }

  const doctorName = user?.name || settings?.doctorName || 'Dr. Medical Officer';
  const doctorRegNo = user?.regNumber || settings?.regNumber || 'REG-PENDING';
  const doctorId = user?.id || null;

  // Generate Certificate Number: CERT-YYYYMMDD-XXXX
  const today = new Date();
  const yyyymmdd = today.toISOString().split('T')[0].replace(/-/g, '');
  const countRow = sqlite
    .prepare('SELECT COUNT(*) as count FROM medical_certificates WHERE certificate_no LIKE ?')
    .get(`CERT-${yyyymmdd}-%`) as { count: number } | undefined;
  const seq = (countRow?.count || 0) + 1;
  const certificateNo = `CERT-${yyyymmdd}-${String(seq).padStart(3, '0')}`;

  try {
    const issuedAt = Date.now();
    const sealData = `${certificateNo}:${params.patientId}:${params.type}:${doctorRegNo}:${params.diagnosis || ''}:${issuedAt}`;
    const digitalSealHash = crypto
      .createHmac('sha256', getSessionSecret())
      .update(sealData)
      .digest('hex');

    const res = sqlite
      .prepare(`
        INSERT INTO medical_certificates (
          certificate_no, patient_id, doctor_id, doctor_name, doctor_reg_no, type,
          diagnosis, start_date, end_date, rest_days, referral_hospital, referral_specialist,
          treatment_details, identification_marks, purpose, fitness_status, vaccine_details,
          disability_percentage, cause_of_death_primary, cause_of_death_secondary,
          date_time_of_event, remarks, extra_data, digital_seal_hash, issued_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        certificateNo,
        params.patientId,
        doctorId,
        doctorName,
        doctorRegNo,
        params.type,
        params.diagnosis?.trim() || null,
        params.startDate || null,
        params.endDate || null,
        params.restDays || null,
        params.referralHospital?.trim() || null,
        params.referralSpecialist?.trim() || null,
        params.treatmentDetails?.trim() || null,
        params.identificationMarks?.trim() || null,
        params.purpose?.trim() || null,
        params.fitnessStatus?.trim() || null,
        params.vaccineDetails?.trim() || null,
        typeof params.disabilityPercentage === 'number' ? params.disabilityPercentage : null,
        params.causeOfDeathPrimary?.trim() || null,
        params.causeOfDeathSecondary?.trim() || null,
        params.dateTimeOfEvent?.trim() || null,
        params.remarks?.trim() || null,
        params.extraData?.trim() || null,
        digitalSealHash,
        issuedAt
      );

    await logAuditEvent({
      action: 'MEDICAL_CERTIFICATE_ISSUED',
      actorRole: user?.role?.toUpperCase() || 'DOCTOR',
      details: `Issued ${params.type} certificate #${certificateNo} for ${patient.name} by ${doctorName} (Seal: ${digitalSealHash.slice(0, 16)}...)`,
      status: 'SUCCESS',
    });

    const certRow = sqlite
      .prepare('SELECT * FROM medical_certificates WHERE id = ?')
      .get(Number(res.lastInsertRowid)) as MedicalCertificate;

    revalidatePath(`/patient/${params.patientId}`);
    return { success: true, certificate: certRow };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to issue medical certificate';
    return { success: false, error: msg };
  }
}
