import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { describe, expect, it } from 'vitest';

describe('boot-time data key validation', () => {
  const bootCheck = fs.readFileSync(
    path.join(process.cwd(), 'scripts/boot-security-check.ts'),
    'utf8'
  );
  const service = fs.readFileSync(
    path.join(process.cwd(), 'scripts/medscript-service.sh'),
    'utf8'
  );

  it('rejects short, weak, and identical keys', () => {
    expect(bootCheck).toContain('key.length < 32');
    expect(bootCheck).toContain('sessionKey === phiKey');
    expect(bootCheck).toContain('knownWeakKeys');
  });

  it('is enforced by the service launcher', () => {
    expect(service).toContain('boot-security-check.ts');
    expect(service.match(/boot-security-check\.ts/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('aborts the boot check when a weak SESSION_SECRET is configured', () => {
    expect(() =>
      execFileSync('npx', ['tsx', 'scripts/boot-security-check.ts'], {
        cwd: process.cwd(),
        env: { ...process.env, SESSION_SECRET: 'secret' },
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 30000,
      })
    ).toThrow();
  });
});
