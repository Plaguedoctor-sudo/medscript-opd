import { sqlite } from '@/db';
import { mapEncounter, mapObservation, type EncounterRow, type ObservationRow } from '@/lib/clinical/encounter-spine';
import { encounterToFhirDiagnosticReport, type FhirDiagnosticReportResource } from '@/lib/fhir/fhir-spine';
import { fhirBundle, fhirOutcome, guardFhirRequest, parseFhirSearchParams } from '@/lib/fhir/fhir-guard';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const guard = await guardFhirRequest(['lab:view', 'diagnostic:view'], 'DiagnosticReport');
  if (!guard.ok) return guard.response;
  const { role, clientIp } = guard;

  const url = new URL(request.url);
  const { patientParam, patientId, invalidPatient, count } = parseFhirSearchParams(url, 50, 100);
  const encounterParam = url.searchParams.get('encounter')?.replace(/^Encounter\//, '') || null;
  const encounterId = encounterParam ? Number(encounterParam) : null;
  if (invalidPatient || (encounterParam && (!Number.isSafeInteger(encounterId) || encounterId! <= 0))) {
    return fhirOutcome(400, 'invalid', 'Invalid patient or encounter parameter');
  }

  const obsSql = `SELECT * FROM observations WHERE category IN ('LAB', 'ECG', 'IMAGING')`;
  const obsRows = (patientId
    ? sqlite.prepare(`${obsSql} AND patient_id = ? ORDER BY recorded_at DESC LIMIT 1000`).all(patientId)
    : sqlite.prepare(`${obsSql} ORDER BY recorded_at DESC LIMIT 1000`).all()) as ObservationRow[];
  const byEncounter = new Map<number, ReturnType<typeof mapObservation>[]>();
  for (const row of obsRows) {
    const obs = mapObservation(row);
    if (encounterId && obs.encounterId !== encounterId) continue;
    const list = byEncounter.get(obs.encounterId) || [];
    list.push(obs);
    byEncounter.set(obs.encounterId, list);
  }
  if (byEncounter.size === 0) {
    await logAuditEvent({ action: 'FHIR_QUERY', actorRole: role,
      details: `FHIR R4 DiagnosticReport search: patient=${patientParam || '*'} returned=0`,
      status: 'SUCCESS', ipAddress: clientIp });
    return fhirBundle([]);
  }

  const placeholders = Array.from(byEncounter.keys()).map(() => '?').join(',');
  const encRows = sqlite.prepare(`SELECT * FROM encounters WHERE id IN (${placeholders})`)
    .all(...byEncounter.keys()) as EncounterRow[];

  const resources: FhirDiagnosticReportResource[] = [];
  for (const encRow of encRows) {
    const enc = mapEncounter(encRow);
    if (patientId && enc.patientId !== patientId) continue;
    const observations = byEncounter.get(enc.id) || [];
    if (observations.length === 0) continue;
    resources.push(encounterToFhirDiagnosticReport(enc, observations));
    if (resources.length >= count) break;
  }

  await logAuditEvent({
    action: 'FHIR_QUERY',
    actorRole: role,
    details: `FHIR R4 DiagnosticReport search: patient=${patientParam || '*'} encounter=${encounterParam || '*'} returned=${resources.length}`,
    status: 'SUCCESS',
    ipAddress: clientIp,
  });
  return fhirBundle(resources.map((resource) => ({
    fullUrl: `/api/fhir/R4/DiagnosticReport/${resource.id}`,
    resource,
  })));
}
