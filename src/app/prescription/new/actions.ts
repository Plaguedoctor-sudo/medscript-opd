'use server'

/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Unauthorized reproduction, reverse engineering, or redistribution is strictly prohibited.
 * See LICENSE at project root for full terms.
 */

import { db, sqlite } from "@/db";
import { patients, prescriptions, clinicSettings } from "@/db/schema";
import { revalidatePath } from "next/cache";
import { or, like, eq, desc } from "drizzle-orm";
import { Medication, Patient } from "@/types";
import { requireAuth, requireRole, requirePermission, getCurrentUser, isDoctor } from "@/lib/auth";
import { assertClinicalMutationsAllowed } from "@/lib/lockdown-guard";
import { logAuditEvent } from "@/lib/audit";
import {
  generatePrescriptionSignature,
  verifyPrescriptionIntegrity,
  formatDigitalSealCode,
} from "@/lib/prescription-security";
import { sanitizeClinicalText } from "@/lib/phi-sanitizer";
import { encryptPhiV2, decryptPhi } from "@/lib/crypto-storage";

export interface PrescriptionFormData {
  patientId?: number | string;
  patientName?: string;
  patientAge?: string | number;
  patientGender?: string;
  patientPhone?: string;
  abhaId?: string;
  allergies?: string;
  bloodGroup?: string;
  abhaAddress?: string;
  weight?: string;
  height?: string;
  bmi?: string;
  bp?: string;
  pulse?: string;
  temp?: string;
  spo2?: string;
  rbs?: string;
  respiratoryRate?: string;
  doctorId?: number;
  doctorName?: string;
  chiefComplaints?: string;
  clinicalHistory?: string;
  diagnosis?: string;
  medications: Medication[];
  advice?: string;
  labTests?: string;
  followUpDate?: string;
}

export async function generatePatientRegNo(targetDate: Date = new Date()): Promise<string> {
  await requirePermission('patient:register', '/prescription/new');
  const year = targetDate.getFullYear();
  const month = String(targetDate.getMonth() + 1).padStart(2, "0");
  const day = String(targetDate.getDate()).padStart(2, "0");
  const datePrefix = `${year}${month}${day}`;

  const existingToday = await db
    .select({ regNo: patients.regNo })
    .from(patients)
    .where(like(patients.regNo, `${datePrefix}%`));

  let maxSequence = 0;
  for (const row of existingToday) {
    if (row.regNo) {
      const match = row.regNo.match(/^(\d{8})[-]?(\d+)$/);
      if (match && match[1] === datePrefix) {
        const seq = parseInt(match[2], 10);
        if (!isNaN(seq) && seq > maxSequence) {
          maxSequence = seq;
        }
      }
    }
  }

  const nextSeq = maxSequence + 1;
  return `${datePrefix}-${nextSeq}`;
}

export async function searchPatients(query?: string): Promise<Patient[]> {
  await requirePermission('patient:view', '/prescription/new');
  const clean = query ? query.trim() : "";
  if (!clean) {
    const recent = await db.select().from(patients).orderBy(desc(patients.id)).limit(10);
    return recent.map(p => ({
      ...p,
      phone: decryptPhi(p.phone),
      abhaId: decryptPhi(p.abhaId),
      abhaAddress: decryptPhi(p.abhaAddress),
    })) as Patient[];
  }
  let hyphenated = clean;
  if (/^\d{9,}$/.test(clean)) {
    hyphenated = `${clean.slice(0, 8)}-${clean.slice(8)}`;
  }
  const digitsOnly = clean.replace(/\D/g, "");

  const results = await db
    .select()
    .from(patients)
    .where(
      or(
        like(patients.name, `%${clean}%`),
        like(patients.phone, `%${clean}%`),
        digitsOnly.length >= 3 ? like(patients.phone, `%${digitsOnly}%`) : undefined,
        like(patients.regNo, `%${clean}%`),
        like(patients.regNo, `%${hyphenated}%`),
        like(patients.abhaId, `%${clean}%`)
      )
    )
    .limit(10);

  return results.map(p => ({
    ...p,
    phone: decryptPhi(p.phone),
    abhaId: decryptPhi(p.abhaId),
    abhaAddress: decryptPhi(p.abhaAddress),
  })) as Patient[];
}

export async function getPatientById(id: number): Promise<Patient | null> {
  await requirePermission('patient:view', '/prescription/new');
  const patient = await db.query.patients.findFirst({
    where: (patients, { eq }) => eq(patients.id, id)
  });
  if (!patient) return null;
  return {
    ...patient,
    phone: decryptPhi(patient.phone),
    abhaId: decryptPhi(patient.abhaId),
    abhaAddress: decryptPhi(patient.abhaAddress),
  } as Patient;
}

function sanitizeString(val: unknown, maxLen: number): string | null {
  if (typeof val !== "string") return null;
  const clean = sanitizeClinicalText(val.trim());
  return clean.length > 0 ? clean.slice(0, maxLen) : null;
}

function sanitizeMedications(meds: unknown): Medication[] {
  if (!Array.isArray(meds)) return [];
  return meds
    .filter((m): m is Medication => typeof m === "object" && m !== null && typeof m.name === "string" && m.name.trim().length > 0)
    .map((m) => ({
      prefix: m.prefix ? sanitizeClinicalText(m.prefix.trim()).slice(0, 20) : undefined,
      name: sanitizeClinicalText(m.name.trim()).slice(0, 100),
      genericName: m.genericName ? sanitizeClinicalText(m.genericName.trim()).slice(0, 150).toUpperCase() : undefined,
      strength: sanitizeClinicalText((m.strength || "").trim()).slice(0, 50),
      dosage: sanitizeClinicalText((m.dosage || "").trim()).slice(0, 50),
      timing: sanitizeClinicalText((m.timing || "").trim()).slice(0, 50),
      duration: sanitizeClinicalText((m.duration || "").trim()).slice(0, 50),
      instruction: m.instruction ? sanitizeClinicalText(m.instruction.trim()).slice(0, 150) : undefined,
    }));
}

export async function createPrescription(formData: PrescriptionFormData) {
  await requirePermission('prescription:create', '/prescription/new');

  // Enforce autonomous breach containment lockdown
  const settings = await db.query.clinicSettings.findFirst();
  if (settings?.lockdownActive) {
    throw new Error(
      `SYSTEM LOCKDOWN ACTIVE: Clinical database is frozen under breach containment: "${settings.lockdownReason || 'Security alert active'}". Doctor must lift lockdown to resume prescription creation.`
    );
  }

  let patientId = formData.patientId ? Number(formData.patientId) : null;
  let isNewPatient = false;

  // 1. Create or Find Patient
  if (!patientId) {
    const rawName = sanitizeString(formData.patientName, 100);
    const rawAge = parseInt(String(formData.patientAge), 10);
    const rawGender = sanitizeString(formData.patientGender, 20);

    if (!rawName || isNaN(rawAge) || !rawGender) {
      throw new Error("Patient name, valid age, and gender are required.");
    }

    const regNo = await generatePatientRegNo();

    const patientData = {
      regNo,
      name: rawName,
      age: Math.max(0, Math.min(130, rawAge)),
      gender: ["Male", "Female", "Other"].includes(rawGender) ? rawGender : "Other",
      phone: encryptPhiV2(sanitizeString(formData.patientPhone, 25)),
      abhaId: encryptPhiV2(sanitizeString(formData.abhaId, 30)),
      allergies: sanitizeString(formData.allergies, 500),
      bloodGroup: sanitizeString(formData.bloodGroup, 10),
      abhaAddress: encryptPhiV2(sanitizeString(formData.abhaAddress, 100)),
    };

    const [newPatient] = await db.insert(patients).values(patientData).returning();
    patientId = newPatient.id;
    isNewPatient = true;

    await logAuditEvent({
      action: 'PATIENT_CREATED',
      actorRole: 'DOCTOR',
      details: `New patient registered: ${newPatient.name} (Reg: ${newPatient.regNo || newPatient.id})`,
      status: 'SUCCESS',
    });
  }

  const currentUser = await getCurrentUser();
  const isAdmin = currentUser?.role === 'admin_doctor';
  let doctorId: number | null = currentUser?.id ?? null;
  let doctorName: string | null = currentUser?.name ?? null;
  if (isAdmin && formData.doctorId && Number(formData.doctorId) > 0) {
    const delegated = sqlite
      .prepare("SELECT id, name FROM staff_users WHERE id = ? AND role IN ('doctor', 'admin_doctor') AND is_active = 1")
      .get(Number(formData.doctorId)) as { id: number; name: string } | undefined;
    if (delegated) {
      doctorId = delegated.id;
      doctorName = formData.doctorName?.trim() || delegated.name;
    }
  }
  if (!doctorId) {
    const fallbackDoc = sqlite
      .prepare("SELECT id, name FROM staff_users WHERE role IN ('admin_doctor', 'doctor') AND is_active = 1 ORDER BY id ASC LIMIT 1")
      .get() as { id: number; name: string } | undefined;
    doctorId = fallbackDoc?.id ?? 1;
    doctorName = doctorName || fallbackDoc?.name || null;
  }

  // 2. Create Prescription
  const prescriptionData = {
    patientId: patientId,
    weight: sanitizeString(formData.weight, 20),
    height: sanitizeString(formData.height, 10),
    bmi: sanitizeString(formData.bmi, 10),
    bp: sanitizeString(formData.bp, 20),
    pulse: sanitizeString(formData.pulse, 20),
    temp: sanitizeString(formData.temp, 20),
    spo2: sanitizeString(formData.spo2, 20),
    rbs: sanitizeString(formData.rbs, 10),
    respiratoryRate: sanitizeString(formData.respiratoryRate, 10),
    doctorId,
    doctorName,
    chiefComplaints: sanitizeString(formData.chiefComplaints, 1000),
    clinicalHistory: sanitizeString(formData.clinicalHistory, 2000),
    diagnosis: encryptPhiV2(sanitizeString(formData.diagnosis, 500)),
    medications: encryptPhiV2(JSON.stringify(sanitizeMedications(formData.medications))),
    advice: encryptPhiV2(sanitizeString(formData.advice, 2000)),
    labTests: encryptPhiV2(sanitizeString(formData.labTests, 2500)),
    followUpDate: sanitizeString(formData.followUpDate, 30),
  };

  const [prescription] = await db.insert(prescriptions).values(prescriptionData).returning();

  // 3. Compute Cryptographic Digital Seal & Tamper-Evidence Signature
  const [patientRecord] = await db.select().from(patients).where(eq(patients.id, Number(patientId)));
  const clinic = await db.query.clinicSettings.findFirst({ where: eq(clinicSettings.id, 1) });

  const signatureHash = generatePrescriptionSignature({
    id: prescription.id,
    patientId: Number(patientId),
    regNo: patientRecord?.regNo,
    doctorRegNo: currentUser?.regNumber || clinic?.regNumber,
    doctorId,
    diagnosis: prescriptionData.diagnosis,
    medications: prescriptionData.medications,
    createdAt: prescription.createdAt,
  });

  await db
    .update(prescriptions)
    .set({ signatureHash })
    .where(eq(prescriptions.id, prescription.id));

  await logAuditEvent({
    action: 'PRESCRIPTION_CREATED',
    actorRole: 'DOCTOR',
    details: `Prescription #${prescription.id} digitally signed & sealed for patient ID #${patientId}${isNewPatient ? ' (new registration)' : ''}`,
    status: 'SUCCESS',
  });

  revalidatePath("/");
  revalidatePath("/patients");
  revalidatePath(`/patient/${patientId}`);
  revalidatePath("/prescription/new");
  revalidatePath("/prescription", "layout");
  revalidatePath(`/prescription/${prescription.id}`);

  return { success: true, prescriptionId: prescription.id };
}

export async function updatePrescription(id: number, formData: PrescriptionFormData) {
  const role = await requireRole(['doctor'], `/prescription/${id}/edit`);
  assertClinicalMutationsAllowed(role);

  const currentUser = await getCurrentUser();
  const isAdmin = currentUser?.role === 'admin_doctor';
  let doctorId: number | null = currentUser?.id ?? null;
  let doctorName: string | null = currentUser?.name ?? null;
  if (isAdmin && formData.doctorId && Number(formData.doctorId) > 0) {
    const delegated = sqlite
      .prepare("SELECT id, name FROM staff_users WHERE id = ? AND role IN ('doctor', 'admin_doctor') AND is_active = 1")
      .get(Number(formData.doctorId)) as { id: number; name: string } | undefined;
    if (delegated) {
      doctorId = delegated.id;
      doctorName = formData.doctorName?.trim() || delegated.name;
    }
  }
  if (!doctorId) {
    const fallbackDoc = sqlite
      .prepare("SELECT id, name FROM staff_users WHERE role IN ('admin_doctor', 'doctor') AND is_active = 1 ORDER BY id ASC LIMIT 1")
      .get() as { id: number; name: string } | undefined;
    doctorId = fallbackDoc?.id ?? 1;
    doctorName = doctorName || fallbackDoc?.name || null;
  }

  const prescriptionData = {
    weight: sanitizeString(formData.weight, 20),
    height: sanitizeString(formData.height, 10),
    bmi: sanitizeString(formData.bmi, 10),
    bp: sanitizeString(formData.bp, 20),
    pulse: sanitizeString(formData.pulse, 20),
    temp: sanitizeString(formData.temp, 20),
    spo2: sanitizeString(formData.spo2, 20),
    rbs: sanitizeString(formData.rbs, 10),
    respiratoryRate: sanitizeString(formData.respiratoryRate, 10),
    doctorId,
    doctorName,
    chiefComplaints: sanitizeString(formData.chiefComplaints, 1000),
    clinicalHistory: sanitizeString(formData.clinicalHistory, 2000),
    diagnosis: encryptPhiV2(sanitizeString(formData.diagnosis, 500)),
    medications: encryptPhiV2(JSON.stringify(sanitizeMedications(formData.medications))),
    advice: encryptPhiV2(sanitizeString(formData.advice, 2000)),
    labTests: encryptPhiV2(sanitizeString(formData.labTests, 2500)),
    followUpDate: sanitizeString(formData.followUpDate, 30),
  };

  const [existing] = await db.select().from(prescriptions).where(eq(prescriptions.id, id));
  if (!existing) {
    throw new Error("Prescription not found");
  }

  const [patientRecord] = await db.select().from(patients).where(eq(patients.id, existing.patientId));
  const clinic = await db.query.clinicSettings.findFirst({ where: eq(clinicSettings.id, 1) });

  const signatureHash = generatePrescriptionSignature({
    id,
    patientId: existing.patientId,
    regNo: patientRecord?.regNo,
    doctorRegNo: currentUser?.regNumber || clinic?.regNumber,
    doctorId,
    diagnosis: prescriptionData.diagnosis,
    medications: prescriptionData.medications,
    createdAt: existing.createdAt,
  });

  await db.update(prescriptions)
    .set({ ...prescriptionData, signatureHash })
    .where(eq(prescriptions.id, id));

  await logAuditEvent({
    action: 'PRESCRIPTION_UPDATED',
    actorRole: 'DOCTOR',
    details: `Prescription #${id} updated and cryptographically re-sealed`,
    status: 'SUCCESS',
  });

  revalidatePath("/");
  revalidatePath("/patients");
  revalidatePath(`/patient/${existing.patientId}`);
  revalidatePath(`/prescription/${id}`);

  return { success: true, prescriptionId: id };
}

export async function deletePrescription(id: number) {
  await requireRole(['admin_doctor']);
  const currentUser = await getCurrentUser();

  const [existing] = await db.select().from(prescriptions).where(eq(prescriptions.id, id));
  if (!existing) {
    throw new Error("Prescription not found");
  }

  await db.delete(prescriptions).where(eq(prescriptions.id, id));

  await logAuditEvent({
    action: 'PRESCRIPTION_DELETED',
    actorRole: 'ADMIN_DOCTOR',
    details: `Prescription #${id} permanently deleted (Patient ID: ${existing.patientId}) by ${currentUser?.name || 'Admin Doctor'}`,
    status: 'WARNING',
  });

  revalidatePath("/");
  revalidatePath("/patients");
  revalidatePath(`/patient/${existing.patientId}`);
}

export async function verifyPrescriptionIntegrityAction(id: number) {
  await requirePermission('prescription:view');
  const rx = await db.query.prescriptions.findFirst({
    where: eq(prescriptions.id, id),
  });
  if (!rx) throw new Error("Prescription not found");

  const [patient] = await db.select().from(patients).where(eq(patients.id, rx.patientId));
  const clinic = await db.query.clinicSettings.findFirst({ where: eq(clinicSettings.id, 1) });

  const result = verifyPrescriptionIntegrity(rx, clinic?.regNumber, patient?.regNo);

  if (!result.valid) {
    await logAuditEvent({
      action: 'PRESCRIPTION_TAMPER_DETECTED',
      actorRole: 'SYSTEM',
      details: `Prescription #${id} digital HMAC-SHA256 seal mismatch detected during clinical verification`,
      status: 'FAILURE',
    });
  }

  return {
    ...result,
    sealCode: formatDigitalSealCode(result.signature),
    doctorRegNo: clinic?.regNumber || 'N/A',
  };
}

export async function updatePatient(
  id: number,
  data: {
    name: string;
    age: number;
    gender: string;
    phone?: string | null;
    abhaId?: string | null;
    allergies?: string | null;
    bloodGroup?: string | null;
    abhaAddress?: string | null;
  }
) {
  const role = await requirePermission('patient:edit_demographics', `/patient/${id}`);

  const existing = await db.query.patients.findFirst({
    where: eq(patients.id, id),
  });
  if (!existing) {
    throw new Error("Patient not found.");
  }

  // Clinical safety guard: Non-doctor staff (nurse/receptionist) cannot remove or alter existing allergies without doctor authorization
  if (data.allergies !== undefined && data.allergies !== null) {
    const cleanNewAllergies = data.allergies.trim();
    const existingAllergies = (existing.allergies || '').trim();
    if (existingAllergies && cleanNewAllergies !== existingAllergies && !isDoctor(role)) {
      throw new Error("Unauthorized: Modifying or removing established patient drug allergies requires doctor authorization.");
    }
  }

  // Clinical safety guard: Non-doctor staff cannot alter an already verified blood group
  if (data.bloodGroup !== undefined && data.bloodGroup !== null) {
    const cleanNewBlood = data.bloodGroup.trim();
    const existingBlood = (existing.bloodGroup || '').trim();
    if (existingBlood && cleanNewBlood !== existingBlood && !isDoctor(role)) {
      throw new Error("Unauthorized: Altering a verified blood group requires doctor authorization.");
    }
  }

  const rawName = sanitizeString(data.name, 100);
  const rawAge = parseInt(String(data.age), 10);
  const rawGender = sanitizeString(data.gender, 20);

  if (!rawName || isNaN(rawAge) || !rawGender) {
    throw new Error("Patient name, valid age, and gender are required.");
  }

  await db
    .update(patients)
    .set({
      name: rawName,
      age: Math.max(0, Math.min(130, rawAge)),
      gender: ["Male", "Female", "Other"].includes(rawGender) ? rawGender : "Other",
      phone: encryptPhiV2(sanitizeString(data.phone, 25)),
      abhaId: encryptPhiV2(sanitizeString(data.abhaId, 30)),
      allergies: sanitizeString(data.allergies, 500),
      bloodGroup: sanitizeString(data.bloodGroup, 10),
      abhaAddress: encryptPhiV2(sanitizeString(data.abhaAddress, 100)),
    })
    .where(eq(patients.id, id));

  await logAuditEvent({
    action: 'PATIENT_UPDATED',
    actorRole: role.toUpperCase(),
    details: `Patient #${id} profile modified: ${rawName}`,
    status: 'SUCCESS',
  });

  revalidatePath("/");
  revalidatePath("/patients");
  revalidatePath(`/patient/${id}`);
  revalidatePath("/appointments");
  revalidatePath("/ipd");

  return { success: true };
}

export async function deletePatient(id: number) {
  const role = await requireRole(['admin_doctor']);
  const currentUser = await getCurrentUser();

  const patient = await db.query.patients.findFirst({
    where: eq(patients.id, id),
  });
  if (!patient) {
    throw new Error("Patient not found.");
  }

  // Prevent deleting patient with active IPD admission
  const activeAdmission = sqlite
    .prepare("SELECT id FROM ipd_admissions WHERE patient_id = ? AND status = 'ADMITTED' LIMIT 1")
    .get(id);
  if (activeAdmission) {
    throw new Error("Cannot delete patient: Patient has an active inpatient (IPD) admission. Discharge the patient before removing records.");
  }

  // Cleanly cascade dependent records in an atomic transaction to prevent orphaned rows or FK errors
  const deleteTx = sqlite.transaction(() => {
    // 1. Fetch all IPD admission IDs for this patient
    const admRows = sqlite
      .prepare('SELECT id FROM ipd_admissions WHERE patient_id = ?')
      .all(id) as { id: number }[];
    for (const adm of admRows) {
      sqlite.prepare('DELETE FROM emar_records WHERE admission_id = ?').run(adm.id);
      sqlite.prepare('DELETE FROM ipd_rounds WHERE admission_id = ?').run(adm.id);
      sqlite.prepare('DELETE FROM clinical_consents WHERE admission_id = ?').run(adm.id);
      sqlite.prepare('DELETE FROM ipd_deposits WHERE admission_id = ?').run(adm.id);
    }
    sqlite.prepare('DELETE FROM clinical_consents WHERE patient_id = ?').run(id);
    sqlite.prepare('DELETE FROM ipd_deposits WHERE patient_id = ?').run(id);
    sqlite.prepare('DELETE FROM ipd_admissions WHERE patient_id = ?').run(id);

    // 2. Disassociate pharmacy transactions (set patient_id to null to preserve drug stock balance)
    sqlite.prepare('UPDATE pharmacy_transactions SET patient_id = NULL WHERE patient_id = ?').run(id);

    // 3. Delete appointments, lab reports, invoices, prescriptions, and patient record
    sqlite.prepare('DELETE FROM appointments WHERE patient_id = ?').run(id);
    sqlite.prepare('DELETE FROM lab_reports WHERE patient_id = ?').run(id);
    sqlite.prepare('DELETE FROM invoices WHERE patient_id = ?').run(id);
    sqlite.prepare('DELETE FROM prescriptions WHERE patient_id = ?').run(id);
    sqlite.prepare('DELETE FROM patients WHERE id = ?').run(id);
  });

  deleteTx();

  await logAuditEvent({
    action: 'PATIENT_DELETED',
    actorRole: role.toUpperCase(),
    details: `Patient #${id} (${patient.name}) and all associated clinical encounters cleanly deleted`,
    status: 'WARNING',
  });

  revalidatePath("/");
  revalidatePath("/patients");
  revalidatePath("/ipd");
  revalidatePath("/labs");
  revalidatePath("/billing");
  revalidatePath("/appointments");

  return { success: true };
}

