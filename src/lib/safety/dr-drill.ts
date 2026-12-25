/** Safety helpers for offline DR rehearsal on a second physical appliance/disk. */
import fs from 'fs';
import path from 'path';
import { deviceOf } from './secondary-storage';

export interface DrillReport {
  drillAt: string;
  source: 'local' | 'secondary';
  snapshotId?: string;
  drillDirectory: string;
  rpoHours: number;
  rtoSeconds: number;
  integrity: string;
  foreignKeyViolations: number;
  tableCount: number;
  doctorKeyAudit: 'PASSED' | 'FAILED';
  status: 'PASSED' | 'FAILED';
  note: string;
}

export function validateDrillDirectory(drillDir: string, primaryPath: string): string {
  const resolved = path.resolve(drillDir);
  const root = path.resolve(process.cwd());
  if (resolved === root || resolved.startsWith(root + path.sep)) {
    throw new Error('Drill directory must be outside the application directory');
  }
  if (resolved === path.parse(resolved).root) {
    throw new Error('Drill directory cannot be filesystem root');
  }
  const primaryDevice = deviceOf(primaryPath);
  if (primaryDevice !== null && deviceOf(resolved) === primaryDevice) {
    throw new Error('Drill directory must be on a second physical device, not the primary disk');
  }
  fs.mkdirSync(resolved, { recursive: true, mode: 0o700 });
  return resolved;
}

export function buildDrillReport(input: Omit<DrillReport, 'status' | 'note'>): DrillReport {
  const ok =
    input.integrity === 'ok' &&
    input.foreignKeyViolations === 0 &&
    input.tableCount > 0 &&
    input.doctorKeyAudit === 'PASSED';
  return {
    ...input,
    status: ok ? 'PASSED' : 'FAILED',
    note: 'Isolated DR rehearsal on a second device; does not replace a full bare-metal clinic restore test.',
  };
}
