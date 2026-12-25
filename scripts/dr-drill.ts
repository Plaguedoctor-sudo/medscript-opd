#!/usr/bin/env tsx
/**
 * M15: Automated offline DR rehearsal on a second physical device/appliance.
 *
 * Non-destructive: restores the latest (or --from-secondary) encrypted backup
 * + companion bundle into an isolated directory on a second physical disk,
 * verifies doctor-key/DB consistency, measures RPO/RTO and writes a report.
 * Never touches the live clinic DB or real doctor key store.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import Database from 'better-sqlite3';
import { execFileSync } from 'child_process';
import { sqlite } from '../src/db';
import { logAuditEvent } from '../src/lib/audit';
import { buildDrillReport, validateDrillDirectory, type DrillReport } from '../src/lib/safety/dr-drill';
import { readSecondaryManifest } from '../src/lib/safety/secondary-storage';

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : undefined;
}

const drillDirArg = arg('--drill-dir');
const fromSecondary = arg('--from-secondary');
if (!drillDirArg) {
  console.error('USAGE: npx tsx scripts/dr-drill.ts --drill-dir <second-device-path> [--from-secondary <snapshot-id>]');
  process.exit(1);
}

const root = process.cwd();
const primaryDb = process.env.DATABASE_PATH || path.join(root, 'sqlite.db');
let drillDir = '';
try {
  drillDir = validateDrillDirectory(drillDirArg, primaryDb);
} catch (err) {
  console.error(`DR DRILL ABORTED: ${(err as Error).message}`);
  process.exit(1);
}

const targetDb = path.join(drillDir, 'sqlite.db');
const keyDir = path.join(drillDir, 'doctor-keys');
const tsx = path.join(root, 'node_modules', '.bin', 'tsx');
const childEnv = {
  ...process.env,
  DATABASE_PATH: targetDb,
  MEDSCRIPT_DOCTOR_KEY_DIR: keyDir,
};

let snapshotId = fromSecondary;
let rpoHours = Infinity;
try {
  const t0 = Date.now();
  const restoreArgs = [path.join(root, 'scripts', 'restore-backup.ts'), '--target', targetDb, '--restore-companion', '--force'];
  if (fromSecondary) {
    restoreArgs.push('--from-secondary', fromSecondary);
    const entry = readSecondaryManifest().find((e) => e.snapshotId.startsWith(fromSecondary));
    if (entry) rpoHours = (Date.now() - Date.parse(entry.checkedAt)) / 3_600_000;
  } else {
    const backupsDir = path.join(root, 'backups');
    const latest = fs.readdirSync(backupsDir)
      .filter((f) => f.startsWith('medscript-backup-') && f.endsWith('.db.enc'))
      .sort().reverse()[0];
    if (!latest) throw new Error('No local encrypted backup available for drill');
    restoreArgs.push('--backup', path.join(backupsDir, latest));
    rpoHours = (Date.now() - fs.statSync(path.join(backupsDir, latest)).mtimeMs) / 3_600_000;
  }
  execFileSync(tsx, restoreArgs, { cwd: root, env: childEnv, stdio: 'inherit', timeout: 600_000 });

  let doctorKeyAudit: 'PASSED' | 'FAILED' = 'FAILED';
  try {
    execFileSync(tsx, [path.join(root, 'scripts', 'doctor-key-audit.ts')],
      { cwd: root, env: childEnv, stdio: 'pipe', timeout: 120_000 });
    doctorKeyAudit = 'PASSED';
  } catch {}

  const db = new Database(targetDb, { readonly: true, fileMustExist: true });
  let integrity = 'failed';
  let foreignKeyViolations = -1;
  let tableCount = 0;
  try {
    integrity = (db.pragma('quick_check') as Array<{ quick_check: string }>)[0]?.quick_check || 'failed';
    foreignKeyViolations = (db.pragma('foreign_key_check') as unknown[]).length;
    tableCount = (db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get() as { c: number }).c;
  } finally { db.close(); }

  const rtoSeconds = (Date.now() - t0) / 1000;
  let report: DrillReport;
  try {
    report = buildDrillReport({
      drillAt: new Date().toISOString(),
      source: fromSecondary ? 'secondary' : 'local',
      snapshotId,
      drillDirectory: drillDir,
      rpoHours: Number(rpoHours.toFixed(2)),
      rtoSeconds: Number(rtoSeconds.toFixed(2)),
      integrity,
      foreignKeyViolations,
      tableCount,
      doctorKeyAudit,
    });
  } catch (err) {
    console.error('DR DRILL ABORTED:', (err as Error).message);
    process.exit(1);
  }

  const reportFile = path.join(root, 'backups', `dr-drill-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  const text = JSON.stringify(report, null, 2) + '\n';
  fs.writeFileSync(reportFile, text, { mode: 0o600 });
  fs.appendFileSync(reportFile + '.sha256', crypto.createHash('sha256').update(text).digest('hex') + '\n', { mode: 0o600 });

  await logAuditEvent({ action: 'DISASTER_RECOVERY_DRILLED', actorRole: 'SYSTEM',
    details: `DR drill ${report.status}: RPO=${report.rpoHours}h RTO=${report.rtoSeconds}s tables=${report.tableCount} keys=${report.doctorKeyAudit}`,
    status: report.status === 'PASSED' ? 'SUCCESS' : 'FAILURE' });

  console.log(`DR DRILL: ${report.status} | RPO ${report.rpoHours}h | RTO ${report.rtoSeconds}s | keys ${report.doctorKeyAudit}`);
  console.log(`Report: ${reportFile}`);
  if (report.status !== 'PASSED') process.exitCode = 1;
} finally {
  sqlite.close();
}
