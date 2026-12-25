/** FHIR R4 Observation mapping for laboratory results. */
import type { LabResultParameter } from '@/types';

export interface FhirObservation {
  resourceType: 'Observation';
  id: string;
  status: 'final';
  category: Array<{ coding: Array<{ system: string; code: string; display: string }> }>;
  code: {
    text: string;
    coding?: Array<{ system: string; code: string; display: string }>;
  };
  subject: { reference: string };
  effectiveDateTime: string;
  issued: string;
  valueQuantity?: { value: number; unit: string };
  valueString?: string;
  referenceRange?: Array<{ text: string }>;
  interpretation?: Array<{ text: string }>;
  note?: Array<{ text: string }>;
}

const LAB_CATEGORY = { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory', display: 'Laboratory' }] };

export function labResultToFhirObservation(params: {
  reportId: number;
  patientId: number;
  parameter: LabResultParameter;
  effective: Date;
  coding?: { system: string; code: string; display: string };
}): FhirObservation {
  const { reportId, patientId, parameter, effective, coding } = params;
  const obs: FhirObservation = {
    resourceType: 'Observation',
    id: `lab-${reportId}-${parameter.id || Buffer.from(parameter.parameter).toString('hex').slice(0, 12)}`,
    status: 'final',
    category: [LAB_CATEGORY],
    code: { text: parameter.parameter, ...(coding ? { coding: [coding] } : {}) },
    subject: { reference: `Patient/pt-${patientId}` },
    effectiveDateTime: effective.toISOString(),
    issued: effective.toISOString(),
  };
  const numeric = Number(parameter.value);
  if (parameter.value !== '' && Number.isFinite(numeric)) {
    obs.valueQuantity = { value: numeric, unit: parameter.unit || '' };
  } else {
    obs.valueString = parameter.value;
  }
  if (parameter.referenceRange) obs.referenceRange = [{ text: parameter.referenceRange }];
  if (parameter.flag) obs.interpretation = [{ text: parameter.flag }];
  if (parameter.notes) obs.note = [{ text: parameter.notes }];
  return obs;
}

export function parseLabResultsJson(raw: string | null | undefined): LabResultParameter[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? (parsed as LabResultParameter[]) : [];
  } catch {
    return [];
  }
}
