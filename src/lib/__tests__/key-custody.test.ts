import { execFileSync } from 'child_process';
import fs from 'fs';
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

  it('ships a signed custody document covering the full lifecycle', () => {
    const document = fs.readFileSync(path.join(root, 'security/KEY-CUSTODY.md'), 'utf8');
    for (const section of ['Generation', 'Storage', 'Rotation', 'Backup', 'Destruction', 'Custody evidence']) {
      expect(document).toContain(section);
    }
    const signature = fs.readFileSync(path.join(root, 'security/KEY-CUSTODY.sig'), 'utf8');
    expect(signature.split('\n')[0]).toMatch(/^[a-f0-9]{64}$/);

    expect(() =>
      execFileSync('npx', ['tsx', 'scripts/key-custody.ts', '--verify'], {
        cwd: root,
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 30000,
      })
    ).not.toThrow();
  });

  it('exposes signing and verification commands', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    expect(pkg.scripts['keys:custody:sign']).toContain('key-custody.ts');
    expect(pkg.scripts['keys:custody:verify']).toContain('--verify');
  });
});
