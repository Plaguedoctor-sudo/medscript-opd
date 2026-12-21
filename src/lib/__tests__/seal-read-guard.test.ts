import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { requireValidSeal, SealVerificationError } from '@/lib/seal-read-guard';

describe('fail-closed seal verification on reads', () => {
  it('rejects missing and mismatched seals', () => {
    expect(() => requireValidSeal('LAB_REPORT', null, () => true)).toThrow(SealVerificationError);
    expect(() => requireValidSeal('LAB_REPORT', 'seal', () => false)).toThrow(/mismatch/);
    expect(() => requireValidSeal('LAB_REPORT', 'seal', () => true)).not.toThrow();
  });

  it('guards the lab report read path', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/app/labs/actions.ts'), 'utf8');
    expect(source).toContain("requireValidSeal('LAB_REPORT'");
    expect(source).toContain('digitalSealHash: labReports.digitalSealHash');
    expect(source).toContain('timingSafeEqual');
  });
});
