import { NextResponse } from 'next/server';
import { isAuthenticated, getCurrentUserRole } from '@/lib/auth';
import { getClientIp, checkFhirQueryRateLimit, recordFhirQueryAttempt } from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';
import { getCodeSystemResource } from '@/lib/terminology/concepts';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const clientIp = await getClientIp();
  const rate = checkFhirQueryRateLimit(clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'throttled', diagnostics: 'Rate limit exceeded' }] },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds || 60) } }
    );
  }
  recordFhirQueryAttempt(clientIp);
  if (!(await isAuthenticated()) || !(await getCurrentUserRole())) {
    return NextResponse.json(
      { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'forbidden', diagnostics: 'Authentication required' }] },
      { status: 401 }
    );
  }

  const url = new URL(request.url);
  const system = url.searchParams.get('url') || '';
  if (!system) {
    return NextResponse.json({
      resourceType: 'Bundle',
      type: 'searchset',
      total: 0,
      entry: [],
    });
  }
  const resource = getCodeSystemResource(system);
  if (!resource) {
    return NextResponse.json(
      { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'not-found', diagnostics: `CodeSystem '${system}' not found` }] },
      { status: 404 }
    );
  }
  await logAuditEvent({ action: 'FHIR_QUERY', actorRole: 'SYSTEM',
    details: `FHIR R4 CodeSystem query: ${system}`, status: 'SUCCESS', ipAddress: clientIp });
  return NextResponse.json(resource, { headers: { 'Cache-Control': 'no-store' } });
}
