import { db } from "@/db";
import { prescriptions, patients } from "@/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import NewPrescriptionForm from "@/app/prescription/new/form";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Settings } from "lucide-react";
import { MedScriptSymbol } from "@/components/MedScriptSymbol";
import { Patient, Prescription, SafeClinicSettings } from "@/types";
import { requireRole } from "@/lib/auth";
import { decryptPhi } from "@/lib/crypto-storage";
import { decryptPatientFields } from "@/lib/patient-phi";

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function EditPrescriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole(['doctor'], `/prescription/${id}/edit`);
  const prescriptionId = parseInt(id, 10);

  const prescription = await db.query.prescriptions.findFirst({
    where: eq(prescriptions.id, prescriptionId),
  });

  if (!prescription) {
    notFound();
  }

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

  const decryptedPatient = patient ? decryptPatientFields(patient) : {};

  const rawSettings = await db.query.clinicSettings.findFirst();
  const safeSettings: SafeClinicSettings | undefined = rawSettings
    ? {
        id: rawSettings.id,
        doctorName: rawSettings.doctorName,
        qualifications: rawSettings.qualifications,
        regNumber: rawSettings.regNumber,
        clinicName: rawSettings.clinicName,
        address: rawSettings.address,
        contact: rawSettings.contact,
        logoUrl: rawSettings.logoUrl,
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
    : undefined;

  return (
    <div className="bg-gradient-to-b from-sky-50/60 via-background to-emerald-50/40 min-h-screen">
      <nav className="bg-card/95 backdrop-blur-md border-b border-border shadow-2xs sticky top-0 z-10">
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-teal-500 to-emerald-500" />
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href={`/prescription/${prescriptionId}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2.5">
              <MedScriptSymbol size="sm" variant="brand" />
              <div>
                <span className="font-extrabold bg-gradient-to-r from-blue-800 via-teal-700 to-emerald-700 bg-clip-text text-transparent block leading-tight">Edit Prescription #{prescriptionId}</span>
                {rawSettings?.doctorName && (
                  <span className="text-[11px] text-slate-500 font-medium block leading-none mt-0.5">
                    {rawSettings.doctorName} {rawSettings.clinicName ? `• ${rawSettings.clinicName}` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>
          <Link href="/settings">
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
              <Settings className="w-3.5 h-3.5" /> Clinic Settings
            </Button>
          </Link>
        </div>
      </nav>

      <div className="container mx-auto py-6">
        <NewPrescriptionForm
          initialData={{
            ...(decryptedPrescription as Prescription),
            patient: (decryptedPatient as Patient) || undefined,
          }}
          doctorSettings={safeSettings}
        />
      </div>
    </div>
  );
}
