import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { describe, expect, it } from 'vitest';

describe('production placeholder removal', () => {
  it('passes the placeholder scanner', () => {
    expect(() =>
      execFileSync('node', ['scripts/verify-placeholders.js'], {
        cwd: process.cwd(),
        encoding: 'utf8',
        stdio: 'pipe',
      })
    ).not.toThrow();
  });

  it('removes placeholder contact numbers from certificates', () => {
    for (const file of [
      'src/components/MedicalCertificateModal.tsx',
      'src/app/certificate/[id]/page.tsx',
    ]) {
      expect(fs.readFileSync(path.join(process.cwd(), file), 'utf8')).not.toContain('XXXXXXXXXX');
    }
  });
});
