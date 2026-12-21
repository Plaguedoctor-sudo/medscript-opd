import fs from 'fs';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { getEnclaveKey } from '@/lib/state-actor-security';

const originals = ['STATE_ENCLAVE_KEY', 'DATA_ENCRYPTION_KEY', 'TPM_ENCLAVE_KEY_PATH'].map(
  (name) => [name, process.env[name]] as const
);

describe('rebuilt state enclave', () => {
  afterEach(() => {
    for (const [name, value] of originals) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it('fails closed without an external key and derives from one when present', () => {
    delete process.env.STATE_ENCLAVE_KEY;
    delete process.env.DATA_ENCRYPTION_KEY;
    process.env.TPM_ENCLAVE_KEY_PATH = '/nonexistent/enclave.key';
    expect(() => getEnclaveKey('probe')).toThrow('STATE_ENCLAVE_KEY_UNAVAILABLE');

    process.env.STATE_ENCLAVE_KEY = 'external-enclave-key-0123456789abcdef0123';
    expect(getEnclaveKey('probe')).toHaveLength(32);
  });

  it('never overwrites patient demographics with an alias', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/lib/state-actor-security.ts'), 'utf8');
    expect(source).not.toContain('CONFIDENTIAL-ENCLAVE');
    expect(source).not.toContain('SET name = ?');
    expect(source).not.toContain('getSessionSecret');
  });
});
