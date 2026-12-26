/**
 * M7 v2: incremental wiring from legacy clinical actions into the encounter spine.
 * Additive only — legacy rows remain authoritative; spine failures are logged and
 * never block an already-sealed clinical record.
 */
import {
  createEncounter, addObservation, findEncounterByReference,
  type Encounter, type ObservationCategory,
} from './encounter-spine';
import { getCodingsForLocalTerm } from '@/lib/terminology/concepts';
import { extractIcd10Code } from '@/lib/fhir/fhir-converter';
import { sqlite } from '@/db';
import type { LabResultParameter } from '@/types';

function observationExists(input: {
  encounterId: number;
  patientId: number;
  category: string;
  code: string | null;
  valueText: string | null;
  valueNumber: number | null;
  source: string;
  sourceId: number | null;
}): boolean {
  const row = sqlite.prepare(`
    SELECT id FROM observations
    WHERE encounter_id = ? AND patient_id = ? AND category = ?
      AND COALESCE(code, '') = COALESCE(?, '')
      AND COALESCE(value_text, '') = COALESCE(?, '')
      AND COALESCE(value_number, -999999) = COALESCE(?, -999999)
      AND source = ? AND COALESCE(source_id, -1) = COALESCE(?, -1)
    LIMIT 1
  `).get(input.encounterId, input.patientId, input.category, input.code,
    input.valueText, input.valueNumber, input.source, input.sourceId);
  return Boolean(row);
}

function addObservationOnce(input: Parameters<typeof addObservation>[0]): void {
  if (observationExists({
    encounterId: input.encounterId,
    patientId: input.patientId,
    category: input.category,
    code: input.code || null,
    valueText: input.valueText || null,
    valueNumber: input.valueNumber ?? null,
    source: input.source,
    sourceId: input.sourceId ?? null,
  })) return;
  addObservation(input);
}

function resolveOrCreateEncounter(input: {
  patientId: number;
  encounterType: 'OPD' | 'LAB' | 'DIAGNOSTIC';
  referenceType: string;
  referenceId: number;
  chiefComplaint?: string | null;
}): Encounter {
  return findEncounterByReference(input.referenceType, input.referenceId)
    || createEncounter({
      patientId: input.patientId,
      encounterType: input.encounterType,
      chiefComplaint: input.chiefComplaint,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
    });
}

export function wireLabReportToSpine(input: {
  reportId: number;
  patientId: number;
  testName: string;
  results: LabResultParameter[];
  source?: string;
}): void {
  const enc = resolveOrCreateEncounter({
    patientId: input.patientId,
    encounterType: 'LAB',
    referenceType: 'lab_report',
    referenceId: input.reportId,
    chiefComplaint: input.testName,
  });
  for (const param of input.results) {
    if (!param.parameter || (param.value ?? '') === '') continue;
    const coding = getCodingsForLocalTerm('lab_test', param.parameter)[0];
    const num = Number(param.value);
    addObservationOnce({
      encounterId: enc.id,
      patientId: input.patientId,
      category: 'LAB',
      codeSystem: coding?.system || null,
      code: coding?.code || null,
      codeDisplay: coding?.display || param.parameter,
      valueText: Number.isFinite(num) ? null : param.value,
      valueNumber: Number.isFinite(num) ? num : null,
      unit: param.unit || null,
      source: input.source || 'MANUAL',
      sourceId: input.reportId,
    });
  }
}

export interface PrescriptionVitalsInput {
  weight?: string | number | null;
  height?: string | number | null;
  bp?: string | null;
  pulse?: string | number | null;
  temp?: string | number | null;
  spo2?: string | number | null;
  rbs?: string | number | null;
  respiratoryRate?: string | number | null;
}

const VITAL_FIELDS: Array<[keyof PrescriptionVitalsInput, string, string]> = [
  ['weight', 'Weight', 'kg'],
  ['height', 'Height', 'cm'],
  ['bp', 'Blood Pressure', 'mmHg'],
  ['pulse', 'Pulse', 'bpm'],
  ['temp', 'Temperature', '°C'],
  ['spo2', 'SpO2', '%'],
  ['rbs', 'Random Blood Sugar', 'mg/dL'],
  ['respiratoryRate', 'Respiratory Rate', 'breaths/min'],
];

export function wirePrescriptionToSpine(input: {
  prescriptionId: number;
  patientId: number;
  chiefComplaint?: string | null;
  diagnosis?: string | null;
  vitals?: PrescriptionVitalsInput;
}): void {
  const enc = resolveOrCreateEncounter({
    patientId: input.patientId,
    encounterType: 'OPD',
    referenceType: 'prescription',
    referenceId: input.prescriptionId,
    chiefComplaint: input.chiefComplaint,
  });
  if (input.diagnosis) {
    // Coding accuracy only: emit ICD-10 when the physician explicitly supplied it.
    const icd = extractIcd10Code(input.diagnosis);
    addObservationOnce({
      encounterId: enc.id,
      patientId: input.patientId,
      category: 'CLINICAL',
      codeSystem: icd.code ? 'http://hl7.org/fhir/sid/icd-10' : null,
      code: icd.code || null,
      codeDisplay: 'Diagnosis',
      valueText: input.diagnosis,
      source: 'PRESCRIPTION',
      sourceId: input.prescriptionId,
    });
  }
  // Uncoded until terminology mappings are doctor-approved; no codes are inferred here.
  for (const [key, display, unit] of VITAL_FIELDS) {
    const raw = input.vitals?.[key];
    const value = String(raw ?? '').trim();
    if (!value) continue;
    const num = Number(value);
    addObservationOnce({
      encounterId: enc.id,
      patientId: input.patientId,
      category: 'VITALS',
      codeSystem: null,
      code: null,
      codeDisplay: display,
      valueText: Number.isFinite(num) ? null : value,
      valueNumber: Number.isFinite(num) ? num : null,
      unit,
      source: 'PRESCRIPTION',
      sourceId: input.prescriptionId,
    });
  }
}

export function safeWireLabReportToSpine(input: Parameters<typeof wireLabReportToSpine>[0]): void {
  try { wireLabReportToSpine(input); }
  catch (err) { console.warn('[SPINE] lab wiring skipped:', (err as Error).message); }
}

export function safeWirePrescriptionToSpine(input: Parameters<typeof wirePrescriptionToSpine>[0]): void {
  try { wirePrescriptionToSpine(input); }
  catch (err) { console.warn('[SPINE] prescription wiring skipped:', (err as Error).message); }
}

export type SpineCategory = ObservationCategory;
