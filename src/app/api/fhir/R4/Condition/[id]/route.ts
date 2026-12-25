import { sqlite } from '@/db';
import { mapObservation, type ObservationRow } from '@/lib/clinical/encounter-spine';
import { spineObservationToFhirCondition } from '@/lib/fhir/fhir-spine';
import { fhirOutcome, guardFhirRequest } from '@/lib/fhir/fhir-guard';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await guardFhirRequest(['patient:view', 'prescription:view'], 'Condition read');
  if (!guard.ok) return guard.response;
  const { role } = guard;
  const { id } = await ctx.params;
  const numeric = Number(id.replace(/^spine-cond-/, ''));
  if (!Number.isSafeInteger(numeric) || numeric <= 0) {
    return fhirOutcome(400, 'invalid', 'Invalid Condition id');
  }
  const row = sqlite.prepare(
    `SELECT * FROM observations WHERE id = ? AND category = 'CLINICAL' AND code_display = 'Diagnosis'`
  ).get(numeric) as ObservationRow | undefined;
  const resource = row ? spineObservationToFhirCondition(mapObservation(row)) : null;
  if (!resource) return fhirOutcome(404, 'not-found', 'Condition not found');

  await logAuditEvent({
    action: 'FHIR_QUERY',
    actorRole: role,
    details: `FHIR R4 Condition read: ${id}`,
    status: 'SUCCESS',
  });
  return Response.json(resource, { headers: { 'Cache-Control': 'no-store', 'X-FHIR-Version': '4.0.1' } });
}
