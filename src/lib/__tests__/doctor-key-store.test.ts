import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { encryptPhi } from '@/lib/crypto-storage';
import { sqlite } from '@/db';
import {
  deleteDoctorPrivateKey,
  doctorKeyDirectory,
  hasExternalDoctorKey,
  readDoctorPrivateKey,
  writeDoctorPrivateKey,
} from '@/lib/doctor-key-store';
import { generateDoctorKeyPair, getOrCreateDoctorSigningKeys } from '@/lib/doctor-pki';

const originalDir = process.env.MEDSCRIPT_DOCTOR_KEY_DIR;
let tempDir: string;

describe('external doctor key custody', () => {
  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-doctor-keys-'));
    process.env.MEDSCRIPT_DOCTOR_KEY_DIR = tempDir;
  });

  afterEach(() => {
    if (originalDir === undefined) delete process.env.MEDSCRIPT_DOCTOR_KEY_DIR;
    else process.env.MEDSCRIPT_DOCTOR_KEY_DIR = originalDir;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  afterAll(() => {
    // Fail-closed H3 behaviour forbids silently regenerating keys for existing
    // rows, so synthetic key records must not survive between test runs.
    sqlite.prepare('DELETE FROM doctor_signing_keys WHERE doctor_user_id IN (99892, 99893, 99894)').run();
  });

  it('stores private keys outside SQLite with restrictive permissions', () => {
    const pair = generateDoctorKeyPair();
    expect(doctorKeyDirectory()).toBe(path.resolve(tempDir));
    expect(hasExternalDoctorKey(99891)).toBe(false);
    writeDoctorPrivateKey(99891, pair.privateKeyPem);
    expect(hasExternalDoctorKey(99891)).toBe(true);
    expect(readDoctorPrivateKey(99891)).toBe(pair.privateKeyPem.trim());
    expect(fs.statSync(path.join(tempDir, 'doctor-99891.key')).mode & 0o777).toBe(0o600);
    deleteDoctorPrivateKey(99891);
    expect(hasExternalDoctorKey(99891)).toBe(false);
  });

  it('provisions a new doctor key with an empty SQLite private-key column', () => {
    const keys = getOrCreateDoctorSigningKeys(99892, 'MCI-EXT-99892');
    const row = sqlite
      .prepare('SELECT encrypted_private_key, public_key_pem FROM doctor_signing_keys WHERE doctor_user_id = ?')
      .get(99892) as { encrypted_private_key: string; public_key_pem: string };
    expect(row.encrypted_private_key).toBe('');
    expect(row.public_key_pem).toBe(keys.publicKeyPem);
    expect(readDoctorPrivateKey(99892)).toBe(keys.privateKeyPem.trim());
    expect(getOrCreateDoctorSigningKeys(99892, 'MCI-EXT-99892').privateKeyPem).toBe(
      keys.privateKeyPem.trim()
    );
  });

  it('migrates a legacy SQLite private key into external custody on access', () => {
    const pair = generateDoctorKeyPair();
    sqlite
      .prepare(`
        INSERT INTO doctor_signing_keys (doctor_user_id, doctor_reg_no, public_key_pem, encrypted_private_key, key_algorithm, fingerprint_sha256, created_at)
        VALUES (?, ?, ?, ?, 'ECDSA-P256', ?, ?)
        ON CONFLICT(doctor_user_id) DO UPDATE SET encrypted_private_key = excluded.encrypted_private_key
      `)
      .run(
        99893,
        'MCI-LEGACY-99893',
        pair.publicKeyPem,
        encryptPhi(pair.privateKeyPem),
        pair.fingerprintSha256,
        Date.now()
      );

    const keys = getOrCreateDoctorSigningKeys(99893, 'MCI-LEGACY-99893');
    expect(keys.privateKeyPem).toBe(pair.privateKeyPem);
    const row = sqlite
      .prepare('SELECT encrypted_private_key FROM doctor_signing_keys WHERE doctor_user_id = ?')
      .get(99893) as { encrypted_private_key: string };
    expect(row.encrypted_private_key).toBe('');
    expect(readDoctorPrivateKey(99893)).toBe(pair.privateKeyPem.trim());
  });

  it('fails closed when the external key does not match the stored public key', () => {
    getOrCreateDoctorSigningKeys(99894, 'MCI-MISMATCH-99894');
    writeDoctorPrivateKey(99894, generateDoctorKeyPair().privateKeyPem);
    expect(() => getOrCreateDoctorSigningKeys(99894, 'MCI-MISMATCH-99894')).toThrow(
      'DOCTOR_KEY_STORE_MISMATCH'
    );
  });

  it('removes the decryptable-key fallback from the PKI module', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/lib/doctor-pki.ts'), 'utf8');
    expect(source).not.toContain('encryptPhi');
    expect(source).not.toContain('ephemeral');
    expect(source).toContain('writeDoctorPrivateKey');
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['doctor-keys:migrate']).toContain('migrate-doctor-keys-to-external.ts');
  });
});
