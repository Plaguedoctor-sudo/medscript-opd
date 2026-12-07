import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { signCustodyRecord, verifyCustodyRecord } from '@/lib/key-custody';

const root = process.cwd();
const key = 'custody-test-key-0123456789abcdef0123456789abcdef';

describe('signed key custody record', () => {
  it('signs and verifies the record with timing-safe comparison', () => {
    const content = 'Key custody procedure for PHI KEKs and doctor signing keys.';
    const signature = signCustodyRecord(content, key);
    expect(signature).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyCustodyRecord(content, signature, key)).toBe(true);
    expect(verifyCustodyRecord(`${content}x`, signature, key)).toBe(false);
    expect(verifyCustodyRecord(content, 'bad', key)).toBe(false);
  });

  it('ships a signed custody document covering the full lifecycle and verifies CLI sign/verify', () => {
    const document = fs.readFileSync(path.join(root, 'security/KEY-CUSTODY.md'), 'utf8');
    for (const section of ['Generation', 'Storage', 'Rotation', 'Backup', 'Destruction', 'Custody evidence']) {
      expect(document).toContain(section);
    }
    const rawSigFile = fs.readFileSync(path.join(root, 'security/KEY-CUSTODY.sig'), 'utf8');
    const [sigHex, metadataLine] = rawSigFile.trim().split('\n');
    expect(sigHex).toMatch(/^[a-f0-9]{64}$/);
    const metadata = JSON.parse(metadataLine) as { sha256?: string; algorithm?: string };
    expect(metadata.algorithm).toBe('HMAC-SHA256');
    expect(metadata.sha256).toBe(crypto.createHash('sha256').update(document).digest('hex'));

    // Verify CLI sign & verify workflow cleanly against a temporary signature path without modifying committed production .sig
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-custody-'));
    const tempSig = path.join(tempDir, 'KEY-CUSTODY.sig');
    try {
      const cliEnv = {
        ...process.env,
        MEDSCRIPT_KMS_KEY: key,
        MEDSCRIPT_KEY_CUSTODY_SIG: tempSig,
      };
      execFileSync('npx', ['tsx', 'scripts/key-custody.ts'], {
        cwd: root,
        env: cliEnv,
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 30000,
      });
      expect(() =>
        execFileSync('npx', ['tsx', 'scripts/key-custody.ts', '--verify'], {
          cwd: root,
          env: cliEnv,
          encoding: 'utf8',
          stdio: 'pipe',
          timeout: 30000,
        })
      ).not.toThrow();

      expect(() =>
        execFileSync('npx', ['tsx', 'scripts/key-custody.ts', '--verify'], {
          cwd: root,
          env: { ...cliEnv, MEDSCRIPT_KMS_KEY: 'wrong-key-0123456789abcdef0123456789abcdef' },
          encoding: 'utf8',
          stdio: 'pipe',
          timeout: 30000,
        })
      ).toThrow();
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('exposes signing and verification commands', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    expect(pkg.scripts['keys:custody:sign']).toContain('key-custody.ts');
    expect(pkg.scripts['keys:custody:verify']).toContain('--verify');
  });
});
