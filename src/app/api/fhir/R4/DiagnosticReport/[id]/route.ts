import { sqlite } from '@/db';
import { mapEncounter, mapObservation, type EncounterRow, type ObservationRow } from '@/lib/clinical/encounter-spine';
import { encounterToFhirDiagnosticReport } from '@/lib/fhir/fhir-spine';
import { fhirOutcome, guardFhirRequest } from '@/lib/fhir/fhir-guard';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await guardFhirRequest(['lab:view', 'diagnostic:view'], 'DiagnosticReport read');
  if (!guard.ok) return guard.response;
  const { role } = guard;
  const { id } = await ctx.params;
  const numeric = Number(id.replace(/^spine-dr-/, ''));
  if (!Number.isSafeInteger(numeric) || numeric <= 0) {
    return fhirOutcome(400, 'invalid', 'Invalid DiagnosticReport id');
  }
  const encRow = sqlite.prepare('SELECT * FROM encounters WHERE id = ?').get(numeric) as EncounterRow | undefined;
  if (!encRow) return fhirOutcome(404, 'not-found', 'DiagnosticReport not found');
  const obsRows = sqlite.prepare(
    `SELECT * FROM observations WHERE encounter_id = ? AND patient_id = ? AND category IN ('LAB', 'ECG', 'IMAGING')`
  ).all(numeric, encRow.patient_id) as ObservationRow[];
  if (obsRows.length === 0) return fhirOutcome(404, 'not-found', 'DiagnosticReport not found');

  const resource = encounterToFhirDiagnosticReport(mapEncounter(encRow), obsRows.map(mapObservation));
  await logAuditEvent({
    action: 'FHIR_QUERY',
    actorRole: role,
    details: `FHIR R4 DiagnosticReport read: ${id}`,
    status: 'SUCCESS',
  });
  return Response.json(resource, { headers: { 'Cache-Control': 'no-store', 'X-FHIR-Version': '4.0.1' } });
}
