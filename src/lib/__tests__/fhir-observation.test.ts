import { describe, it, expect } from 'vitest';
import { labResultToFhirObservation, parseLabResultsJson } from '@/lib/fhir/fhir-observation';

describe('FHIR R4 Observation mapping', () => {
  it('maps numeric lab results to FHIR R4 Observation structure', () => {
    const obs = labResultToFhirObservation({
      reportId: 42,
      patientId: 7,
      effective: new Date('2026-12-24T10:00:00Z'),
      parameter: { parameter: 'Hemoglobin', value: '13.2', unit: 'g/dL', referenceRange: '12.0-15.0', flag: 'NORMAL' },
    });
    expect(obs.resourceType).toBe('Observation');
    expect(obs.status).toBe('final');
    expect(obs.code.text).toBe('Hemoglobin');
    expect(obs.subject.reference).toBe('Patient/pt-7');
    expect(obs.valueQuantity).toEqual({ value: 13.2, unit: 'g/dL' });
    expect(obs.category[0].coding[0].code).toBe('laboratory');
    expect(obs.referenceRange?.[0].text).toBe('12.0-15.0');
    expect(obs.interpretation?.[0].text).toBe('NORMAL');
  });

  it('falls back to valueString for non-numeric results', () => {
    const obs = labResultToFhirObservation({
      reportId: 1, patientId: 2, effective: new Date(),
      parameter: { parameter: 'Blood Group', value: 'O+', unit: '', referenceRange: '' },
    });
    expect(obs.valueQuantity).toBeUndefined();
    expect(obs.valueString).toBe('O+');
  });

  it('parses malformed or empty lab results JSON safely', () => {
    expect(parseLabResultsJson(null)).toEqual([]);
    expect(parseLabResultsJson('not-json')).toEqual([]);
    expect(parseLabResultsJson('{"a":1}')).toEqual([]);
    expect(parseLabResultsJson('[{"parameter":"Glucose","value":"90","unit":"mg/dL","referenceRange":"70-110"}]')).toHaveLength(1);
  });
});
