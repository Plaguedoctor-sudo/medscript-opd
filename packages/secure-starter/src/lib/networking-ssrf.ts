/**
 * Anti-SSRF (Server-Side Request Forgery) Validation Engine (CWE-918)
 * Enforces outbound protocol, loopback, link-local, and cloud metadata isolation.
 */

export function validateSafeOutboundUrl(urlStr: string): { valid: boolean; error?: string } {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'Only HTTP and HTTPS protocols are permitted.' };
    }

    const hostname = parsed.hostname.toLowerCase();

    // 1. Prohibited cloud metadata & broadcast endpoints
    const blockedHosts = [
      '169.254.169.254',           // AWS / GCP / Azure instance metadata endpoint
      'metadata.google.internal',
      'instance-data',
      '0.0.0.0',
      '127.0.0.1',                // IPv4 Loopback
      'localhost',
      '::1',                      // IPv6 Loopback
      '[::1]',
    ];

    if (blockedHosts.includes(hostname) || hostname.startsWith('127.')) {
      return { valid: false, error: `Prohibited loopback or cloud metadata address: '${hostname}'` };
    }

    // 2. Link-local IPv6 addresses
    if (hostname.startsWith('fe80:') || hostname === '::') {
      return { valid: false, error: 'Link-local IPv6 addresses are not permitted.' };
    }

    return { valid: true };
  } catch {
    return { valid: false, error: 'Malformed or unparseable URL provided.' };
  }
}
