import { db } from "@/db";
import { patients, prescriptions, ipdAdmissions } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { decryptPatientFields } from "@/lib/patient-phi";
import { formatDate } from "@/lib/utils";
import LetterheadComposer, { type LetterheadVitals } from "./LetterheadComposer";

export const dynamic = "force-dynamic";

export default async function LetterheadPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawPatientId = Array.isArray(params.patientId) ? params.patientId[0] : params.patientId;
  const patientId = Number.parseInt(rawPatientId || "", 10);

  if (!Number.isFinite(patientId) || patientId <= 0) {
    notFound();
  }

  const role = await requirePermission("patient:view", `/letterhead?patientId=${patientId}`);

  const [patient, recentPrescriptions, recentAdmissions, rawSettings] = await Promise.all([
    db.query.patients.findFirst({ where: eq(patients.id, patientId) }),
    db.query.prescriptions.findMany({
      where: eq(prescriptions.patientId, patientId),
      orderBy: [desc(prescriptions.createdAt)],
      limit: 25,
    }),
    db.query.ipdAdmissions.findMany({
      where: eq(ipdAdmissions.patientId, patientId),
      orderBy: [desc(ipdAdmissions.admissionDate)],
      limit: 10,
    }),
    db.query.clinicSettings.findFirst(),
  ]);

  if (!patient) notFound();

  await logAuditEvent({
    action: "PATIENT_VIEWED",
    actorRole: role.toUpperCase(),
    details: `Printable free-text letterhead opened for ${patient.name} (Patient ID: ${patient.id}, Reg: ${patient.regNo || "N/A"})`,
    status: "SUCCESS",
  });

  const vitalsRecord = recentPrescriptions.find(
    (p) =>
      p.bp ||
      p.pulse ||
      p.temp ||
      p.spo2 ||
      p.weight ||
      p.height ||
      p.bmi ||
      p.rbs ||
      p.respiratoryRate
  );

  let vitals: LetterheadVitals | null = null;
  let vitalsSource: string | null = null;

  if (vitalsRecord) {
    vitals = {
      bp: vitalsRecord.bp,
      pulse: vitalsRecord.pulse,
      temp: vitalsRecord.temp,
      spo2: vitalsRecord.spo2,
      weight: vitalsRecord.weight,
      height: vitalsRecord.height ?? null,
      bmi: vitalsRecord.bmi ?? null,
      rbs: vitalsRecord.rbs ?? null,
      respiratoryRate: vitalsRecord.respiratoryRate ?? null,
    };
    vitalsSource = `Latest consultation #${vitalsRecord.id}${
      vitalsRecord.createdAt ? ` · ${formatDate(vitalsRecord.createdAt)}` : ""
    }`;
  } else {
    const admissionWithVitals = recentAdmissions.find((a) => a.admissionVitals);
    if (admissionWithVitals?.admissionVitals) {
      try {
        const parsed = JSON.parse(admissionWithVitals.admissionVitals) as Record<string, string | undefined>;
        const parsedVitals: LetterheadVitals = {
          bp: parsed.bp ?? null,
          pulse: parsed.pulse ?? null,
          temp: parsed.temp ?? null,
          spo2: parsed.spo2 ?? null,
          weight: parsed.weight ?? null,
          height: parsed.height ?? null,
          bmi: parsed.bmi ?? null,
          rbs: parsed.rbs ?? null,
          respiratoryRate: parsed.respiratoryRate ?? parsed.rr ?? null,
        };
        if (Object.values(parsedVitals).some(Boolean)) {
          vitals = parsedVitals;
          vitalsSource = `IPD admission ${admissionWithVitals.admissionNo} · ${formatDate(
            admissionWithVitals.admissionDate
          )}`;
        }
      } catch {
        vitals = null;
      }
    }
  }

  const settings = {
    doctorName: rawSettings?.doctorName || "Doctor / Clinic Name",
    qualifications: rawSettings?.qualifications || "",
    regNumber: rawSettings?.regNumber || "",
    clinicName: rawSettings?.clinicName || "MedScript OPD Clinic",
    address: rawSettings?.address || "",
    contact: rawSettings?.contact || "",
    logoUrl: rawSettings?.logoUrl || null,
  };

  const today = new Date().toLocaleDateString("en-IN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const decryptedPatient = decryptPatientFields(patient);

  return (
    <LetterheadComposer
      patient={{
        id: decryptedPatient.id,
        regNo: decryptedPatient.regNo,
        name: decryptedPatient.name,
        age: decryptedPatient.age,
        gender: decryptedPatient.gender,
        phone: decryptedPatient.phone || "",
        abhaId: decryptedPatient.abhaId || "",
        abhaAddress: decryptedPatient.abhaAddress || "",
        bloodGroup: decryptedPatient.bloodGroup,
        allergies: decryptedPatient.allergies,
      }}
      settings={settings}
      vitals={vitals}
      vitalsSource={vitalsSource}
      today={today}
    />
  );
}
