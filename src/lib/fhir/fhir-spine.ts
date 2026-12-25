/** FHIR R4 mapping from the M7 encounter/observation spine. */
import type { Encounter, Observation } from '@/lib/clinical/encounter-spine';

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
    subject: { reference: `Patient/${enc.patientId}` },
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
    subject: { reference: `Patient/${obs.patientId}` },
    effectiveDateTime: new Date(obs.recordedAt).toISOString(),
  };
  if (obs.valueNumber !== null) {
    resource.valueQuantity = { value: obs.valueNumber, unit: obs.unit || '' };
  } else if (obs.valueText !== null) {
    resource.valueString = obs.valueText;
  }
  return resource;
}
