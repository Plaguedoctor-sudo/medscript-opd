import { afterEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { readExternalKey } from '@/lib/external-kms';

const originalKey = process.env.MEDSCRIPT_KMS_KEY;
const originalDevice = process.env.MEDSCRIPT_KMS_DEVICE;

describe('external KMS root of trust', () => {
  afterEach(() => {
    if (originalKey === undefined) delete process.env.MEDSCRIPT_KMS_KEY;
    else process.env.MEDSCRIPT_KMS_KEY = originalKey;
    if (originalDevice === undefined) delete process.env.MEDSCRIPT_KMS_DEVICE;
    else process.env.MEDSCRIPT_KMS_DEVICE = originalDevice;
  });

  it('reads the CI/staging key override', () => {
    process.env.MEDSCRIPT_KMS_KEY = 'test-key-0123456789abcdef0123456789abcdef';
    expect(readExternalKey()).toBe(process.env.MEDSCRIPT_KMS_KEY?.trim());
  });

  it('fails closed when no external key source is available', () => {
    delete process.env.MEDSCRIPT_KMS_KEY;
    process.env.MEDSCRIPT_KMS_DEVICE = 'NOT_A_REAL_DEVICE_SERIAL';
    expect(() => readExternalKey()).toThrow();
  });

  it('uses a PHI key separate from the session master key', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/lib/crypto-storage.ts'), 'utf8');
    expect(source).not.toContain("from '@/lib/auth'");
    expect(source).toContain("from './phi-kms'");
  });

  it('no longer stores the master secret in the application database', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/lib/auth.ts'), 'utf8');
    expect(source).not.toContain('SELECT session_secret FROM clinic_settings');
    expect(source).not.toContain('UPDATE clinic_settings SET session_secret');
  });
});
