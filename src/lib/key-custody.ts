import crypto from 'crypto';

export function signCustodyRecord(content: string, key: string): string {
  return crypto.createHmac('sha256', key).update(content).digest('hex');
}

export function verifyCustodyRecord(content: string, signature: string, key: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = signCustodyRecord(content, key);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signature, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
