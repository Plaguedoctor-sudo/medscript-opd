import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import { hashPin, verifyPinHash } from '@/lib/auth';

describe('legacy PIN salt removal', () => {
  it('accepts current scrypt PIN hashes', () => {
    const hash = hashPin('StrongPin2026!');
    expect(hash.startsWith('scrypt:v1:')).toBe(true);
    expect(verifyPinHash('StrongPin2026!', hash)).toBe(true);
    expect(verifyPinHash('wrong', hash)).toBe(false);
  });

  it('rejects legacy HMAC hashes built with the removed hardcoded salt', () => {
    const legacy = crypto
      .createHmac('sha256', 'medscript-opd-secure-pin-salt-2026')
      .update('medscript:1234')
      .digest('hex');
    expect(verifyPinHash('1234', legacy)).toBe(false);
  });

  it('removes the hardcoded salt string from auth source', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/lib/auth.ts'), 'utf8');
    expect(source).not.toContain('medscript-opd-secure-pin-salt-2026');
  });
});
