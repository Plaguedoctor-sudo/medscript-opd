import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';

function run(mode: string, extra: Record<string, string> = {}): string {
  return execFileSync('npx', ['tsx', 'scripts/verify-assurance-gates.ts', mode], {
    cwd: process.cwd(),
    env: { ...process.env, MEDSCRIPT_PENTEST_REPORT: '', MEDSCRIPT_CERTIFICATION_EVIDENCE: '', ...extra },
    encoding: 'utf8',
    stdio: 'pipe',
    timeout: 30000,
  });
}

describe('independent assurance gates', () => {
  it('fails closed without third-party evidence', () => {
    expect(() => run('pentest')).toThrow();
    expect(() => run('certification')).toThrow();
  });

  it('accepts a clean penetration-test report', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-pentest-'));
    const report = path.join(directory, 'pentest.txt');
    fs.writeFileSync(report, 'Independent assessment: no critical or high findings open.');
    expect(run('pentest', { MEDSCRIPT_PENTEST_REPORT: report })).toContain('PENTEST GATE PASSED');
    fs.rmSync(report, { force: true });
    fs.writeFileSync(report, 'HIGH OPEN: privilege escalation');
    expect(() => run('pentest', { MEDSCRIPT_PENTEST_REPORT: report })).toThrow();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it('provides a full regression gate command', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['security:full-gate']).toContain('npm test');
    expect(pkg.scripts['security:full-gate']).toContain('npm run audit:ci');
  });
});
