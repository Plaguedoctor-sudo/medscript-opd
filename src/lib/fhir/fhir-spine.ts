/** FHIR R4 mapping from the M7 encounter/observation spine. */
import type { Encounter, Observation } from '@/lib/clinical/encounter-spine';
import { extractIcd10Code } from './fhir-converter';

export interface FhirEncounterResource {
  resourceType: 'Encounter';
  id: string;
  identifier: Array<{ system: string; value: string }>;
  status: 'in-progress' | 'finished' | 'cancelled';
  class: { system: string; code: string; display: string };
  subject: { reference: string };
  period: { start: string };
  reasonCode?: Array<{ text: string }>;
}

export interface FhirSpineObservation {
  resourceType: 'Observation';
  id: string;
  status: 'final';
  category: Array<{ coding: Array<{ system: string; code: string; display: string }> }>;
  code: { coding?: Array<{ system: string; code: string; display: string }>; text: string };
  subject: { reference: string };
  effectiveDateTime: string;
  valueQuantity?: { value: number; unit: string };
  valueString?: string;
}

export interface FhirConditionResource {
  resourceType: 'Condition';
  id: string;
  clinicalStatus: { coding: Array<{ system: string; code: string; display: string }> };
  code: { coding?: Array<{ system: string; code: string; display: string }>; text: string };
  subject: { reference: string };
  encounter?: { reference: string };
  recordedDate: string;
}

export interface FhirDiagnosticReportResource {
  resourceType: 'DiagnosticReport';
  id: string;
  status: 'final';
  category: Array<{ coding?: Array<{ system: string; code: string; display: string }>; text?: string }>;
  code: { text: string };
  subject: { reference: string };
  encounter?: { reference: string };
  effectiveDateTime: string;
  result: Array<{ reference: string }>;
}

const OBS_CATEGORY = {
  coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory', display: 'Laboratory' }],
};

export function encounterToFhir(enc: Encounter): FhirEncounterResource {
  const status = enc.status === 'COMPLETED' ? 'finished'
    : enc.status === 'CANCELLED' ? 'cancelled' : 'in-progress';
  const isIpd = enc.encounterType === 'IPD';
  return {
    resourceType: 'Encounter',
    id: String(enc.id),
    identifier: [{ system: 'urn:medscript:encounter', value: enc.uuid }],
    status,
    class: {
      system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
      code: isIpd ? 'IMP' : 'AMB',
      display: isIpd ? 'inpatient encounter' : 'ambulatory',
    },
    subject: { reference: `Patient/pt-${enc.patientId}` },
    period: { start: new Date(enc.encounterDate).toISOString() },
    ...(enc.chiefComplaint ? { reasonCode: [{ text: enc.chiefComplaint }] } : {}),
  };
}

export function spineObservationToFhir(obs: Observation): FhirSpineObservation {
  const coding = obs.codeSystem && obs.code
    ? [{ system: obs.codeSystem, code: obs.code, display: obs.codeDisplay || obs.category }]
    : undefined;
  const resource: FhirSpineObservation = {
    resourceType: 'Observation',
    id: `spine-obs-${obs.id}`,
    status: 'final',
    category: [OBS_CATEGORY],
    code: { ...(coding ? { coding } : {}), text: obs.codeDisplay || obs.category },
    subject: { reference: `Patient/pt-${obs.patientId}` },
    effectiveDateTime: new Date(obs.recordedAt).toISOString(),
  };
  if (obs.valueNumber !== null) {
    resource.valueQuantity = { value: obs.valueNumber, unit: obs.unit || '' };
  } else if (obs.valueText !== null) {
    resource.valueString = obs.valueText;
  }
  return resource;
}

/**
 * Maps a CLINICAL diagnosis observation wired from a prescription into an R4 Condition.
 * ICD-10 coding is emitted only when the source text contains an explicit ICD-10 code;
 * no diagnosis code is inferred by engineering.
 */
export function spineObservationToFhirCondition(obs: Observation): FhirConditionResource | null {
  if (obs.category !== 'CLINICAL' || !obs.valueText) return null;
  const text = obs.valueText.trim();
  if (!text) return null;
  const icd = extractIcd10Code(text);
  const coding = obs.codeSystem && obs.code
    ? [{ system: obs.codeSystem, code: obs.code, display: obs.codeDisplay || icd.display }]
    : icd.code
      ? [{ system: 'http://hl7.org/fhir/sid/icd-10', code: icd.code, display: icd.display }]
      : undefined;
  const resource: FhirConditionResource = {
    resourceType: 'Condition',
    id: `spine-cond-${obs.id}`,
    clinicalStatus: {
      coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active', display: 'Active' }],
    },
    code: { ...(coding ? { coding } : {}), text: icd.display },
    subject: { reference: `Patient/pt-${obs.patientId}` },
    encounter: { reference: `Encounter/${obs.encounterId}` },
    recordedDate: new Date(obs.recordedAt).toISOString(),
  };
  return resource;
}

/**
 * Groups diagnostic observations of one encounter into an R4 DiagnosticReport.
 * Result references point at spine-backed Observation resources.
 */
export function encounterToFhirDiagnosticReport(
  enc: Encounter,
  observations: Observation[]
): FhirDiagnosticReportResource {
  const diagnostics = observations.filter((o) =>
    o.encounterId === enc.id && o.patientId === enc.patientId &&
    (o.category === 'LAB' || o.category === 'ECG' || o.category === 'IMAGING'));
  const results = diagnostics.map((o) => ({ reference: `Observation/spine-obs-${o.id}` }));
  const isLab = diagnostics.some((o) => o.category === 'LAB');
  const latest = diagnostics.reduce((max, o) => Math.max(max, o.recordedAt), enc.encounterDate);
  return {
    resourceType: 'DiagnosticReport',
    id: `spine-dr-${enc.id}`,
    status: 'final',
    category: isLab
      ? [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v2-0074', code: 'LAB', display: 'Laboratory' }] }]
      : [{ text: diagnostics[0]?.category || 'Diagnostic' }],
    code: { text: enc.chiefComplaint || enc.referenceType || 'Diagnostic report' },
    subject: { reference: `Patient/pt-${enc.patientId}` },
    encounter: { reference: `Encounter/${enc.id}` },
    effectiveDateTime: new Date(latest).toISOString(),
    result: results,
  };
}
