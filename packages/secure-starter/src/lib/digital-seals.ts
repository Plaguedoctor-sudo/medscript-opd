import crypto from 'crypto';

/**
 * Computes a canonical, deterministic HMAC-SHA256 digital seal for arbitrary data payloads
 */
export function computeDocumentSeal(payload: Record<string, unknown>, signingSecret: string): string {
  // Sort keys alphabetically to guarantee deterministic canonical ordering
  const canonicalString = Object.keys(payload)
    .sort()
    .map((k) => `${k}=${String(payload[k])}`)
    .join('|');

  return crypto.createHmac('sha256', signingSecret).update(canonicalString).digest('hex').toUpperCase();
}

/**
 * Validates a digital seal using constant-time comparison with length checking (defeats CWE-208 / CWE-754)
 */
export function verifyDocumentSeal(
  payload: Record<string, unknown>,
  candidateSeal: string,
  signingSecret: string
): boolean {
  if (!candidateSeal || typeof candidateSeal !== 'string') return false;

  const expectedSeal = computeDocumentSeal(payload, signingSecret);
  const bufCandidate = Buffer.from(candidateSeal.trim().toUpperCase());
  const bufExpected = Buffer.from(expectedSeal);

  if (bufCandidate.length !== bufExpected.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufCandidate, bufExpected);
}
