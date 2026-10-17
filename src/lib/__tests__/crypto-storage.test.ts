import { describe, it, expect } from 'vitest';
import {
  encryptPhi,
  decryptPhi,
  encryptPhiV2,
  deriveKeyHkdf,
  validateCredentialPolicy,
} from '../crypto-storage';

describe('Cryptographic Storage & PHI Protection', () => {
  it('encrypts and decrypts sensitive text using AES-256-GCM', () => {
    const sensitive = 'Patient diagnosed with Type 2 Diabetes; HbA1c 8.2%';
    const encrypted = encryptPhi(sensitive, 'test-super-secret-key-32-chars-long!');

    expect(encrypted).toMatch(/^enc:v1:[a-f0-9]+:[a-f0-9]+:[a-f0-9]+$/);
    expect(encrypted).not.toContain(sensitive);

    const decrypted = decryptPhi(encrypted, 'test-super-secret-key-32-chars-long!');
    expect(decrypted).toBe(sensitive);
  });

  it('fails decryption gracefully if tampered or wrong key', () => {
    const sensitive = 'Confidential Patient Data';
    const encrypted = encryptPhi(sensitive, 'key-1-abcdefghijklmnopqrstuvwxyz123');

    // Wrong key
    const decryptedWrongKey = decryptPhi(encrypted, 'wrong-key-different-secret-here123');
    expect(decryptedWrongKey).toContain('Decryption Failed');
  });

  it('handles empty or non-encrypted legacy values gracefully', () => {
    expect(encryptPhi('')).toBe('');
    expect(decryptPhi('')).toBe('');
    expect(decryptPhi('plaintext legacy data')).toBe('plaintext legacy data');
  });

  it('supports high-assurance enc:v2 format with RFC 5869 HKDF key derivation', () => {
    const sensitive = 'Sensitive Clinical Genomic Marker: HLA-B*15:02 Positive';
    const secret = 'custom-hospital-aes256-master-key';

    const derived = deriveKeyHkdf(secret, 'salt-test', 'context-info');
    expect(derived.length).toBe(32);

    const encryptedV2 = encryptPhiV2(sensitive, secret);
    expect(encryptedV2).toMatch(/^enc:v2:[a-f0-9]{32}:[a-f0-9]{24}:[a-f0-9]{32}:[a-f0-9]+$/);
    expect(encryptedV2).not.toContain(sensitive);

    // Verify decryptPhi handles v2 seamlessly
    const decrypted = decryptPhi(encryptedV2, secret);
    expect(decrypted).toBe(sensitive);

    // Verify wrong key fails
    const decryptedWrong = decryptPhi(encryptedV2, 'wrong-key-alt');
    expect(decryptedWrong).toContain('Decryption Failed');
  });

  it('rejects keyboard walks and common hospital facility spray passwords', () => {
    // Keyboard walk
    const walkRes = validateCredentialPolicy('qwerty', { minLength: 4 });
    expect(walkRes.valid).toBe(false);

    // Repeated letters
    const repeated = validateCredentialPolicy('aaaaaa', { minLength: 4 });
    expect(repeated.valid).toBe(false);

    // Hospital spray patterns
    const sprayRes = validateCredentialPolicy('opd1234', { minLength: 4, requireComplexity: true });
    expect(sprayRes.valid).toBe(false);
  });
});
