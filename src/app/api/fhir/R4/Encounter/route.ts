import { NextResponse } from 'next/server';
import { sqlite } from '@/db';
import { isAuthenticated, getCurrentUserRole, canDo } from '@/lib/auth';
import { getClientIp, checkFhirQueryRateLimit, recordFhirQueryAttempt } from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';
import { mapEncounter, type EncounterRow } from '@/lib/clinical/encounter-spine';
import { encounterToFhir, type FhirEncounterResource } from '@/lib/fhir/fhir-spine';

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
    return outcome(429, 'throttled', 'Rate limit exceeded', rate.retryAfterSeconds || 60);
  }
  recordFhirQueryAttempt(clientIp);
  const role = await getCurrentUserRole();
  if (!(await isAuthenticated()) || !role || !canDo(role, 'patient:view')) {
    return outcome(401, 'forbidden', 'Authentication with patient:view required');
  }

  const url = new URL(request.url);
  const patientParam = url.searchParams.get('patient')?.replace(/^Patient\//, '');
  const requestedCount = Number(url.searchParams.get('_count') || '20');
  const count = Number.isFinite(requestedCount) ? Math.max(1, Math.min(100, Math.floor(requestedCount))) : 20;
  const patientId = patientParam ? Number(patientParam) : null;
  if (patientParam && (!Number.isSafeInteger(patientId) || patientId! <= 0)) {
    return outcome(400, 'invalid', 'Invalid patient parameter');
  }

  const rows = patientId
    ? (sqlite.prepare('SELECT * FROM encounters WHERE patient_id = ? ORDER BY encounter_date DESC LIMIT ?')
      .all(patientId, count) as EncounterRow[])
    : (sqlite.prepare('SELECT * FROM encounters ORDER BY encounter_date DESC LIMIT ?')
      .all(count) as EncounterRow[]);

  const resources: FhirEncounterResource[] = rows.map((r) => encounterToFhir(mapEncounter(r)));

  await logAuditEvent({ action: 'FHIR_QUERY', actorRole: role,
    details: `FHIR R4 Encounter search: patient=${patientParam || '*'} returned=${resources.length}`,
    status: 'SUCCESS', ipAddress: clientIp });
  return NextResponse.json({
    resourceType: 'Bundle',
    type: 'searchset',
    total: resources.length,
    entry: resources.map((resource) => ({ fullUrl: `/api/fhir/R4/Encounter/${resource.id}`, resource })),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
