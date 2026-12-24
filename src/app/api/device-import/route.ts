import { NextResponse } from 'next/server';
import { safeCompare } from '@/lib/auth';
import { getClientIp } from '@/lib/rate-limiter';
import { persistDeviceDocument } from '@/lib/device-import/persist';
import type { ImportFormat } from '@/lib/device-import';

export const dynamic = 'force-dynamic';

const ALLOWED_FORMATS = new Set<ImportFormat>([
  'HL7_ORU', 'ASTM_E1394', 'HL7_AECG_XML', 'ECG_CSV', 'DICOM',
]);
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 60) return true;
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

export async function POST(request: Request) {
  const token = process.env.MEDSCRIPT_DEVICE_IMPORT_TOKEN || '';
  if (token.length < 16) {
    return NextResponse.json({ error: 'DEVICE_IMPORT_NOT_CONFIGURED' }, { status: 503 });
  }
  const provided = request.headers.get('x-medscript-device-token') || '';
  if (!safeCompare(provided, token)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const allowedIps = (process.env.MEDSCRIPT_TRUSTED_DEVICE_IPS || '')
    .split(',')
    .map((s) => s.trim().replace(/^::ffff:/, ''))
    .filter(Boolean);
  if (!allowedIps.length) {
    return NextResponse.json({ error: 'DEVICE_ALLOWLIST_NOT_CONFIGURED' }, { status: 503 });
  }
  const clientIp = (await getClientIp()).replace(/^::ffff:/, '');
  if (!allowedIps.includes(clientIp) || rateLimited(clientIp)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  let body: { format?: string; payload?: string };
  try {
    body = (await request.json()) as { format?: string; payload?: string };
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  if (!body.format || !ALLOWED_FORMATS.has(body.format as ImportFormat) || typeof body.payload !== 'string' || !body.payload) {
    return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
  }
  if (body.payload.length > 40 * 1024 * 1024) {
    return NextResponse.json({ error: 'payload_too_large' }, { status: 413 });
  }

  const result = await persistDeviceDocument(body.format as ImportFormat, body.payload, 'Device Listener', 'SYSTEM');
  return NextResponse.json(result, { status: result.success ? 200 : 422 });
}
