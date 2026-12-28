import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, parseSessionToken } from '@/lib/auth';
import { getClientIp } from '@/lib/rate-limiter';
import { canDo } from '@/lib/role-scope';
import { getAuditIntegrityKey } from '@/lib/key-domains';
import { readWormEntries } from '@/lib/audit-worm';
import { sanitizeAuditDetails } from '@/lib/phi-sanitizer';
import { auditMerkleRoot } from '@/lib/merkle-audit';
import { signAuditExport } from '@/lib/audit-export';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const session = parseSessionToken(token, await getClientIp());
  if (!session.valid || !canDo(session.role, 'security:manage')) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const entries = readWormEntries().map((entry) => ({ ...entry, details: sanitizeAuditDetails(entry.details) })) as Record<string, unknown>[];
  const signed = signAuditExport(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      entryCount: entries.length,
      merkleRoot: auditMerkleRoot(),
      entries,
    },
    getAuditIntegrityKey()
  );

  await logAuditEvent({
    action: 'SECURITY_SETTINGS_UPDATED',
    actorRole: session.role,
    details: `Signed audit export with ${entries.length} WORM entries (root ${signed.merkleRoot}).`,
    status: 'SUCCESS',
  });

  return new Response(JSON.stringify(signed), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}
