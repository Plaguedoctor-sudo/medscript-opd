import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import crypto from 'crypto';

// Lightweight in-proxy payload inspection heuristics (Edge/Proxy compliant)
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

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Skip static assets, Next internal files, and favicon
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.includes('.') && !pathname.endsWith('.php') && !pathname.endsWith('.asp')
  ) {
    return NextResponse.next();
  }

  // 2. Honey-trap & Canary Probes Detection
  const decodedPath = decodeURIComponent(pathname).toLowerCase();
  const decodedSearch = decodeURIComponent(search).toLowerCase();

  const isCanaryProbe =
    decodedPath.includes('/api/admin/dump') ||
    decodedPath.includes('/wp-admin') ||
    decodedPath.includes('/.env') ||
    decodedSearch.includes('admin_debug_override=true') ||
    decodedSearch.includes('__honey_token__');

  if (isCanaryProbe) {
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

  // 4. SEC-06: Verified IP Header Spoofing Protection (CWE-290)
  // An inbound x-medscript-verified-ip header is untrusted unless signed by server.js via x-medscript-gateway-sig.
  const inboundVerifiedIp = request.headers.get('x-medscript-verified-ip');
  const inboundGatewaySig = request.headers.get('x-medscript-gateway-sig');
  const gatewaySecret = process.env.INTERNAL_GATEWAY_SECRET;

  const requestHeaders = new Headers(request.headers);

  if (inboundVerifiedIp) {
    const isValid = Boolean(
      gatewaySecret &&
      inboundGatewaySig &&
      verifyGatewaySig(inboundVerifiedIp, inboundGatewaySig, gatewaySecret)
    );
    if (!isValid) {
      requestHeaders.delete('x-medscript-verified-ip');
      requestHeaders.delete('x-medscript-gateway-sig');
      requestHeaders.delete('x-real-ip');
    }
  }

  // 5. Inject High-Assurance Healthcare Defensive Headers & Dynamic Nonce (ABDM / DISHA / HIPAA)
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  requestHeaders.set('x-nonce', nonce);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set('X-Defense-Level', 'HEALTHCARE-ZERO-TRUST-VERIFIED');
  response.headers.set('x-nonce', nonce);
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
