import { describe, it, expect, vi } from 'vitest';
import crypto from 'crypto';
import { getSessionSecret } from '@/lib/auth';

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'medscript_session') {
        const ts = Date.now().toString();
        const role = 'doctor';
        const sig = crypto.createHmac('sha256', getSessionSecret()).update(`session:${ts}:${role}`).digest('hex');
        return { value: `${ts}.${role}.${sig}` };
      }
      return undefined;
    }),
  })),
  headers: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'x-medscript-verified-ip') return '127.0.0.1';
      return null;
    }),
  })),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

import {
  encryptPhi,
  decryptPhi,
  encryptPhiV2,
  deriveKeyHkdf,
  zeroizePhiKeyMaterial,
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

  it('zeroizes derived key material and registers the shutdown hook', () => {
    const key = deriveKeyHkdf('zeroize-test-secret', 'zeroize-salt', 'zeroize-info');
    const wiped = zeroizePhiKeyMaterial();

    expect(wiped).toBeGreaterThan(0);
    expect(key).toEqual(Buffer.alloc(key.length));
    const source = require('fs').readFileSync(
      require('path').join(process.cwd(), 'src/lib/crypto-storage.ts'),
      'utf8'
    );
    expect(source).toContain("process.once('exit'");
  });

  it('fails closed on malformed encrypted envelopes', () => {
    for (const envelope of [
      'enc:v1:bad',
      'enc:v2:bad',
      'enc:v3:bad',
      'enc:v4:bad',
      'enc:v4:v1:bad',
    ]) {
      expect(decryptPhi(envelope, 'test-secret-abcdefghijklmnopqrstuvwxyz')).toContain(
        'Decryption Failed'
      );
    }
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

  it('enforces enc:v2 ciphertext at rest for patient registration and CSV bulk import (SEC-03)', async () => {
    const { registerPatientAction } = await import('@/app/patients/register/actions');
    const { importPatientsFromCsvAction } = await import('@/app/patients/actions');
    const { sqlite } = await import('@/db');

    // 1. Test registerPatientAction encrypts phone and abhaId
    const regRes = await registerPatientAction({
      name: 'Test Encrypted Patient',
      age: 45,
      gender: 'Male',
      phone: '+91 9876543210',
      bloodGroup: 'O+',
      allergies: 'None',
      abhaId: '14-1234-5678-9012',
    });

    expect(regRes.success).toBe(true);
    expect(regRes.patient?.id).toBeDefined();

    const patRow = sqlite
      .prepare('SELECT phone, abha_id FROM patients WHERE id = ?')
      .get(regRes.patient!.id) as { phone: string; abha_id: string };

    expect(patRow.phone).toMatch(/^enc:v2:/);
    expect(patRow.phone).not.toContain('9876543210');
    expect(patRow.abha_id).toMatch(/^enc:v2:/);
    expect(patRow.abha_id).not.toContain('1234-5678');

    expect(decryptPhi(patRow.phone)).toBe('+91 9876543210');
    expect(decryptPhi(patRow.abha_id)).toBe('14-1234-5678-9012');

    // 2. Test importPatientsFromCsvAction encrypts imported phone and abhaId
    const csvData = [
      'Name,Age,Gender,Phone,Allergies,Blood Group,ABHA ID',
      'CSV Encrypted Subject,38,Female,+91 9123456789,Penicillin,B+,14-9999-8888-7777',
    ].join('\n');

    const csvRes = await importPatientsFromCsvAction(csvData);
    expect(csvRes.success).toBe(true);
    expect(csvRes.importedCount).toBe(1);

    const csvPatRow = sqlite
      .prepare('SELECT phone, abha_id FROM patients WHERE name = ? ORDER BY id DESC LIMIT 1')
      .get('CSV Encrypted Subject') as { phone: string; abha_id: string };

    expect(csvPatRow.phone).toMatch(/^enc:v2:/);
    expect(csvPatRow.phone).not.toContain('9123456789');
    expect(csvPatRow.abha_id).toMatch(/^enc:v2:/);
    expect(csvPatRow.abha_id).not.toContain('9999-8888');

    expect(decryptPhi(csvPatRow.phone)).toBe('+91 9123456789');
    expect(decryptPhi(csvPatRow.abha_id)).toBe('14-9999-8888-7777');
  });
});
