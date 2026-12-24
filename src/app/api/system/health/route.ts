import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME, parseSessionToken, getCurrentUserRole, canDo } from '@/lib/auth';
import { getClientIp } from '@/lib/rate-limiter';
import { getSystemHealth } from '@/lib/safety/system-health';

export const dynamic = 'force-dynamic';

export async function GET() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const session = parseSessionToken(token, await getClientIp());
  const role = await getCurrentUserRole();
  if (!session.valid || !role || !canDo(role, 'security:manage')) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  const health = getSystemHealth();
  return NextResponse.json(health, { status: health.status === 'CRITICAL' ? 503 : 200 });
}
