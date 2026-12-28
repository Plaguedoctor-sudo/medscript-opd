import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import crypto from 'crypto';
import { budgetForPath, isBodyTooLarge, isRateExceeded } from '@/lib/request-budgets';

// Lightweight in-proxy payload inspection heuristics (Edge/Proxy compliant)
const routeHits = new Map<string, number[]>();
const PATH_TRAVERSAL_REGEX = /(\.\.[\/\\]|\/etc\/(passwd|shadow)|boot\.ini|win\.ini|%2e%2e[\/\\]|\/proc\/self)/i;
const RCE_REGEX = /(\||;|`|\$\()\s*(cat|ls|whoami|id|curl|wget|nc|sh|bash|rm\s+-rf)/i;

function verifyGatewaySig(ip: string, sig: string, secret: string): boolean {
  try {
    const expected = crypto.createHmac('sha256', secret).update(`gateway:${ip}`).digest('hex');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

function safeDecodeUri(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

const MAX_INSPECTED_BODY_BYTES = 32 * 1024 * 1024;

/** Reads a cloned request body with a hard byte cap (covers chunked bodies without Content-Length). */
async function readBoundedBody(request: NextRequest, maxBytes: number): Promise<string | null> {
  const body = request.clone().body;
  if (!body) return '';
  const reader = body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks).toString('utf8');
  } finally {
    reader.releaseLock();
  }
}

function resolveVerifiedGatewayIp(request: NextRequest): string | null {
  const inboundVerifiedIp = request.headers.get('x-medscript-verified-ip');
  const inboundGatewaySig = request.headers.get('x-medscript-gateway-sig');
  const gatewaySecret = process.env.INTERNAL_GATEWAY_SECRET;
  if (
    inboundVerifiedIp &&
    gatewaySecret &&
    inboundGatewaySig &&
    verifyGatewaySig(inboundVerifiedIp, inboundGatewaySig, gatewaySecret)
  ) {
    return inboundVerifiedIp;
  }
  return null;
}

function isSafeStaticAsset(decodedPath: string, search: string): boolean {
  if (search || decodedPath.startsWith('/api/') || decodedPath.includes('/.')) {
    return false;
  }
  if (PATH_TRAVERSAL_REGEX.test(decodedPath)) {
    return false;
  }
  if (
    decodedPath === '/manifest.json' ||
    decodedPath === '/sw.js' ||
    decodedPath === '/robots.txt' ||
    decodedPath === '/sitemap.xml'
  ) {
    return true;
  }
  return /\.(png|jpe?g|gif|webp|svg|ico|woff2?|ttf|eot|css|map)$/i.test(decodedPath);
}

async function reportHoneypotHit(
  request: NextRequest,
  reason: string,
  verifiedIp?: string | null
): Promise<void> {
  try {
    const ip = verifiedIp ?? resolveVerifiedGatewayIp(request) ?? '0.0.0.0';
    await fetch(`${request.nextUrl.origin}/api/security/honeypot`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-medscript-internal': process.env.INTERNAL_GATEWAY_SECRET || '',
      },
      body: JSON.stringify({ ip, reason }),
    });
  } catch {
    // Quarantine is best-effort at the edge; the request is still blocked.
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Fast-pass Next internal bundles and favicon
  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon.ico')) {
    return NextResponse.next();
  }

  // Verify signed gateway IP once up front so spoofed proxy headers never affect telemetry or rate budgets
  const verifiedIp = resolveVerifiedGatewayIp(request);
  const decodedPath = safeDecodeUri(pathname).toLowerCase();
  const decodedSearch = safeDecodeUri(search).toLowerCase();

  if (isSafeStaticAsset(decodedPath, search)) {
    return NextResponse.next();
  }

  // 2. Honey-trap & Canary Probes Detection
  const isCanaryProbe =
    decodedPath.includes('/api/admin/dump') ||
    decodedPath.includes('/wp-admin') ||
    decodedPath.includes('/wp-login') ||
    decodedPath.includes('/.env') ||
    decodedPath.includes('/.git') ||
    decodedPath.includes('/.aws') ||
    decodedPath.includes('/.htaccess') ||
    decodedPath.includes('/.htpasswd') ||
    decodedPath.includes('/phpmyadmin') ||
    decodedPath.includes('/phpinfo') ||
    decodedPath.includes('/actuator') ||
    decodedPath.endsWith('.php') ||
    decodedPath.endsWith('.asp') ||
    decodedPath.endsWith('.aspx') ||
    decodedSearch.includes('admin_debug_override=true') ||
    decodedSearch.includes('__honey_token__');

  if (isCanaryProbe) {
    await reportHoneypotHit(request, `Honeypot path probe: ${decodedPath}${decodedSearch}`, verifiedIp);
    return new NextResponse(
      JSON.stringify({
        error: 'ACCESS_DENIED_MILITARY_SENTINEL',
        message: 'Security Sentinel triggered: Perimeter canary tripwire activated.',
        status: 403,
      }),
      {
        status: 403,
        headers: {
          'Content-Type': 'application/json',
          'X-Defense-Alert': 'CANARY_TRIPWIRE_TRIGGERED',
        },
      }
    );
  }

  // 3. Inspect Search Query Parameters for Path Traversal & Command Injection Signatures
  // Note: SQLi and XSS protection is authoritatively enforced via Drizzle ORM parameterized queries
  // and React JSX escaping to eliminate ReDoS overhead and prevent false positives on clinical notes.
  const fullTarget = `${decodedPath}?${decodedSearch}`;
  const isMalicious =
    PATH_TRAVERSAL_REGEX.test(fullTarget) ||
    RCE_REGEX.test(fullTarget);

  if (isMalicious) {
    await reportHoneypotHit(request, `Malicious payload intercepted: ${fullTarget.slice(0, 200)}`, verifiedIp);
    return new NextResponse(
      JSON.stringify({
        error: 'INTRUSION_DETECTED_BLOCKED',
        message: 'Request blocked by MedScript Threat Sentinel: Malicious payload signature detected.',
        status: 403,
      }),
      {
        status: 403,
        headers: {
          'Content-Type': 'application/json',
          'X-Defense-Alert': 'INTRUSION_PAYLOAD_INTERCEPTED',
        },
      }
    );
  }

  // 3a. Per-route size and request-rate budgets for high-risk export/FHIR/ingest endpoints
  const budget = budgetForPath(decodedPath);
  let inspectedBody: string | null = null;
  if (budget) {
    const clientIp = verifiedIp || 'unverified';
    const contentLength = Number(request.headers.get('content-length') || '0');
    if (isBodyTooLarge(contentLength, budget)) {
      return new NextResponse(JSON.stringify({ error: 'PAYLOAD_TOO_LARGE' }), { status: 413 });
    }
    if (isRateExceeded(`${clientIp}:${decodedPath}`, Date.now(), budget, routeHits)) {
      return new NextResponse(JSON.stringify({ error: 'RATE_LIMIT_EXCEEDED' }), { status: 429 });
    }
    // Chunked requests omit Content-Length: enforce the same cap on actual bytes.
    if (!Number.isFinite(contentLength) || contentLength <= 0) {
      inspectedBody = await readBoundedBody(request, budget.maxBodyBytes);
      if (inspectedBody === null) {
        return new NextResponse(JSON.stringify({ error: 'PAYLOAD_TOO_LARGE' }), { status: 413 });
      }
    }
  }

  // 3b. Request-body inspection for API mutations (SQLi / XSS / prototype pollution)
  if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
    try {
      const body = inspectedBody ?? await readBoundedBody(request, MAX_INSPECTED_BODY_BYTES);
      if (body === null) {
        return new NextResponse(JSON.stringify({ error: 'PAYLOAD_TOO_LARGE' }), { status: 413 });
      }
      if (
        /<\s*script[\s>]/i.test(body) ||
        /\bunion\s+(all\s+)?select\b/i.test(body) ||
        /\bdrop\s+table\b/i.test(body) ||
        /__proto__\s*:/.test(body) ||
        /\$\{jndi:/i.test(body)
      ) {
        return new NextResponse(
          JSON.stringify({
            error: 'INTRUSION_DETECTED_BLOCKED',
            message: 'Malicious request body intercepted and rejected.',
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
    } catch {
      // Unreadable bodies are forwarded to the application for normal validation.
    }
  }

  // 4. SEC-06: Verified IP & mTLS Header Spoofing Protection (CWE-290)
  // An inbound x-medscript-verified-ip header is untrusted unless signed by server.js via x-medscript-gateway-sig.
  const requestHeaders = new Headers(request.headers);

  // Never trust client-supplied TLS/mTLS assertion headers
  requestHeaders.delete('x-tls-established');

  if (!verifiedIp) {
    requestHeaders.delete('x-medscript-verified-ip');
    requestHeaders.delete('x-medscript-gateway-sig');
    requestHeaders.delete('x-real-ip');
    requestHeaders.delete('x-forwarded-for');
    requestHeaders.delete('x-medscript-tls-verified');
    requestHeaders.delete('x-medscript-client-cert-fp');
    requestHeaders.delete('x-medscript-tls-sig');
  } else {
    const gatewaySecret = process.env.INTERNAL_GATEWAY_SECRET;
    const tlsVerified = requestHeaders.get('x-medscript-tls-verified');
    const tlsFp = requestHeaders.get('x-medscript-client-cert-fp') || '';
    const tlsSig = requestHeaders.get('x-medscript-tls-sig') || '';
    const expectedTlsSig =
      gatewaySecret && tlsVerified === 'true' && tlsFp
        ? crypto.createHmac('sha256', gatewaySecret).update(`mtls:${verifiedIp}:${tlsFp}`).digest('hex')
        : '';
    const sigValid =
      Boolean(expectedTlsSig) &&
      tlsSig.length === expectedTlsSig.length &&
      crypto.timingSafeEqual(Buffer.from(tlsSig), Buffer.from(expectedTlsSig));
    if (!sigValid) {
      requestHeaders.delete('x-medscript-tls-verified');
      requestHeaders.delete('x-medscript-client-cert-fp');
      requestHeaders.delete('x-medscript-tls-sig');
    }
  }

  // 5. Inject High-Assurance Healthcare Defensive Headers & Dynamic Nonce (ABDM / DISHA / HIPAA)
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  requestHeaders.set('x-nonce', nonce);

  const isDev = process.env.NODE_ENV === 'development';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
  ].join('; ');
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set('x-nonce', nonce);
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), vr=()'
  );
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
