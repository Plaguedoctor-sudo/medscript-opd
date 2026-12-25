import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { sqlite } from '@/db';
import {
  spineObservationToFhirCondition,
  encounterToFhirDiagnosticReport,
} from '@/lib/fhir/fhir-spine';
import type { Encounter, Observation } from '@/lib/clinical/encounter-spine';
import { GET as conditionSearch } from '@/app/api/fhir/R4/Condition/route';
import { GET as conditionRead } from '@/app/api/fhir/R4/Condition/[id]/route';
import { GET as reportSearch } from '@/app/api/fhir/R4/DiagnosticReport/route';
import { GET as reportRead } from '@/app/api/fhir/R4/DiagnosticReport/[id]/route';
import { GET as capability } from '@/app/api/fhir/R4/metadata/route';
import { GET as patientRead } from '@/app/api/fhir/R4/Patient/[id]/route';
import { GET as observationRead } from '@/app/api/fhir/R4/Observation/[id]/route';
import { GET as medicationRequestRead } from '@/app/api/fhir/R4/MedicationRequest/[id]/route';
import { prescriptionToFhirBundle } from '@/lib/fhir/fhir-converter';

const state = vi.hoisted(() => ({ role: 'admin_doctor' as string }));

vi.mock('@/lib/auth', () => ({
  isAuthenticated: async () => true,
  getCurrentUserRole: async () => state.role,
}));
vi.mock('@/lib/rate-limiter', () => ({
  getClientIp: async () => '127.0.0.1',
  checkFhirQueryRateLimit: () => ({ allowed: true }),
  recordFhirQueryAttempt: () => undefined,
}));
vi.mock('@/lib/audit', () => ({ logAuditEvent: async () => undefined }));

const patientId = 987601;
const otherPatientId = 987602;
let encId = 0;
let diagObsId = 0;
let labObsId = 0;
let prescriptionId = 0;

beforeAll(() => {
  sqlite.prepare('INSERT OR IGNORE INTO patients (id, reg_no, name, age, gender) VALUES (?, ?, ?, 40, ?)')
    .run(patientId, 'FHIR-CR-1', 'FHIR Condition Patient', 'Female');
  sqlite.prepare('INSERT OR IGNORE INTO patients (id, reg_no, name, age, gender) VALUES (?, ?, ?, 42, ?)')
    .run(otherPatientId, 'FHIR-CR-2', 'FHIR Other Patient', 'Male');
  const now = Date.now();
  const res = sqlite.prepare(`
    INSERT INTO encounters (uuid, patient_id, encounter_type, encounter_date, status, chief_complaint, reference_type, reference_id, created_at)
    VALUES (?, ?, 'OPD', ?, 'COMPLETED', 'Cough', 'prescription', 987699, ?)
  `).run(`fhir-cr-${now}`, patientId, now, now);
  encId = Number(res.lastInsertRowid);
  diagObsId = Number(sqlite.prepare(`
    INSERT INTO observations (encounter_id, patient_id, category, code_display, value_text, recorded_at, source, created_at)
    VALUES (?, ?, 'CLINICAL', 'Diagnosis', 'Acute bronchitis [ICD-10: J20.9]', ?, 'PRESCRIPTION', ?)
  `).run(encId, patientId, now, now).lastInsertRowid);
  labObsId = Number(sqlite.prepare(`
    INSERT INTO observations (encounter_id, patient_id, category, code_system, code, code_display, value_number, unit, recorded_at, source, created_at)
    VALUES (?, ?, 'LAB', 'http://loinc.org', '718-7', 'Hemoglobin', 12.8, 'g/dL', ?, 'LAB_ACTION', ?)
  `).run(encId, patientId, now + 1000, now + 1000).lastInsertRowid);
  sampleEnc = { ...sampleEnc, id: encId };
  sampleObs = { ...sampleObs, id: diagObsId, encounterId: encId };
  sampleLab = { ...sampleLab, id: labObsId, encounterId: encId };
  prescriptionId = Number(sqlite.prepare(`
    INSERT INTO prescriptions (patient_id, doctor_name, diagnosis, medications, created_at)
    VALUES (?, 'Dr. FHIR Test', 'Acute bronchitis [ICD-10: J20.9]', ?, ?)
  `).run(patientId, '[{"name":"Tab. Paracetamol","dosage":"1 tab","timing":"SOS"}]', now).lastInsertRowid);
});

afterAll(() => {
  sqlite.prepare('DELETE FROM prescriptions WHERE id = ?').run(prescriptionId);
  sqlite.prepare('DELETE FROM observations WHERE encounter_id = ?').run(encId);
  sqlite.prepare('DELETE FROM encounters WHERE id = ?').run(encId);
  sqlite.prepare('DELETE FROM patients WHERE id IN (?, ?)').run(patientId, otherPatientId);
});

let sampleEnc: Encounter;
let sampleObs: Observation;
let sampleLab: Observation;
sampleEnc = {
  id: 0, uuid: 'fhir-cr-map', patientId, encounterType: 'OPD', encounterDate: Date.now(),
  status: 'COMPLETED', chiefComplaint: 'Cough', referenceType: 'prescription', referenceId: 987699,
};
sampleObs = {
  id: 0, encounterId: 0, patientId, category: 'CLINICAL',
  codeSystem: null, code: null, codeDisplay: 'Diagnosis',
  valueText: 'Acute bronchitis [ICD-10: J20.9]', valueNumber: null, unit: null,
  recordedAt: Date.now(), source: 'PRESCRIPTION', sourceId: null, digitalSeal: null,
};
sampleLab = {
  ...sampleObs, category: 'LAB', codeSystem: 'http://loinc.org',
  code: '718-7', codeDisplay: 'Hemoglobin', valueText: null, valueNumber: 12.8, unit: 'g/dL',
};

describe('M5/M7 v4 — spine-backed Condition and DiagnosticReport', () => {
  it('maps diagnosis observations to Conditions with explicit ICD-10 coding only', () => {
    const cond = spineObservationToFhirCondition(sampleObs);
    expect(cond?.resourceType).toBe('Condition');
    expect(cond?.code.coding?.[0]).toMatchObject({ system: 'http://hl7.org/fhir/sid/icd-10', code: 'J20.9' });
    expect(cond?.subject.reference).toBe(`Patient/pt-${patientId}`);
    expect(cond?.encounter?.reference).toBe(`Encounter/${encId}`);
    expect(spineObservationToFhirCondition({ ...sampleObs, valueText: 'Viral illness' })?.code.coding).toBeUndefined();
    expect(spineObservationToFhirCondition(sampleLab)).toBeNull();
  });

  it('maps one encounter of diagnostic observations to a DiagnosticReport with result references', () => {
    const report = encounterToFhirDiagnosticReport(sampleEnc, [sampleLab, sampleObs]);
    expect(report.resourceType).toBe('DiagnosticReport');
    expect(report.status).toBe('final');
    expect(report.category[0].coding?.[0].code).toBe('LAB');
    expect(report.result).toEqual([{ reference: `Observation/spine-obs-${labObsId}` }]);
    expect(report.subject.reference).toBe(`Patient/pt-${patientId}`);
    expect(encounterToFhirDiagnosticReport(sampleEnc, [
      { ...sampleLab, patientId: otherPatientId },
    ]).result).toEqual([]);
  });

  it('serves Condition search and read with patient scoping', async () => {
    const res = await conditionSearch(new Request('http://localhost/api/fhir/R4/Condition?patient=' + patientId));
    expect(res.status).toBe(200);
    const bundle = await res.json();
    expect(bundle.resourceType).toBe('Bundle');
    expect(bundle.entry.some((e: { resource: { id: string } }) => e.resource.id === `spine-cond-${diagObsId}`)).toBe(true);

    const one = await conditionRead(new Request('http://localhost/api/fhir/R4/Condition/spine-cond-' + diagObsId),
      { params: Promise.resolve({ id: `spine-cond-${diagObsId}` }) });
    expect(one.status).toBe(200);
    expect((await one.json()).code.coding[0].code).toBe('J20.9');

    const other = await conditionSearch(new Request('http://localhost/api/fhir/R4/Condition?patient=' + otherPatientId));
    expect((await other.json()).total).toBe(0);
    const missing = await conditionRead(new Request('http://localhost/api/fhir/R4/Condition/spine-cond-99999999'),
      { params: Promise.resolve({ id: 'spine-cond-99999999' }) });
    expect(missing.status).toBe(404);
  });

  it('serves DiagnosticReport search and read with result links', async () => {
    const res = await reportSearch(new Request('http://localhost/api/fhir/R4/DiagnosticReport?patient=' + patientId));
    expect(res.status).toBe(200);
    const bundle = await res.json();
    expect(bundle.total).toBe(1);
    expect(bundle.entry[0].resource.result).toEqual([{ reference: `Observation/spine-obs-${labObsId}` }]);

    const one = await reportRead(new Request('http://localhost/api/fhir/R4/DiagnosticReport/spine-dr-' + encId),
      { params: Promise.resolve({ id: `spine-dr-${encId}` }) });
    expect(one.status).toBe(200);
    expect((await one.json()).encounter.reference).toBe(`Encounter/${encId}`);

    const bad = await reportSearch(new Request('http://localhost/api/fhir/R4/DiagnosticReport?patient=abc'));
    expect(bad.status).toBe(400);
  });

  it('advertises the new resources honestly in CapabilityStatement', async () => {
    const res = await capability();
    const cap = await res.json();
    const types = cap.rest[0].resource.map((r: { type: string }) => r.type);
    expect(types).toEqual(expect.arrayContaining(['Encounter', 'Condition', 'DiagnosticReport']));
    expect(cap.rest[0].security.service).toBeUndefined();
    expect(cap.rest[0].security.description).toContain('no SMART-on-FHIR OAuth2');
  });

  it('serves direct Patient and spine Observation reads advertised in CapabilityStatement', async () => {
    const patient = await patientRead(new Request(`http://localhost/api/fhir/R4/Patient/${patientId}`),
      { params: Promise.resolve({ id: String(patientId) }) });
    expect(patient.status).toBe(200);
    expect((await patient.json()).resourceType).toBe('Patient');

    const obs = await observationRead(new Request(`http://localhost/api/fhir/R4/Observation/spine-obs-${labObsId}`),
      { params: Promise.resolve({ id: `spine-obs-${labObsId}` }) });
    expect(obs.status).toBe(200);
    expect((await obs.json()).valueQuantity).toEqual({ value: 12.8, unit: 'g/dL' });

    expect((await patientRead(new Request('http://localhost/api/fhir/R4/Patient/99999999'),
      { params: Promise.resolve({ id: '99999999' }) })).status).toBe(404);
    expect((await observationRead(new Request('http://localhost/api/fhir/R4/Observation/bad-id'),
      { params: Promise.resolve({ id: 'bad-id' }) })).status).toBe(400);
  });

  it('serves MedicationRequest direct read and uses offline-relative bundle URLs', async () => {
    const id = `medreq-rx-${prescriptionId}-1`;
    const res = await medicationRequestRead(new Request(`http://localhost/api/fhir/R4/MedicationRequest/${id}`),
      { params: Promise.resolve({ id }) });
    expect(res.status).toBe(200);
    const mr = await res.json();
    expect(mr.resourceType).toBe('MedicationRequest');
    expect(mr.id).toBe(id);
    expect(mr.subject.reference).toBe(`Patient/pt-${patientId}`);
    expect((await medicationRequestRead(new Request('http://localhost/api/fhir/R4/MedicationRequest/bad'),
      { params: Promise.resolve({ id: 'bad' }) })).status).toBe(400);

    const bundle = prescriptionToFhirBundle({
      prescription: {
        id: prescriptionId, patientId, diagnosis: 'Acute bronchitis [ICD-10: J20.9]',
        medications: '[{"name":"Tab. Paracetamol","dosage":"1 tab"}]',
      },
      patient: { id: patientId, regNo: 'FHIR-CR-1', name: 'FHIR Condition Patient', age: 40, gender: 'Female' },
    });
    expect(JSON.stringify(bundle)).not.toContain('https://medscript.org/fhir/R4/');
    expect(bundle.entry.every((e) => e.fullUrl.startsWith('/api/fhir/R4/'))).toBe(true);
  });
});
