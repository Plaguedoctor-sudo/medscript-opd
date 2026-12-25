import { sqlite } from '@/db';
import { mapObservation, type ObservationRow } from '@/lib/clinical/encounter-spine';
import { spineObservationToFhirCondition, type FhirConditionResource } from '@/lib/fhir/fhir-spine';
import { fhirBundle, fhirOutcome, guardFhirRequest, parseFhirSearchParams } from '@/lib/fhir/fhir-guard';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const guard = await guardFhirRequest(['patient:view', 'prescription:view'], 'Condition');
  if (!guard.ok) return guard.response;
  const { role, clientIp } = guard;

  const url = new URL(request.url);
  const { patientParam, patientId, invalidPatient, count } = parseFhirSearchParams(url, 50, 100);
  const codeFilter = url.searchParams.get('code')?.toLowerCase() || null;
  if (invalidPatient) return fhirOutcome(400, 'invalid', 'Invalid patient parameter');

  const sql = `SELECT * FROM observations WHERE category = 'CLINICAL' AND code_display = 'Diagnosis'`;
  const rows = (patientId
    ? sqlite.prepare(`${sql} AND patient_id = ? ORDER BY recorded_at DESC LIMIT ?`).all(patientId, count * 2)
    : sqlite.prepare(`${sql} ORDER BY recorded_at DESC LIMIT ?`).all(count * 2)) as ObservationRow[];

  const resources: FhirConditionResource[] = [];
  for (const row of rows) {
    const condition = spineObservationToFhirCondition(mapObservation(row));
    if (!condition) continue;
    if (codeFilter) {
      const haystack = `${condition.code.text} ${condition.code.coding?.map((c) => c.code).join(' ') || ''}`.toLowerCase();
      if (!haystack.includes(codeFilter)) continue;
    }
    resources.push(condition);
    if (resources.length >= count) break;
  }

  await logAuditEvent({
    action: 'FHIR_QUERY',
    actorRole: role,
    details: `FHIR R4 Condition search: patient=${patientParam || '*'} code=${codeFilter || '*'} returned=${resources.length}`,
    status: 'SUCCESS',
    ipAddress: clientIp,
  });
  return fhirBundle(resources.map((resource) => ({
    fullUrl: `/api/fhir/R4/Condition/${resource.id}`,
    resource,
  })));
}
