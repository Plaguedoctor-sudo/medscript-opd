import { db } from "@/db";
import { prescriptions, patients, staffUsers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { decryptPhi } from "@/lib/crypto-storage";
import { decryptPatientFields } from "@/lib/patient-phi";
import { SafeClinicSettings, Patient, Prescription } from "@/types";

export interface AttendingDoctorInfo {
  name?: string | null;
  qualifications?: string | null;
  regNumber?: string | null;
  department?: string | null;
}

export interface LoadedPrescriptionContext {
  prescription: Prescription;
  patient: Patient;
  settings: SafeClinicSettings;
  attendingDoctor?: AttendingDoctorInfo;
  isDefaultSettings: boolean;
}

const DEFAULT_SETTINGS: SafeClinicSettings = {
  id: 1,
  doctorName: "Doctor / Clinic Name",
  qualifications: "MBBS / Specialist",
  regNumber: "REG-PENDING",
  clinicName: "MedScript OPD Clinic",
  address: "Clinic Address Not Configured",
  contact: "Phone: Not Configured",
  logoUrl: null,
};

/**
 * Loads a prescription, its patient record, attending doctor metadata, and safe clinic settings
 * with all encrypted PHI fields decrypted for authorized clinical rendering.
 */
export async function loadDecryptedPrescriptionContext(
  prescriptionId: number
): Promise<LoadedPrescriptionContext | null> {
  if (!Number.isSafeInteger(prescriptionId) || prescriptionId <= 0) {
    return null;
  }

  const prescription = await db.query.prescriptions.findFirst({
    where: eq(prescriptions.id, prescriptionId),
  });
  if (!prescription) return null;

  const patient = await db.query.patients.findFirst({
    where: eq(patients.id, prescription.patientId),
  });
  if (!patient) return null;

  const decryptedPrescription = {
    ...prescription,
    chiefComplaints: decryptPhi(prescription.chiefComplaints),
    clinicalHistory: decryptPhi(prescription.clinicalHistory),
    diagnosis: decryptPhi(prescription.diagnosis),
    medications: decryptPhi(prescription.medications),
    advice: decryptPhi(prescription.advice),
    labTests: decryptPhi(prescription.labTests),
  } as Prescription;

  const decryptedPatient = decryptPatientFields(patient) as Patient;

  const rawSettings = await db.query.clinicSettings.findFirst();

  const doctorStaff = prescription.doctorId
    ? await db.query.staffUsers.findFirst({
        where: eq(staffUsers.id, prescription.doctorId),
        columns: {
          name: true,
          qualifications: true,
          regNumber: true,
          department: true,
        },
      })
    : null;

  const settings: SafeClinicSettings = rawSettings
    ? {
        id: rawSettings.id,
        doctorName: rawSettings.doctorName,
        qualifications: rawSettings.qualifications,
        regNumber: rawSettings.regNumber,
        clinicName: rawSettings.clinicName,
        address: rawSettings.address,
        contact: rawSettings.contact,
        logoUrl: rawSettings.logoUrl,
        gstNumber: rawSettings.gstNumber,
        rbacEnabled: rawSettings.rbacEnabled,
        securityEnabled: rawSettings.securityEnabled,
        autoLockMinutes: rawSettings.autoLockMinutes,
        mfaEnabled: rawSettings.mfaEnabled,
        pinUpdatedAt: rawSettings.pinUpdatedAt,
        rotationDays: rawSettings.rotationDays,
        minPinLength: rawSettings.minPinLength,
        enforceComplexity: rawSettings.enforceComplexity,
        lockdownActive: rawSettings.lockdownActive,
        lockdownReason: rawSettings.lockdownReason,
        lockdownTriggeredAt: rawSettings.lockdownTriggeredAt,
        deceptionModeActive: rawSettings.deceptionModeActive,
      }
    : DEFAULT_SETTINGS;

  const attendingDoctor = doctorStaff
    ? {
        name: doctorStaff.name,
        qualifications: doctorStaff.qualifications,
        regNumber: doctorStaff.regNumber,
        department: doctorStaff.department,
      }
    : undefined;

  return {
    prescription: decryptedPrescription,
    patient: decryptedPatient,
    settings,
    attendingDoctor,
    isDefaultSettings: !rawSettings,
  };
}
