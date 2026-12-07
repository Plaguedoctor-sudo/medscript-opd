import { describe, expect, it } from 'vitest';
import { decryptPhi, encryptPhiV3 } from '@/lib/crypto-storage';

describe('per-record DEK envelopes', () => {
  it('uses a unique wrapped DEK for each encryption of the same plaintext', () => {
    const first = encryptPhiV3('sensitive patient phone');
    const second = encryptPhiV3('sensitive patient phone');

    expect(first).toMatch(/^enc:v3:[a-f0-9]{24}:[a-f0-9]{32}:[a-f0-9]{64}:[a-f0-9]{24}:[a-f0-9]{32}:[a-f0-9]+$/);
    expect(second).toMatch(/^enc:v3:/);
    expect(first).not.toBe(second);
    expect(decryptPhi(first)).toBe('sensitive patient phone');
    expect(decryptPhi(second)).toBe('sensitive patient phone');
  });
});
