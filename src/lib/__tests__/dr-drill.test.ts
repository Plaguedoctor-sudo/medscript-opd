import { describe, it, expect } from 'vitest';
import path from 'path';
import { buildDrillReport, validateDrillDirectory } from '@/lib/safety/dr-drill';

const base = {
  drillAt: '2026-12-25T00:00:00Z',
  source: 'local' as const,
  drillDirectory: '/mnt/dr-second-device',
  rpoHours: 0.5,
  rtoSeconds: 12.3,
  integrity: 'ok',
  foreignKeyViolations: 0,
  tableCount: 63,
  doctorKeyAudit: 'PASSED' as const,
};

describe('M15 DR drill helpers', () => {
  it('passes only when integrity, FK, tables and doctor key audit all pass', () => {
    expect(buildDrillReport(base).status).toBe('PASSED');
    expect(buildDrillReport({ ...base, foreignKeyViolations: 1 }).status).toBe('FAILED');
    expect(buildDrillReport({ ...base, doctorKeyAudit: 'FAILED' }).status).toBe('FAILED');
    expect(buildDrillReport(base).note).toContain('Isolated DR rehearsal');
  });

  it('refuses drill directories inside the application directory', () => {
    expect(() => validateDrillDirectory(path.join(process.cwd(), 'backups', 'drill'), path.join(process.cwd(), 'sqlite.db')))
      .toThrow(/outside the application directory/);
    expect(() => validateDrillDirectory('/', path.join(process.cwd(), 'sqlite.db')))
      .toThrow(/filesystem root/);
  });
});
