import { describe, expect, it } from 'vitest';
import crypto from 'crypto';
import {
  combineSecret,
  decryptEscrowBundle,
  encryptEscrowBundle,
  splitSecret,
  type EscrowBundle,
} from '@/lib/key-escrow';

const secret = new Uint8Array(crypto.randomBytes(32));
const checksum = crypto.createHash('sha256').update('bundle').digest('hex');

const bundle: EscrowBundle = {
  version: 1,
  createdAt: '2026-12-18T00:00:00.000Z',
  hostId: 'test-host-id',
  keys: { session: 'a'.repeat(64), phi: 'b'.repeat(64) },
  bindings: { session: 'c'.repeat(64), phi: 'd'.repeat(64) },
};

describe('threshold key escrow', () => {
  it('reconstructs the secret from any threshold of shares', () => {
    const shares = splitSecret(secret, 3, 5, checksum);
    for (const subset of [[0, 1, 2], [2, 3, 4], [0, 3, 4]]) {
      expect(Buffer.from(combineSecret(subset.map((i) => shares[i])))).toEqual(Buffer.from(secret));
    }
  });

  it('refuses to reconstruct below the threshold', () => {
    const shares = splitSecret(secret, 3, 5, checksum);
    expect(() => combineSecret(shares.slice(0, 2))).toThrow('ESCROW_THRESHOLD_NOT_MET');
  });

  it('refuses shares from different bundles or duplicate positions', () => {
    const shares = splitSecret(secret, 3, 5, checksum);
    const other = splitSecret(secret, 3, 5, crypto.createHash('sha256').update('other').digest('hex'));
    expect(() => combineSecret([shares[0], shares[1], other[2]])).toThrow('ESCROW_SHARES_INCOMPATIBLE');
    expect(() => combineSecret([shares[0], shares[0], shares[1]])).toThrow('ESCROW_DUPLICATE_SHARE');
  });

  it('encrypts and decrypts a key bundle round trip', () => {
    const encrypted = encryptEscrowBundle(bundle);
    expect(decryptEscrowBundle(encrypted.ciphertext, encrypted.key, encrypted.sha256)).toEqual(bundle);
  });

  it('rejects a modified encrypted bundle', () => {
    const encrypted = encryptEscrowBundle(bundle);
    encrypted.ciphertext[30] ^= 0x01;
    expect(() => decryptEscrowBundle(encrypted.ciphertext, encrypted.key, encrypted.sha256)).toThrow(
      'ESCROW_BUNDLE_CHECKSUM_MISMATCH'
    );
  });

  it('rejects restoration with the wrong reconstruction key', () => {
    const encrypted = encryptEscrowBundle(bundle);
    const wrongKey = new Uint8Array(crypto.randomBytes(32));
    expect(() => decryptEscrowBundle(encrypted.ciphertext, wrongKey, encrypted.sha256)).toThrow();
  });
});
