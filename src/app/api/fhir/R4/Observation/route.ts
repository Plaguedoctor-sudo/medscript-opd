import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db, sqlite } from '@/db';
import { labReports } from '@/db/schema';
import { mapObservation, type ObservationRow } from '@/lib/clinical/encounter-spine';
import { isAuthenticated, getCurrentUserRole, canDo } from '@/lib/auth';
import { getClientIp, checkFhirQueryRateLimit, recordFhirQueryAttempt } from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';
import { labResultToFhirObservation, parseLabResultsJson, type FhirObservation } from '@/lib/fhir/fhir-observation';
import { spineObservationToFhir, type FhirSpineObservation } from '@/lib/fhir/fhir-spine';

export const dynamic = 'force-dynamic';

function outcome(status: number, code: string, diagnostics: string, retryAfter?: number) {
  return NextResponse.json(
    { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code, diagnostics }] },
    { status, headers: retryAfter ? { 'Retry-After': String(retryAfter) } : undefined }
  );
}

export async function GET(request: Request) {
  const clientIp = await getClientIp();
  const rate = checkFhirQueryRateLimit(clientIp);
  if (!rate.allowed) {
    await logAuditEvent({ action: 'SECURITY_ALERT_TRIGGERED', actorRole: 'ANONYMOUS',
      details: `FHIR Observation rate limit exceeded from ${clientIp}`, status: 'FAILURE', ipAddress: clientIp });
    return outcome(429, 'throttled', 'Rate limit exceeded', rate.retryAfterSeconds || 60);
  }
  recordFhirQueryAttempt(clientIp);

  const authed = await isAuthenticated();
  const role = await getCurrentUserRole();
  if (!authed || !role || (!canDo(role, 'lab:view') && !canDo(role, 'diagnostic:view'))) {
    return outcome(401, 'forbidden', 'Authentication with lab:view or diagnostic:view required');
  }

  const url = new URL(request.url);
  const patientParam = url.searchParams.get('patient')?.replace(/^Patient\//, '');
  const codeFilter = url.searchParams.get('code')?.toLowerCase();
  const requestedCount = Number(url.searchParams.get('_count') || '50');
  const count = Number.isFinite(requestedCount) ? Math.max(1, Math.min(200, Math.floor(requestedCount))) : 50;

  const patientId = patientParam ? Number(patientParam) : null;
  if (patientParam && (!Number.isSafeInteger(patientId) || patientId! <= 0)) {
    return outcome(400, 'invalid', 'Invalid patient parameter');
  }

  const rows = patientId
    ? await db.select().from(labReports).where(eq(labReports.patientId, patientId)).orderBy(desc(labReports.reportedAt)).limit(50)
    : await db.select().from(labReports).orderBy(desc(labReports.reportedAt)).limit(20);

  const resources: Array<FhirObservation | FhirSpineObservation> = [];
  for (const report of rows) {
    const effective = report.reportedAt || report.createdAt || new Date();
    for (const param of parseLabResultsJson(report.results)) {
      if (codeFilter && !param.parameter.toLowerCase().includes(codeFilter)) continue;
      resources.push(labResultToFhirObservation({
        reportId: report.id,
        patientId: report.patientId,
        parameter: param,
        effective,
      }));
      if (resources.length >= count) break;
    }
    if (resources.length >= count) break;
  }

  // Include coded observations recorded through the M7 encounter spine
  const spineRows = (patientId
    ? sqlite.prepare('SELECT * FROM observations WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT ?').all(patientId, count)
    : sqlite.prepare('SELECT * FROM observations ORDER BY recorded_at DESC LIMIT ?').all(count)) as ObservationRow[];
  for (const row of spineRows) {
    const haystack = `${row.code || ''} ${row.code_display || ''} ${row.category || ''}`.toLowerCase();
    if (codeFilter && !haystack.includes(codeFilter)) continue;
    resources.push(spineObservationToFhir(mapObservation(row)));
    if (resources.length >= count) break;
  }

  await logAuditEvent({ action: 'FHIR_QUERY', actorRole: role,
    details: `FHIR R4 Observation search: patient=${patientParam || '*'} code=${codeFilter || '*'} returned=${resources.length}`,
    status: 'SUCCESS', ipAddress: clientIp });

  return NextResponse.json({
    resourceType: 'Bundle',
    type: 'searchset',
    total: resources.length,
    entry: resources.map((resource) => ({ fullUrl: `/api/fhir/R4/Observation/${resource.id}`, resource })),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
