import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearPhiKeyCache,
  decryptPhi,
  encryptPhiV2,
  encryptPhiV3,
  encryptPhiV4,
} from '@/lib/crypto-storage';

const V1_KEY = 'a'.repeat(64);
const V2_KEY = 'b'.repeat(64);

const managedEnv = [
  'MEDSCRIPT_PHI_KEY_VERSION',
  'MEDSCRIPT_PHI_KEY',
  'MEDSCRIPT_PHI_KEY_V1',
  'MEDSCRIPT_PHI_KEY_V2',
  'PHI_PER_RECORD_DEK',
] as const;
const originalEnv = new Map(managedEnv.map((name) => [name, process.env[name]]));

function restoreEnv(): void {
  for (const name of managedEnv) {
    const value = originalEnv.get(name);
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  clearPhiKeyCache();
}

function setCurrentVersion(version: string, key: string): void {
  process.env.MEDSCRIPT_PHI_KEY_VERSION = version;
  process.env.MEDSCRIPT_PHI_KEY = key;
  clearPhiKeyCache();
}

describe('PHI key versioning', () => {
  beforeEach(() => {
    setCurrentVersion('v1', V1_KEY);
    process.env.MEDSCRIPT_PHI_KEY_V2 = V2_KEY;
    delete process.env.MEDSCRIPT_PHI_KEY_V1;
    process.env.PHI_PER_RECORD_DEK = 'true';
  });

  afterEach(restoreEnv);

  it('embeds the current key version in newly written envelopes', () => {
    const sealed = encryptPhiV2('patient phone');
    expect(sealed).toMatch(/^enc:v4:v1:[a-f0-9]{24}:[a-f0-9]{32}:[a-f0-9]{64}:[a-f0-9]{24}:[a-f0-9]{32}:[a-f0-9]+$/);
    expect(decryptPhi(sealed)).toBe('patient phone');
  });

  it('decrypts envelopes sealed under both the old and current key versions', () => {
    const oldEnvelope = encryptPhiV4('old patient record');
    setCurrentVersion('v2', V2_KEY);
    process.env.MEDSCRIPT_PHI_KEY_V1 = V1_KEY;
    const newEnvelope = encryptPhiV4('new patient record');

    expect(oldEnvelope).toMatch(/^enc:v4:v1:/);
    expect(newEnvelope).toMatch(/^enc:v4:v2:/);
    expect(decryptPhi(oldEnvelope)).toBe('old patient record');
    expect(decryptPhi(newEnvelope)).toBe('new patient record');
  });

  it('fails closed when the embedded key version is unavailable', () => {
    const sealed = encryptPhiV4('sensitive patient phone');
    setCurrentVersion('v2', V2_KEY);
    delete process.env.MEDSCRIPT_PHI_KEY_V1;

    expect(decryptPhi(sealed)).toBe('[Encrypted PHI - Decryption Failed]');
  });

  it('still decrypts legacy per-record envelopes after rotation', () => {
    const legacyEnvelope = encryptPhiV3('legacy per-record PHI');
    setCurrentVersion('v2', V2_KEY);
    process.env.MEDSCRIPT_PHI_KEY_V1 = V1_KEY;

    expect(decryptPhi(legacyEnvelope)).toBe('legacy per-record PHI');
  });

  it('rejects envelopes with a malformed key version', () => {
    const sealed = encryptPhiV4('sensitive patient phone');
    const tampered = sealed.replace(/^enc:v4:v1:/, 'enc:v4:../:');

    expect(tampered).not.toBe(sealed);
    expect(decryptPhi(tampered)).toBe('[Encrypted PHI - Decryption Failed]');
  });
});
