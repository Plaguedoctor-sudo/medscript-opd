import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

describe('validated FIPS module gate', () => {
  it('fails closed when no validated module certificate is available', () => {
    const env = { ...process.env };
    delete env.MEDSCRIPT_FIPS_MODULE_CERT;
    expect(() =>
      execFileSync('npx', ['tsx', 'scripts/verify-fips-module.ts'], {
        cwd: process.cwd(),
        env,
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 30000,
      })
    ).toThrow();
  });

  it('accepts a configured validated-module certificate', () => {
    const directory = fs.mkdtempSync(path.join(require('os').tmpdir(), 'medscript-fips-'));
    const certificate = path.join(directory, 'fips-140-3-certificate.txt');
    fs.writeFileSync(certificate, 'FIPS 140-3 VALIDATED MODULE CERTIFICATE');
    const result = execFileSync('npx', ['tsx', 'scripts/verify-fips-module.ts'], {
      cwd: process.cwd(),
      env: { ...process.env, MEDSCRIPT_FIPS_MODULE_CERT: certificate },
      encoding: 'utf8',
      timeout: 30000,
    });
    expect(result).toContain('FIPS MODULE VERIFICATION PASSED');
    fs.rmSync(directory, { recursive: true, force: true });
  });
});
