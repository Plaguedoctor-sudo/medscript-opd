import { describe, it, expect } from 'vitest';
import { encounterToFhir, spineObservationToFhir } from '@/lib/fhir/fhir-spine';
import type { Encounter, Observation } from '@/lib/clinical/encounter-spine';

const enc: Encounter = {
  id: 12, uuid: '11111111-2222-4333-8444-555555555555', patientId: 7,
  encounterType: 'IPD', encounterDate: Date.parse('2026-12-25T10:00:00Z'),
  status: 'COMPLETED', chiefComplaint: 'Fever', referenceType: null, referenceId: null,
};
const obs: Observation = {
  id: 3, encounterId: 12, patientId: 7, category: 'LAB',
  codeSystem: 'http://loinc.org', code: '718-7', codeDisplay: 'Hemoglobin',
  valueText: null, valueNumber: 13.2, unit: 'g/dL', recordedAt: Date.parse('2026-12-25T10:05:00Z'),
  source: 'ASTM', sourceId: null, digitalSeal: null,
};

describe('M5/M7 v3 FHIR spine mapping', () => {
  it('maps an encounter to FHIR R4 Encounter', () => {
    const f = encounterToFhir(enc);
    expect(f.resourceType).toBe('Encounter');
    expect(f.status).toBe('finished');
    expect(f.class.code).toBe('IMP');
    expect(f.subject.reference).toBe('Patient/pt-7');
    expect(f.identifier[0].value).toBe(enc.uuid);
    expect(f.reasonCode?.[0].text).toBe('Fever');
    expect(encounterToFhir({ ...enc, encounterType: 'OPD', status: 'IN_PROGRESS' }).status).toBe('in-progress');
  });

  it('maps a spine observation to FHIR R4 Observation with approved coding', () => {
    const f = spineObservationToFhir(obs);
    expect(f.resourceType).toBe('Observation');
    expect(f.code.coding?.[0]).toMatchObject({ system: 'http://loinc.org', code: '718-7' });
    expect(f.subject.reference).toBe('Patient/pt-7');
    expect(f.valueQuantity).toEqual({ value: 13.2, unit: 'g/dL' });
    expect(spineObservationToFhir({ ...obs, valueNumber: null, valueText: 'O+' }).valueString).toBe('O+');
  });
});
