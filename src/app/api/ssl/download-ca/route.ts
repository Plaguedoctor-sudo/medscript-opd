import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getClientIp, checkApkDownloadRateLimit, recordApkDownloadAttempt } from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(request?: Request) {
  const clientIp = await getClientIp();

  // Look for MedScript Root CA in certificates/ or public/
  const certPath = path.join(process.cwd(), 'certificates', 'MedScript-Clinic-Root-CA.crt');
  const fallbackPath = path.join(process.cwd(), 'public', 'MedScript-Clinic-Root-CA.crt');

  let activePath = '';
  if (fs.existsSync(certPath)) {
    activePath = certPath;
  } else if (fs.existsSync(fallbackPath)) {
    activePath = fallbackPath;
  }

  const reqUrl = request ? new URL(request.url) : null;
  if (reqUrl?.searchParams.get('format') === 'info') {
    if (!activePath) {
      return NextResponse.json({ available: false, sha256: null }, { status: 404 });
    }
    const sha256Digest = crypto.createHash('sha256').update(fs.readFileSync(activePath)).digest('hex');
    return NextResponse.json(
      { available: true, sha256: sha256Digest },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  }

  // Rate Limiting Safeguard (route-scoped per client IP)
  const rateKey = `ssl-ca:${clientIp}`;
  const rateLimit = checkApkDownloadRateLimit(rateKey);
  if (!rateLimit.allowed) {
    return new NextResponse(
      JSON.stringify({
        error: 'TOO_MANY_REQUESTS',
        message: `Download frequency exceeded. Please retry after ${rateLimit.retryAfterSeconds} seconds.`,
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }
  recordApkDownloadAttempt(rateKey);

  if (!activePath) {
    return new NextResponse('MedScript Root CA certificate not found on server.', { status: 404 });
  }

  const fileBuffer = fs.readFileSync(activePath);
  const sha256Digest = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  await logAuditEvent({
    action: 'SSL_CERTIFICATE_DOWNLOADED',
    actorRole: 'SYSTEM',
    details: `Clinic Root CA certificate downloaded for browser trust (SHA-256: ${sha256Digest.slice(0, 16)}...)`,
    status: 'SUCCESS',
    ipAddress: clientIp,
  });

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-x509-ca-cert',
      'Content-Disposition': 'attachment; filename="MedScript-Clinic-Root-CA.crt"',
      'Content-Length': String(fileBuffer.length),
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      'X-Certificate-SHA256': sha256Digest,
    },
  });
}
