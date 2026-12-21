import { NextResponse } from 'next/server';
import { safeCompare } from '@/lib/auth';
import { quarantineIp } from '@/lib/military-sentinel';
import { createSecurityAlert } from '@/lib/security-engine';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const secret = process.env.INTERNAL_GATEWAY_SECRET || '';
  const provided = request.headers.get('x-medscript-internal') || '';
  if (!secret || !safeCompare(provided, secret)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as { ip?: string; reason?: string } | null;
  const ip = body?.ip?.trim();
  if (!ip || !/^[0-9a-fA-F.:]{3,45}$/.test(ip)) {
    return NextResponse.json({ error: 'invalid_ip' }, { status: 400 });
  }

  const reason = (body?.reason || 'Honeypot tripwire').slice(0, 300);
  await quarantineIp(ip, reason);
  await createSecurityAlert({
    severity: 'CRITICAL',
    category: 'ACCESS_VIOLATION',
    title: 'Honeypot Tripwire Triggered',
    description: `${reason} (source ${ip})`,
    ipAddress: ip,
  });
  return NextResponse.json({ quarantined: true });
}
