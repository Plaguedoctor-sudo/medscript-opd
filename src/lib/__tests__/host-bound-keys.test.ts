import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  hostBoundBindingPath,
  hostBoundKeyPath,
  hostBindingSignature,
  readHostBoundKey,
} from '@/lib/host-bound-keys';
import { readExternalKey } from '@/lib/external-kms';
import { readPhiKey } from '@/lib/phi-kms';

const envNames = [
  'MEDSCRIPT_HOST_BOUND_KEYS',
  'MEDSCRIPT_HOST_BOUND_KEY_DIR',
  'MEDSCRIPT_HOST_ID_PATH',
  'MEDSCRIPT_KMS_KEY',
  'MEDSCRIPT_KMS_DEVICE',
  'MEDSCRIPT_PHI_KEY',
  'ENCRYPTION_MASTER_KEY',
  'DATA_ENCRYPTION_KEY',
];
const originalEnv = new Map(envNames.map((name) => [name, process.env[name]]));
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-host-bound-'));
const hostIdPath = path.join(tempDir, 'machine-id');
const sessionKey = crypto.randomBytes(32).toString('hex');
const phiKey = crypto.randomBytes(32).toString('hex');

function provision(kind: 'session' | 'phi', key: string): void {
  fs.writeFileSync(hostBoundKeyPath(kind), key, { mode: 0o600 });
  fs.writeFileSync(hostBoundBindingPath(kind), hostBindingSignature(key, 'test-host-id'), {
    mode: 0o600,
  });
}

beforeEach(() => {
  fs.writeFileSync(hostIdPath, 'test-host-id\n', { mode: 0o600 });
  process.env.MEDSCRIPT_HOST_BOUND_KEYS = 'true';
  process.env.MEDSCRIPT_HOST_BOUND_KEY_DIR = tempDir;
  process.env.MEDSCRIPT_HOST_ID_PATH = hostIdPath;
  for (const name of ['MEDSCRIPT_KMS_KEY', 'MEDSCRIPT_KMS_DEVICE', 'MEDSCRIPT_PHI_KEY', 'ENCRYPTION_MASTER_KEY', 'DATA_ENCRYPTION_KEY']) {
    delete process.env[name];
  }
  provision('session', sessionKey);
  provision('phi', phiKey);
});

afterEach(() => {
  for (const name of envNames) {
    const original = originalEnv.get(name);
    if (original === undefined) delete process.env[name];
    else process.env[name] = original;
  }
  for (const entry of fs.readdirSync(tempDir)) {
    fs.rmSync(path.join(tempDir, entry), { force: true });
  }
});

describe('host-bound key fallback', () => {
  it('reads a key bound to the current host identifier', () => {
    expect(readHostBoundKey('session')).toBe(sessionKey);
  });

  it('refuses a binding produced for a different host', () => {
    fs.writeFileSync(hostIdPath, 'other-host-id\n');
    expect(() => readHostBoundKey('session')).toThrow('HOST_BOUND_KEY_BINDING_MISMATCH');
  });

  it('refuses a modified binding signature', () => {
    fs.writeFileSync(
      hostBoundBindingPath('session'),
      hostBindingSignature('a-different-key-0123456789abcdef0123456789abcdef', 'test-host-id'),
      { mode: 0o600 }
    );
    expect(() => readHostBoundKey('session')).toThrow('HOST_BOUND_KEY_BINDING_MISMATCH');
  });

  it('stays disabled unless explicitly opted in', () => {
    delete process.env.MEDSCRIPT_HOST_BOUND_KEYS;
    expect(readHostBoundKey('session')).toBeNull();
  });

  it('returns null when no bound key file exists', () => {
    fs.rmSync(hostBoundKeyPath('session'), { force: true });
    fs.rmSync(hostBoundBindingPath('session'), { force: true });
    expect(readHostBoundKey('session')).toBeNull();
  });

  it('refuses world-readable key material', () => {
    fs.chmodSync(hostBoundKeyPath('session'), 0o644);
    expect(() => readHostBoundKey('session')).toThrow('HOST_BOUND_KEY_PERMISSIONS_INVALID');
  });

  it('falls back to the host-bound session key with no KMS device', () => {
    expect(readExternalKey()).toBe(sessionKey);
  });

  it('falls back to the host-bound PHI key with no KMS device', () => {
    expect(readPhiKey()).toBe(phiKey);
  });

  it('prefers an explicit session key override', () => {
    process.env.MEDSCRIPT_KMS_KEY = 'explicit-key-0123456789abcdef0123456789abcdef';
    expect(readExternalKey()).toBe(process.env.MEDSCRIPT_KMS_KEY);
  });
});
