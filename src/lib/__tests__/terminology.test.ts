import { describe, it, expect, afterAll } from 'vitest';
import { sqlite } from '@/db';
import {
  registerDictionary, importConcepts, parseConceptCsv, resolveConcept,
  listConcepts, approveConceptMapping, getCodingsForLocalTerm, getCodeSystemResource,
} from '@/lib/terminology/concepts';
import { labResultToFhirObservation } from '@/lib/fhir/fhir-observation';

const system = 'http://loinc.org';
const testCode = 'TEST-LOINC-718-7';

afterAll(() => {
  sqlite.prepare('DELETE FROM concept_mappings WHERE system = ? AND local_key = ?').run(system, 'Hemoglobin');
  sqlite.prepare('DELETE FROM concepts WHERE system = ?').run(system);
  sqlite.prepare('DELETE FROM concept_dictionaries WHERE system = ?').run(system);
});

describe('M6 terminology scaffolding', () => {
  it('parses generic system,code,display CSV', () => {
    const rows = parseConceptCsv('system,code,display\nhttp://loinc.org,1234-5,Glucose\n,2345-6,Urea', 'http://loinc.org');
    expect(rows).toEqual([
      { system: 'http://loinc.org', code: '1234-5', display: 'Glucose' },
      { system: 'http://loinc.org', code: '2345-6', display: 'Urea' },
    ]);
  });

  it('imports, resolves and lists concepts idempotently', async () => {
    const dictId = registerDictionary({ name: 'Test LOINC subset', version: '1.0', system, source: 'test' });
    expect(importConcepts(dictId, [{ system, code: testCode, display: 'Hemoglobin [Mass/volume] in Blood' }])).toBe(1);
    expect(importConcepts(dictId, [{ system, code: testCode, display: 'Hemoglobin [Mass/volume] in Blood' }])).toBe(1);
    expect(resolveConcept(system, testCode)?.display).toContain('Hemoglobin');
    expect(listConcepts(system).some((c) => c.code === testCode)).toBe(true);
    expect(getCodeSystemResource(system)?.resourceType).toBe('CodeSystem');
  });

  it('requires clinician approval before a local term emits a coded value', async () => {
    expect(getCodingsForLocalTerm('lab_parameter', 'Hemoglobin')).toEqual([]);
    await expect(approveConceptMapping({ localType: 'lab_parameter', localKey: 'Hemoglobin', system, code: testCode }))
      .rejects.toThrow(/approvedBy/);
    await approveConceptMapping({
      localType: 'lab_parameter', localKey: 'Hemoglobin', system, code: testCode,
      approvedBy: 'Dr. Test Clinician',
    });
    expect(getCodingsForLocalTerm('lab_parameter', 'Hemoglobin')).toHaveLength(1);
    const obs = labResultToFhirObservation({
      reportId: 1, patientId: 2, effective: new Date(),
      parameter: { parameter: 'Hemoglobin', value: '13.2', unit: 'g/dL', referenceRange: '' },
      coding: getCodingsForLocalTerm('lab_parameter', 'Hemoglobin')[0],
    });
    expect(obs.code.coding?.[0]).toMatchObject({ system, code: testCode });
  });
});
