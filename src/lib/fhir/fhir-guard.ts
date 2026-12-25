/**
 * Shared read-only FHIR R4 request guard: rate limiting, session/RBAC checks,
 * OperationOutcome responses and safe search-parameter parsing.
 */
import { NextResponse } from 'next/server';
import { isAuthenticated, getCurrentUserRole } from '@/lib/auth';
import { type Permission, canDo } from '@/lib/role-scope';
import { getClientIp, checkFhirQueryRateLimit, recordFhirQueryAttempt } from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';

export function fhirOutcome(status: number, code: string, diagnostics: string, retryAfter?: number) {
  return NextResponse.json(
    { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code, diagnostics }] },
    { status, headers: retryAfter ? { 'Retry-After': String(retryAfter) } : undefined }
  );
}

export function fhirBundle(entries: Array<{ fullUrl: string; resource: unknown }>) {
  return NextResponse.json(
    { resourceType: 'Bundle', type: 'searchset', total: entries.length, entry: entries },
    { headers: { 'Cache-Control': 'no-store', 'X-FHIR-Version': '4.0.1' } }
  );
}

export async function guardFhirRequest(permissions: Permission[], label: string): Promise<
  { ok: true; role: string; clientIp: string } | { ok: false; response: Response }
> {
  const clientIp = await getClientIp();
  const rate = checkFhirQueryRateLimit(clientIp);
  if (!rate.allowed) {
    await logAuditEvent({
      action: 'SECURITY_ALERT_TRIGGERED',
      actorRole: 'ANONYMOUS',
      details: `FHIR ${label} rate limit exceeded from ${clientIp}`,
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return { ok: false, response: fhirOutcome(429, 'throttled', 'Rate limit exceeded', rate.retryAfterSeconds || 60) };
  }
  recordFhirQueryAttempt(clientIp);

  const authed = await isAuthenticated();
  const role = await getCurrentUserRole();
  if (!authed || !role || !permissions.some((p) => canDo(role, p))) {
    return { ok: false, response: fhirOutcome(401, 'forbidden', `Authentication with ${permissions.join(' or ')} required`) };
  }
  return { ok: true, role, clientIp };
}

export function parseFhirSearchParams(url: URL, defaultCount = 50, maxCount = 200) {
  const patientParam = url.searchParams.get('patient')?.replace(/^Patient\//, '') || null;
  const patientId = patientParam ? Number(patientParam) : null;
  const invalidPatient = patientParam !== null && (!Number.isSafeInteger(patientId) || patientId! <= 0);
  const requestedCount = Number(url.searchParams.get('_count') || String(defaultCount));
  const count = Number.isFinite(requestedCount)
    ? Math.max(1, Math.min(maxCount, Math.floor(requestedCount)))
    : defaultCount;
  return { patientParam, patientId, invalidPatient, count };
}
