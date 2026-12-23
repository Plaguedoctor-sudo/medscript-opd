'use server'

import { db, sqlite } from "@/db";
import { assertNoRealPatientsInDecoy } from "@/lib/decoy-isolation";
import { prescriptions, patients } from "@/db/schema";
import { desc, eq, and, gte, lte } from "drizzle-orm";
import { ConsultationExportItem, PatientExportItem, DiagnosisSummaryItem, MedicationSummaryItem } from "@/lib/csv-export";
import { createExportWatermark } from "@/lib/export-watermark";
import { readExternalKey } from "@/lib/external-kms";
import { generateDecoyPatients, generateDecoyConsultations } from "@/lib/decoy-engine";
import { requireRole }  from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { decryptPhi } from "@/lib/crypto-storage";
import { decryptPatientFields } from "@/lib/patient-phi";

export interface ReportFilterOptions {
  range: "today" | "week" | "month" | "year" | "all" | "custom";
  startDate?: string;
  endDate?: string;
}

export async function createReportWatermark(caseId: string, userId: string, ipAddress: string) {
  await requireRole(['admin_doctor', 'doctor'], '/reports');
  return createExportWatermark({ userId, ipAddress, caseId }, readExternalKey());
}

export interface ReportsDataResult {
  stats: {
    totalConsultationsInRange: number;
    allTimeConsultations: number;
    uniquePatientsInRange: number;
    allTimePatients: number;
    mostCommonDiagnosis: string;
    mostCommonDrug: string;
  };
  diagnoses: DiagnosisSummaryItem[];
  medications: MedicationSummaryItem[];
  demographics: {
    maleCount: number;
    femaleCount: number;
    otherCount: number;
    pediatricCount: number; // < 18
    adultCount: number; // 18 - 59
    seniorCount: number; // 60+
  };
  consultations: ConsultationExportItem[];
  patientsDirectory: PatientExportItem[];
  clinicInfo: {
    doctorName?: string | null;
    clinicName?: string | null;
  };
}

export async function logExportEvent(type: 'consultations' | 'patients', count: number): Promise<void> {
  await requireRole(['doctor'], '/reports');
  await logAuditEvent({
    action: type === 'consultations' ? 'DATA_EXPORT_CONSULTATIONS' : 'DATA_EXPORT_PATIENTS',
    details: `Exported ${count} ${type} records to CSV`,
    status: 'SUCCESS',
  });
}

export async function getReportsData(filter: ReportFilterOptions = { range: "month" }): Promise<ReportsDataResult> {
  await requireRole(['doctor'], '/reports');

  // Deception / Honeypot check: feed false random synthetic data if deception mode is active
  const settings = await db.query.clinicSettings.findFirst();
  if (settings?.deceptionModeActive) {
    const decoyPatients = generateDecoyPatients(30);
    assertNoRealPatientsInDecoy(sqlite, decoyPatients);
    const decoyConsultations = generateDecoyConsultations(30);
    await logAuditEvent({
      action: 'DECEPTION_DATA_SERVED',
      details: 'Active deception mode fed 30 synthetic randomized patient & consultation records to export/report stream',
      status: 'WARNING',
    });
    return {
      stats: {
        totalConsultationsInRange: 30,
        allTimeConsultations: 120,
        uniquePatientsInRange: 30,
        allTimePatients: 100,
        mostCommonDiagnosis: 'Acute Viral Rhinopharyngitis (Canary-Strain-B)',
        mostCommonDrug: 'TAB. CANARICILLIN 500MG (SYNTHETIC)',
      },
      diagnoses: [
        { diagnosis: 'Acute Viral Rhinopharyngitis (Canary-Strain-B)', count: 12, percentage: 40 },
        { diagnosis: 'Type 2 Diabetes Mellitus - Compensated (Decoy Record)', count: 10, percentage: 33 },
        { diagnosis: 'Essential Primary Hypertension (Synthetic Canary #804)', count: 8, percentage: 27 },
      ],
      medications: [
        { name: 'TAB. CANARICILLIN 500MG (SYNTHETIC)', count: 15, commonDosages: ['1-0-1'] },
        { name: 'TAB. DECOYPROTIN 20MG (HONEYPOT)', count: 10, commonDosages: ['0-0-1'] },
      ],
      demographics: {
        maleCount: 15,
        femaleCount: 15,
        otherCount: 0,
        pediatricCount: 4,
        adultCount: 20,
        seniorCount: 6,
      },
      consultations: decoyConsultations,
      patientsDirectory: decoyPatients,
      clinicInfo: {
        doctorName: settings?.doctorName,
        clinicName: settings?.clinicName,
      },
    };
  }
  const now = new Date();
  let fromDate: Date | undefined;
  let toDate: Date | undefined;

  if (filter.range === "today") {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  } else if (filter.range === "week") {
    fromDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    toDate = now;
  } else if (filter.range === "month") {
    fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    toDate = now;
  } else if (filter.range === "year") {
    fromDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    toDate = now;
  } else if (filter.range === "custom" && filter.startDate) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(filter.startDate)) {
      const parsedFrom = new Date(`${filter.startDate}T00:00:00`);
      if (!isNaN(parsedFrom.getTime())) {
        fromDate = parsedFrom;
      }
    }
    if (filter.endDate && /^\d{4}-\d{2}-\d{2}$/.test(filter.endDate)) {
      const parsedTo = new Date(`${filter.endDate}T23:59:59`);
      if (!isNaN(parsedTo.getTime())) {
        toDate = parsedTo;
      }
    } else {
      toDate = new Date();
    }
  }

  // Build where conditions
  const conditions = [];
  if (fromDate) {
    conditions.push(gte(prescriptions.createdAt, fromDate));
  }
  if (toDate) {
    conditions.push(lte(prescriptions.createdAt, toDate));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Fetch consultations in range
  const rxResults = await db
    .select({
      id: prescriptions.id,
      patientId: prescriptions.patientId,
      createdAt: prescriptions.createdAt,
      weight: prescriptions.weight,
      bp: prescriptions.bp,
      pulse: prescriptions.pulse,
      temp: prescriptions.temp,
      spo2: prescriptions.spo2,
      chiefComplaints: prescriptions.chiefComplaints,
      clinicalHistory: prescriptions.clinicalHistory,
      diagnosis: prescriptions.diagnosis,
      medications: prescriptions.medications,
      advice: prescriptions.advice,
      labTests: prescriptions.labTests,
      followUpDate: prescriptions.followUpDate,
      patientName: patients.name,
      patientRegNo: patients.regNo,
      patientAge: patients.age,
      patientGender: patients.gender,
      patientPhone: patients.phone,
      patientAbhaId: patients.abhaId,
    })
    .from(prescriptions)
    .innerJoin(patients, eq(prescriptions.patientId, patients.id))
    .where(whereClause)
    .orderBy(desc(prescriptions.createdAt));

  // settings already loaded above

  // Fetch all patients for directory export
  const allPatients = await db
    .select()
    .from(patients)
    .orderBy(desc(patients.createdAt));

  // All time counts
  const allTimeRxCount = (await db.select({ id: prescriptions.id }).from(prescriptions)).length;
  const allTimePatientCount = allPatients.length;

  // Format consultation export items (decrypting any encrypted PHI fields)
  const consultations: ConsultationExportItem[] = rxResults.map((r) => ({
    id: r.id,
    patientId: r.patientId,
    createdAt: r.createdAt,
    patientName: decryptPhi(r.patientName),
    regNo: r.patientRegNo,
    age: r.patientAge,
    gender: r.patientGender,
    phone: decryptPhi(r.patientPhone),
    abhaId: decryptPhi(r.patientAbhaId),
    bp: r.bp,
    weight: r.weight,
    pulse: r.pulse,
    temp: r.temp,
    spo2: r.spo2,
    chiefComplaints: decryptPhi(r.chiefComplaints),
    clinicalHistory: decryptPhi(r.clinicalHistory),
    diagnosis: decryptPhi(r.diagnosis),
    medications: decryptPhi(r.medications),
    advice: decryptPhi(r.advice),
    labTests: decryptPhi(r.labTests),
    followUpDate: r.followUpDate,
    doctorName: settings?.doctorName,
  }));

  // Calculate unique patients in range
  const uniquePatientIds = new Set(consultations.map((r) => r.patientId));

  // Compute Diagnoses Distribution
  const diagnosisMap = new Map<string, number>();
  for (const r of consultations) {
    const diag = (r.diagnosis || "Under Evaluation").trim();
    // Split multiple diagnoses if separated by comma or semicolon
    const parts = diag.split(/[,;&]/).map((s) => s.trim()).filter((s) => s.length > 0);
    if (parts.length === 0) {
      diagnosisMap.set(diag, (diagnosisMap.get(diag) || 0) + 1);
    } else {
      for (const p of parts) {
        diagnosisMap.set(p, (diagnosisMap.get(p) || 0) + 1);
      }
    }
  }

  const totalDiagnosisEntries = Array.from(diagnosisMap.values()).reduce((a, b) => a + b, 0);
  const diagnoses: DiagnosisSummaryItem[] = Array.from(diagnosisMap.entries())
    .map(([diag, count]) => ({
      diagnosis: diag,
      count,
      percentage: totalDiagnosisEntries > 0 ? (count / totalDiagnosisEntries) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  // Compute Top Prescribed Medications
  const medicationMap = new Map<string, { count: number; dosages: Set<string> }>();
  for (const r of consultations) {
    if (!r.medications) continue;
    try {
      const parsed = JSON.parse(r.medications);
      if (Array.isArray(parsed)) {
        for (const m of parsed) {
          if (!m.name) continue;
          const cleanName = m.name.trim();
          const entry = medicationMap.get(cleanName) || { count: 0, dosages: new Set<string>() };
          entry.count += 1;
          if (m.dosage) entry.dosages.add(m.dosage);
          medicationMap.set(cleanName, entry);
        }
      }
    } catch {
      // ignore
    }
  }

  const medications: MedicationSummaryItem[] = Array.from(medicationMap.entries())
    .map(([name, data]) => ({
      name,
      count: data.count,
      commonDosages: Array.from(data.dosages),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  // Compute Demographics
  let maleCount = 0;
  let femaleCount = 0;
  let otherCount = 0;
  let pediatricCount = 0;
  let adultCount = 0;
  let seniorCount = 0;

  for (const r of rxResults) {
    const g = (r.patientGender || "").toLowerCase();
    if (g.startsWith("m")) maleCount++;
    else if (g.startsWith("f")) femaleCount++;
    else otherCount++;

    const age = Number(r.patientAge) || 0;
    if (age < 18) pediatricCount++;
    else if (age < 60) adultCount++;
    else seniorCount++;
  }

  // Build Patient Directory with visit stats
  // Group all prescriptions by patient
  const allRx = await db.select({ patientId: prescriptions.patientId, createdAt: prescriptions.createdAt }).from(prescriptions);
  const patientVisitStats = new Map<number, { count: number; lastVisit: Date | null }>();
  for (const rx of allRx) {
    const stat = patientVisitStats.get(rx.patientId) || { count: 0, lastVisit: null };
    stat.count++;
    if (rx.createdAt && (!stat.lastVisit || new Date(rx.createdAt) > new Date(stat.lastVisit))) {
      stat.lastVisit = rx.createdAt;
    }
    patientVisitStats.set(rx.patientId, stat);
  }

  const patientsDirectory: PatientExportItem[] = allPatients.map((rawPatient) => {
    const p = decryptPatientFields(rawPatient);
    const stat = patientVisitStats.get(p.id) || { count: 0, lastVisit: null };
    return {
      id: p.id,
      regNo: p.regNo,
      name: p.name,
      age: p.age,
      gender: p.gender,
      phone: p.phone,
      abhaId: p.abhaId,
      createdAt: p.createdAt,
      totalVisits: stat.count,
      lastVisitDate: stat.lastVisit,
    };
  });

  return {
    stats: {
      totalConsultationsInRange: rxResults.length,
      allTimeConsultations: allTimeRxCount,
      uniquePatientsInRange: uniquePatientIds.size,
      allTimePatients: allTimePatientCount,
      mostCommonDiagnosis: diagnoses[0]?.diagnosis || "None recorded",
      mostCommonDrug: medications[0]?.name || "None recorded",
    },
    diagnoses,
    medications,
    demographics: {
      maleCount,
      femaleCount,
      otherCount,
      pediatricCount,
      adultCount,
      seniorCount,
    },
    consultations,
    patientsDirectory,
    clinicInfo: {
      doctorName: settings?.doctorName,
      clinicName: settings?.clinicName,
    },
  };
}
