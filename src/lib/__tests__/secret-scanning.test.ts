import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const probe = path.join(root, 'src', '__secret_scan_probe__.ts');

describe('CI secret scanning', () => {
  it('passes on the clean production source tree', () => {
    expect(() =>
      execFileSync('node', ['scripts/scan-secrets.js'], {
        cwd: root,
        encoding: 'utf8',
        stdio: 'pipe',
      })
    ).not.toThrow();
  });

  it('fails when a hardcoded credential literal is introduced', () => {
    fs.writeFileSync(probe, "export const token = 'sk-abcdefghijklmnopqrstuvwxyz1234567890';\n");
    try {
      expect(() =>
        execFileSync('node', ['scripts/scan-secrets.js'], {
          cwd: root,
          encoding: 'utf8',
          stdio: 'pipe',
        })
      ).toThrow();
    } finally {
      fs.rmSync(probe, { force: true });
    }
  });

  it('is wired into CI and package scripts', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    expect(pkg.scripts['security:scan-secrets']).toContain('scan-secrets.js');
    const ci = fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8');
    expect(ci).toContain('npm run security:scan-secrets');
  });
});
