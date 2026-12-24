import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sqlite } from '@/db';
import {
  createEncounter, getEncounter, findEncounterByReference,
  addObservation, getObservationsForEncounter, getEncounterTimeline,
} from '@/lib/clinical/encounter-spine';

const p1 = 987401;
const p2 = 987402;
const createdEncounters: number[] = [];

beforeAll(() => {
  sqlite.prepare('INSERT OR IGNORE INTO patients (id, reg_no, name, age, gender) VALUES (?, ?, ?, 30, ?)').run(p1, 'ENC-TEST-1', 'Encounter Test A', 'Female');
  sqlite.prepare('INSERT OR IGNORE INTO patients (id, reg_no, name, age, gender) VALUES (?, ?, ?, 31, ?)').run(p2, 'ENC-TEST-2', 'Encounter Test B', 'Male');
});

afterAll(() => {
  for (const id of createdEncounters) {
    sqlite.prepare('DELETE FROM observations WHERE encounter_id = ?').run(id);
    sqlite.prepare('DELETE FROM encounters WHERE id = ?').run(id);
  }
  sqlite.prepare('DELETE FROM patients WHERE id IN (?, ?)').run(p1, p2);
});

describe('M7 encounter / observation spine', () => {
  it('creates encounters linked to a patient and legacy reference', () => {
    const enc = createEncounter({ patientId: p1, encounterType: 'OPD', chiefComplaint: 'Fever', referenceType: 'prescription', referenceId: 55501 });
    createdEncounters.push(enc.id);
    expect(getEncounter(enc.id)?.patientId).toBe(p1);
    expect(findEncounterByReference('prescription', 55501)?.id).toBe(enc.id);
    expect(() => createEncounter({ patientId: 999999999, encounterType: 'OPD' })).toThrow('PATIENT_NOT_FOUND');
  });

  it('records coded observations and rejects cross-patient linkage', () => {
    const enc = createEncounter({ patientId: p1, encounterType: 'LAB', referenceType: 'lab_report', referenceId: 55502 });
    createdEncounters.push(enc.id);
    const obs = addObservation({
      encounterId: enc.id, patientId: p1, category: 'LAB',
      codeSystem: 'http://loinc.org', code: '718-7', codeDisplay: 'Hemoglobin',
      valueNumber: 13.2, unit: 'g/dL', source: 'ASTM', sourceId: 55502,
    });
    expect(obs.patientId).toBe(p1);
    expect(getObservationsForEncounter(enc.id)).toHaveLength(1);
    expect(() => addObservation({ encounterId: enc.id, patientId: p2, category: 'LAB', source: 'ASTM' }))
      .toThrow('CROSS_PATIENT_LINK_REJECTED');
    const timeline = getEncounterTimeline(p1);
    expect(timeline.length).toBeGreaterThanOrEqual(2);
    expect(timeline.some((t) => t.encounter.id === enc.id && t.observations[0]?.code === '718-7')).toBe(true);
  });
});
