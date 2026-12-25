/**
 * M7: Longitudinal encounter / observation spine.
 *
 * Additive structure: links OPD, IPD, lab, ECG and imported device observations
 * to one visit per patient. Legacy tables stay intact. Cross-patient linkage is
 * rejected so imported data can never attach to the wrong person.
 */
import crypto from 'crypto';
import { sqlite } from '@/db';
import { logAuditEvent } from '@/lib/audit';

export type EncounterType = 'OPD' | 'IPD' | 'EMERGENCY' | 'FOLLOW_UP' | 'LAB' | 'DIAGNOSTIC';
export type ObservationCategory = 'VITALS' | 'LAB' | 'ECG' | 'IMAGING' | 'CLINICAL';

const ENCOUNTER_TYPES = new Set<EncounterType>(['OPD', 'IPD', 'EMERGENCY', 'FOLLOW_UP', 'LAB', 'DIAGNOSTIC']);
const OBS_CATEGORIES = new Set<ObservationCategory>(['VITALS', 'LAB', 'ECG', 'IMAGING', 'CLINICAL']);

export interface Encounter {
  id: number;
  uuid: string;
  patientId: number;
  encounterType: EncounterType;
  encounterDate: number;
  status: string;
  chiefComplaint: string | null;
  referenceType: string | null;
  referenceId: number | null;
}

export interface Observation {
  id: number;
  encounterId: number;
  patientId: number;
  category: ObservationCategory;
  codeSystem: string | null;
  code: string | null;
  codeDisplay: string | null;
  valueText: string | null;
  valueNumber: number | null;
  unit: string | null;
  recordedAt: number;
  source: string;
  sourceId: number | null;
  digitalSeal: string | null;
}


export interface EncounterRow {
  id: number; uuid: string; patient_id: number; encounter_type: EncounterType;
  encounter_date: number; status: string; chief_complaint: string | null;
  reference_type: string | null; reference_id: number | null;
}
export interface ObservationRow {
  id: number; encounter_id: number; patient_id: number; category: ObservationCategory;
  code_system: string | null; code: string | null; code_display: string | null;
  value_text: string | null; value_number: number | null; unit: string | null;
  recorded_at: number; source: string; source_id: number | null; digital_seal: string | null;
}
export function mapEncounter(r: EncounterRow): Encounter {
  return {
    id: r.id, uuid: r.uuid, patientId: r.patient_id, encounterType: r.encounter_type,
    encounterDate: r.encounter_date, status: r.status, chiefComplaint: r.chief_complaint,
    referenceType: r.reference_type, referenceId: r.reference_id,
  };
}
export function mapObservation(r: ObservationRow): Observation {
  return {
    id: r.id, encounterId: r.encounter_id, patientId: r.patient_id, category: r.category,
    codeSystem: r.code_system, code: r.code, codeDisplay: r.code_display,
    valueText: r.value_text, valueNumber: r.value_number, unit: r.unit,
    recordedAt: r.recorded_at, source: r.source, sourceId: r.source_id, digitalSeal: r.digital_seal,
  };
}

export function createEncounter(input: {
  patientId: number;
  encounterType: EncounterType;
  chiefComplaint?: string | null;
  referenceType?: string | null;
  referenceId?: number | null;
}): Encounter {
  if (!ENCOUNTER_TYPES.has(input.encounterType)) throw new Error('INVALID_ENCOUNTER_TYPE');
  const exists = sqlite.prepare('SELECT id FROM patients WHERE id = ?').get(input.patientId);
  if (!exists) throw new Error('PATIENT_NOT_FOUND');
  const now = Date.now();
  const uuid = crypto.randomUUID();
  const res = sqlite.prepare(`
    INSERT INTO encounters (uuid, patient_id, encounter_type, encounter_date, status, chief_complaint, reference_type, reference_id, created_at)
    VALUES (?, ?, ?, ?, 'IN_PROGRESS', ?, ?, ?, ?)
  `).run(uuid, input.patientId, input.encounterType, now,
    input.chiefComplaint?.trim() || null, input.referenceType || null, input.referenceId ?? null, now);
  void logAuditEvent({ action: 'ENCOUNTER_CREATED', actorRole: 'SYSTEM',
    details: `Created ${input.encounterType} encounter ${uuid.slice(0, 8)} for patient #${input.patientId}`,
    status: 'SUCCESS' });
  return getEncounter(Number(res.lastInsertRowid))!;
}

export function getEncounter(id: number): Encounter | null {
  const row = sqlite.prepare('SELECT * FROM encounters WHERE id = ?').get(id) as EncounterRow | undefined;
  return row ? mapEncounter(row) : null;
}

export function findEncounterByReference(referenceType: string, referenceId: number): Encounter | null {
  const row = sqlite.prepare('SELECT * FROM encounters WHERE reference_type = ? AND reference_id = ? ORDER BY id DESC LIMIT 1')
    .get(referenceType, referenceId) as EncounterRow | undefined;
  return row ? mapEncounter(row) : null;
}

export function addObservation(input: {
  encounterId: number;
  patientId: number;
  category: ObservationCategory;
  codeSystem?: string | null;
  code?: string | null;
  codeDisplay?: string | null;
  valueText?: string | null;
  valueNumber?: number | null;
  unit?: string | null;
  source: string;
  sourceId?: number | null;
  digitalSeal?: string | null;
}): Observation {
  if (!OBS_CATEGORIES.has(input.category)) throw new Error('INVALID_OBSERVATION_CATEGORY');
  const encounter = getEncounter(input.encounterId);
  if (!encounter) throw new Error('ENCOUNTER_NOT_FOUND');
  if (encounter.patientId !== input.patientId) throw new Error('CROSS_PATIENT_LINK_REJECTED');
  const now = Date.now();
  const res = sqlite.prepare(`
    INSERT INTO observations (encounter_id, patient_id, category, code_system, code, code_display,
      value_text, value_number, unit, recorded_at, source, source_id, digital_seal, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(input.encounterId, input.patientId, input.category, input.codeSystem || null, input.code || null,
    input.codeDisplay || null, input.valueText || null, input.valueNumber ?? null, input.unit || null,
    now, input.source, input.sourceId ?? null, input.digitalSeal || null, now);
  void logAuditEvent({ action: 'OBSERVATION_RECORDED', actorRole: 'SYSTEM',
    details: `Recorded ${input.category} observation for encounter #${input.encounterId}, patient #${input.patientId}`,
    status: 'SUCCESS' });
  return mapObservation(sqlite.prepare('SELECT * FROM observations WHERE id = ?').get(Number(res.lastInsertRowid)) as ObservationRow);
}

export function getObservationsForEncounter(encounterId: number): Observation[] {
  return (sqlite.prepare('SELECT * FROM observations WHERE encounter_id = ? ORDER BY recorded_at, id')
    .all(encounterId) as ObservationRow[]).map(mapObservation);
}

export function getEncounterTimeline(patientId: number, limit = 20): Array<{ encounter: Encounter; observations: Observation[] }> {
  const rows = (sqlite.prepare('SELECT * FROM encounters WHERE patient_id = ? ORDER BY encounter_date DESC LIMIT ?')
    .all(patientId, Math.max(1, Math.min(100, Math.floor(limit)))) as EncounterRow[]).map(mapEncounter);
  return rows.map((encounter) => ({ encounter, observations: getObservationsForEncounter(encounter.id) }));
}
