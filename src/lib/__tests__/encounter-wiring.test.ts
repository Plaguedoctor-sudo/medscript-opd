import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sqlite } from '@/db';
import { wireLabReportToSpine, wirePrescriptionToSpine, safeWireLabReportToSpine } from '@/lib/clinical/encounter-wiring';
import { getEncounterTimeline, findEncounterByReference } from '@/lib/clinical/encounter-spine';
import { approveConceptMapping } from '@/lib/terminology/concepts';

const patientId = 987501;
const labReportId = 777701;
const prescriptionId = 777702;
const system = 'http://loinc.org';

beforeAll(() => {
  sqlite.prepare('INSERT OR IGNORE INTO patients (id, reg_no, name, age, gender) VALUES (?, ?, ?, 45, ?)')
    .run(patientId, 'WIRE-TEST-1', 'Wiring Test Patient', 'Male');
});

afterAll(() => {
  for (const [type, id] of [['lab_report', labReportId], ['prescription', prescriptionId]] as const) {
    const enc = findEncounterByReference(type, id);
    if (enc) {
      sqlite.prepare('DELETE FROM observations WHERE encounter_id = ?').run(enc.id);
      sqlite.prepare('DELETE FROM encounters WHERE id = ?').run(enc.id);
    }
  }
  sqlite.prepare('DELETE FROM concept_mappings WHERE system = ? AND local_key = ?').run(system, 'Hemoglobin');
  sqlite.prepare('DELETE FROM patients WHERE id = ?').run(patientId);
});

describe('M7 v2 incremental spine wiring', () => {
  it('wires lab results into a reusable coded encounter', async () => {
    await approveConceptMapping({
      localType: 'lab_test', localKey: 'Hemoglobin', system, code: '718-7',
      display: 'Hemoglobin', approvedBy: 'Dr. Test',
    });
    const input = {
      reportId: labReportId, patientId, testName: 'CBC', source: 'ASTM',
      results: [{ parameter: 'Hemoglobin', value: '13.4', unit: 'g/dL', referenceRange: '', flag: 'NORMAL' as const }],
    };
    wireLabReportToSpine(input);
    wireLabReportToSpine(input); // idempotent: reuse encounter, no duplicate
    const enc = findEncounterByReference('lab_report', labReportId);
    expect(enc?.patientId).toBe(patientId);
    const timeline = getEncounterTimeline(patientId);
    const lab = timeline.find((t) => t.encounter.id === enc!.id);
    expect(lab?.observations).toHaveLength(1);
    expect(lab?.observations[0].code).toBe('718-7');
    expect(lab?.observations[0].valueNumber).toBe(13.4);
  });

  it('wires a prescription OPD encounter, explicitly coded diagnosis and uncoded vitals', () => {
    wirePrescriptionToSpine({
      prescriptionId, patientId, chiefComplaint: 'Cough', diagnosis: 'URI [ICD-10: J06.9]',
      vitals: { bp: '120/80', pulse: '76', temp: '37.2', spo2: '98' },
    });
    wirePrescriptionToSpine({
      prescriptionId, patientId, chiefComplaint: 'Cough', diagnosis: 'URI [ICD-10: J06.9]',
      vitals: { bp: '120/80', pulse: '76', temp: '37.2', spo2: '98' },
    }); // idempotent retry
    const enc = findEncounterByReference('prescription', prescriptionId);
    expect(enc?.encounterType).toBe('OPD');
    const t = getEncounterTimeline(patientId).find((x) => x.encounter.id === enc!.id);
    expect(t?.observations).toHaveLength(5); // 1 diagnosis + 4 vitals
    expect(t?.observations[0].valueText).toBe('URI [ICD-10: J06.9]');
    expect(t?.observations[0].codeSystem).toBe('http://hl7.org/fhir/sid/icd-10');
    expect(t?.observations[0].code).toBe('J06.9');
    const bp = t?.observations.find((o) => o.codeDisplay === 'Blood Pressure');
    expect(bp?.valueText).toBe('120/80');
    expect(bp?.unit).toBe('mmHg');
    expect(bp?.codeSystem).toBeNull();
    expect(t?.observations.find((o) => o.codeDisplay === 'Pulse')?.valueNumber).toBe(76);
  });

  it('never throws from the safe wrapper on invalid input', () => {
    expect(() => safeWireLabReportToSpine({ reportId: 1, patientId: -1, testName: 'X', results: [] })).not.toThrow();
  });
});
