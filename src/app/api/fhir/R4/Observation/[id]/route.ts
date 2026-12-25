import { eq } from 'drizzle-orm';
import { db, sqlite } from '@/db';
import { labReports } from '@/db/schema';
import { mapObservation, type ObservationRow } from '@/lib/clinical/encounter-spine';
import { spineObservationToFhir } from '@/lib/fhir/fhir-spine';
import { labResultToFhirObservation, parseLabResultsJson, type FhirObservation } from '@/lib/fhir/fhir-observation';
import { fhirOutcome, guardFhirRequest } from '@/lib/fhir/fhir-guard';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await guardFhirRequest(['lab:view', 'diagnostic:view'], 'Observation read');
  if (!guard.ok) return guard.response;
  const { role } = guard;
  const { id } = await ctx.params;

  let resource: FhirObservation | ReturnType<typeof spineObservationToFhir> | null = null;

  if (id.startsWith('spine-obs-')) {
    const obsId = Number(id.slice('spine-obs-'.length));
    if (!Number.isSafeInteger(obsId) || obsId <= 0) return fhirOutcome(400, 'invalid', 'Invalid Observation id');
    const row = sqlite.prepare('SELECT * FROM observations WHERE id = ?').get(obsId) as ObservationRow | undefined;
    if (row) resource = spineObservationToFhir(mapObservation(row));
  } else if (id.startsWith('lab-')) {
    const match = id.match(/^lab-(\d+)-(.+)$/);
    if (!match) return fhirOutcome(400, 'invalid', 'Invalid Observation id');
    const reportId = Number(match[1]);
    const paramKey = match[2];
    const report = await db.query.labReports.findFirst({ where: eq(labReports.id, reportId) });
    if (report) {
      const param = parseLabResultsJson(report.results).find((p) =>
        String(p.id ?? '') === paramKey ||
        Buffer.from(p.parameter).toString('hex').slice(0, 12) === paramKey);
      if (param) {
        resource = labResultToFhirObservation({
          reportId: report.id,
          patientId: report.patientId,
          parameter: param,
          effective: report.reportedAt || report.createdAt || new Date(),
        });
      }
    }
  } else {
    return fhirOutcome(400, 'invalid', 'Invalid Observation id');
  }

  if (!resource) return fhirOutcome(404, 'not-found', 'Observation not found');
  await logAuditEvent({
    action: 'FHIR_QUERY',
    actorRole: role,
    details: `FHIR R4 Observation read: ${id}`,
    status: 'SUCCESS',
  });
  return Response.json(resource, { headers: { 'Cache-Control': 'no-store', 'X-FHIR-Version': '4.0.1' } });
}
