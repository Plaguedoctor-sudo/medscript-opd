import { db } from "@/db";
import { prescriptions, patients, staffUsers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import PrescriptionPreview from "./preview";
import { SafeClinicSettings, Patient, Prescription } from "@/types";
import { requirePermission } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { decryptPhi } from "@/lib/crypto-storage";
import { decryptPatientFields } from "@/lib/patient-phi";

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function PrescriptionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ print?: string; send?: string }>;
}) {
  const { id } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const role = await requirePermission('prescription:view', `/prescription/${id}`);
  const prescriptionId = parseInt(id, 10);

  const prescription = await db.query.prescriptions.findFirst({
    where: eq(prescriptions.id, prescriptionId),
  });

  if (!prescription) notFound();

  const decryptedPrescription = {
    ...prescription,
    chiefComplaints: decryptPhi(prescription.chiefComplaints),
    clinicalHistory: decryptPhi(prescription.clinicalHistory),
    diagnosis: decryptPhi(prescription.diagnosis),
    medications: decryptPhi(prescription.medications),
    advice: decryptPhi(prescription.advice),
    labTests: decryptPhi(prescription.labTests),
  };

  const patient = await db.query.patients.findFirst({
    where: eq(patients.id, prescription.patientId),
  });

  if (!patient) notFound();

  const decryptedPatient = decryptPatientFields(patient);

  // Log clinical audit event for record viewing (no plaintext patient name)
  await logAuditEvent({
    action: 'PRESCRIPTION_VIEWED',
    actorRole: role.toUpperCase(),
    details: `Prescription #${prescriptionId} viewed (patientId=${patient.id})`,
    status: 'SUCCESS',
  });

  const rawSettings = await db.query.clinicSettings.findFirst();

  // Resolve prescribing staff doctor details when prescription carries a specific doctorId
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

  const defaultSettings: SafeClinicSettings = {
    id: 1,
    doctorName: "Doctor / Clinic Name",
    qualifications: "MBBS / Specialist",
    regNumber: "REG-PENDING",
    clinicName: "MedScript OPD Clinic",
    address: "Clinic Address Not Configured",
    contact: "Phone: Not Configured",
    logoUrl: null,
  };

  const safeSettings: SafeClinicSettings = rawSettings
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
    : defaultSettings;

  const attendingDoctor = doctorStaff
    ? {
        name: doctorStaff.name,
        qualifications: doctorStaff.qualifications,
        regNumber: doctorStaff.regNumber,
        department: doctorStaff.department,
      }
    : undefined;

  return (
    <PrescriptionPreview
      prescription={decryptedPrescription as Prescription}
      patient={decryptedPatient as Patient}
      settings={safeSettings}
      attendingDoctor={attendingDoctor}
      isDefaultSettings={!rawSettings}
      userRole={role}
      autoPrint={resolvedSearchParams.print === 'true'}
      autoSend={(resolvedSearchParams.send as 'whatsapp' | 'sms') || null}
    />
  );
}
