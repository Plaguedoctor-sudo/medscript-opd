import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { decryptPhi, encryptPhiV4 } from '@/lib/crypto-storage';
import {
  isRotationDue,
  nextKeyVersion,
  reencryptPhiEnvelopes,
  rotatePhiKeyEnvelopes,
} from '@/lib/key-rotation';

const OLD_KEY = 'a'.repeat(64);
const NEW_KEY = 'b'.repeat(64);

function createDatabase(): Database.Database {
  const database = new Database(':memory:');
  database.exec('CREATE TABLE patients (id INTEGER PRIMARY KEY, phone TEXT, abha_id TEXT)');
  return database;
}

const targets = [
  { table: 'patients', column: 'phone' },
  { table: 'patients', column: 'abha_id' },
] as const;

describe('automated PHI key rotation', () => {
  it('rewraps every envelope to the next key version with zero decrypt failures', () => {
    const database = createDatabase();
    database
      .prepare('INSERT INTO patients (phone, abha_id) VALUES (?, ?)')
      .run(encryptPhiV4('9876543210', OLD_KEY, 'v1'), encryptPhiV4('ABHA-123', OLD_KEY, 'v1'));

    const result = rotatePhiKeyEnvelopes({
      database,
      oldKey: OLD_KEY,
      newKey: NEW_KEY,
      fromVersion: 'v1',
      toVersion: 'v2',
      targets,
    });

    expect(result).toEqual({
      fromVersion: 'v1',
      toVersion: 'v2',
      fieldsRotated: 2,
      decryptFailures: 0,
    });
    const row = database.prepare('SELECT phone, abha_id FROM patients').get() as {
      phone: string;
      abha_id: string;
    };
    expect(row.phone).toMatch(/^enc:v4:v2:/);
    expect(decryptPhi(row.phone, NEW_KEY)).toBe('9876543210');
    expect(decryptPhi(row.abha_id, NEW_KEY)).toBe('ABHA-123');
    expect(decryptPhi(row.phone, OLD_KEY)).toBe('[Encrypted PHI - Decryption Failed]');
    database.close();
  });

  it('rolls back the whole rotation when an envelope cannot be decrypted', () => {
    const database = createDatabase();
    const original = encryptPhiV4('9876543210', OLD_KEY, 'v1');
    database
      .prepare('INSERT INTO patients (phone, abha_id) VALUES (?, ?)')
      .run(original, encryptPhiV4('ABHA-123', NEW_KEY, 'v1'));

    expect(() =>
      rotatePhiKeyEnvelopes({
        database,
        oldKey: OLD_KEY,
        newKey: NEW_KEY,
        fromVersion: 'v1',
        toVersion: 'v2',
        targets,
      })
    ).toThrow(/decryption failures/);

    const row = database.prepare('SELECT phone FROM patients').get() as { phone: string };
    expect(row.phone).toBe(original);
    database.close();
  });

  it('rejects unchanged versions and identical keys', () => {
    const database = createDatabase();
    expect(() =>
      rotatePhiKeyEnvelopes({
        database,
        oldKey: OLD_KEY,
        newKey: OLD_KEY,
        fromVersion: 'v1',
        toVersion: 'v2',
        targets,
      })
    ).toThrow('ROTATION_KEY_UNCHANGED');
    expect(() =>
      rotatePhiKeyEnvelopes({
        database,
        oldKey: OLD_KEY,
        newKey: NEW_KEY,
        fromVersion: 'v1',
        toVersion: 'v1',
        targets,
      })
    ).toThrow('ROTATION_VERSION_UNCHANGED');
    database.close();
  });

  it('computes the next version and honours scheduled and incident rotation', () => {
    expect(nextKeyVersion('v1')).toBe('v2');
    expect(nextKeyVersion('v9')).toBe('v10');
    const now = 1_800_000_000_000;
    const day = 24 * 60 * 60 * 1000;
    expect(isRotationDue(null, now, 90)).toBe(true);
    expect(isRotationDue(now - 30 * day, now, 90)).toBe(false);
    expect(isRotationDue(now - 91 * day, now, 90)).toBe(true);
    expect(isRotationDue(now - 91 * day, now, 0)).toBe(false);
  });

  it('exposes scheduled and incident-driven rotation commands', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['keys:rotate']).toContain('rotate-phi-keys.ts');
    expect(pkg.scripts['keys:rotate:incident']).toContain('--incident');
    expect(pkg.scripts['keys:rotate:check']).toContain('--check');
    const script = fs.readFileSync(
      path.join(process.cwd(), 'scripts/rotate-phi-keys.ts'),
      'utf8'
    );
    expect(script).toContain("action = 'PHI_KEY_ROTATED'");
    expect(script).toContain('decryptFailures');
  });
});

describe('PHI versioned re-encryption', () => {
  it('migrates legacy envelopes into the current version without data loss', () => {
    const database = createDatabase();
    database
      .prepare('INSERT INTO patients (phone, abha_id) VALUES (?, ?)')
      .run(encryptPhiV4('9876543210', OLD_KEY, 'v1'), encryptPhiV4('ABHA-456', OLD_KEY, 'v3'));

    const result = reencryptPhiEnvelopes({ database, key: OLD_KEY, version: 'v2', targets });
    expect(result).toMatchObject({ version: 'v2', fieldsRotated: 2, decryptFailures: 0 });

    const row = database.prepare('SELECT phone, abha_id FROM patients').get() as {
      phone: string;
      abha_id: string;
    };
    expect(row.phone).toMatch(/^enc:v4:v2:/);
    expect(row.abha_id).toMatch(/^enc:v4:v2:/);
    expect(decryptPhi(row.phone, OLD_KEY)).toBe('9876543210');
    expect(decryptPhi(row.abha_id, OLD_KEY)).toBe('ABHA-456');
    database.close();
  });

  it('exposes a versioned migration command', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['phi:migrate:versioned']).toContain('migrate-phi-to-versioned.ts');
  });
});
