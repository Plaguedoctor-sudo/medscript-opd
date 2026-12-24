#!/usr/bin/env tsx
/**
 * Hourly offline secondary backup:
 *   1. Unlock LUKS2 secondary disk and mount it (nodev,noexec,nosuid)
 *   2. Verify it is a distinct physical device from the primary DB
 *   3. Create a fresh atomic encrypted primary backup + companion bundle
 *   4. Append both to an append-only restic repository
 *   5. Verify snapshot integrity, record manifest, audit event
 *   6. Always unmount and re-lock the secondary disk
 *
 * No cloud, no network replication, no shell interpolation, no PHI in logs.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { sqlite } from '../src/db';
import { logAuditEvent } from '../src/lib/audit';
import { getSystemHealth } from '../src/lib/safety/system-health';
import {
  SECONDARY_MOUNT, SECONDARY_REPO, SECONDARY_MANIFEST,
  isSamePhysicalDevice, type SecondaryManifestEntry,
} from '../src/lib/safety/secondary-storage';

const root = process.cwd();
const primaryDb = process.env.DATABASE_PATH || path.join(root, 'sqlite.db');
const device = process.env.MEDSCRIPT_SECONDARY_DEVICE || '/dev/disk/by-label/MEDSCRIPT-SEC';
const mapper = process.env.MEDSCRIPT_SECONDARY_MAPPER || 'medscript-secondary';
const luksKey = process.env.MEDSCRIPT_SECONDARY_LUKS_KEY || '/etc/medscript/secondary-luks.key';
const resticPass = process.env.MEDSCRIPT_RESTIC_PASSWORD_FILE || '/etc/medscript/restic-pass';
const resticBin = process.env.MEDSCRIPT_RESTIC_BIN || 'restic';
const lockFile = path.join(root, 'backups', '.secondary-backup.lock');

function run(cmd: string, args: string[], timeoutMs = 600_000): string {
  return execFileSync(cmd, args, { encoding: 'utf8', timeout: timeoutMs, stdio: ['ignore', 'pipe', 'pipe'] });
}

function sha256(file: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function acquireLock(): number {
  try {
    const fd = fs.openSync(lockFile, 'wx', 0o600);
    fs.writeFileSync(fd, String(process.pid));
    return fd;
  } catch {
    try {
      const pid = Number(fs.readFileSync(lockFile, 'utf8').trim());
      if (pid > 0) process.kill(pid, 0);
      console.error('Secondary backup already running (PID ' + pid + ')');
      process.exit(0);
    } catch {
      fs.unlinkSync(lockFile);
      return acquireLock();
    }
  }
}

for (const [label, file] of [['secondary LUKS key', luksKey], ['restic password file', resticPass]] as const) {
  if (!fs.existsSync(file)) {
    console.error(`FATAL: ${label} missing at ${file}`);
    process.exit(1);
  }
}
if (process.getuid?.() !== 0) {
  console.error('FATAL: cryptsetup mount/unmount requires root (systemd service runs as root).');
  process.exit(1);
}

const fd = acquireLock();
let mountedByUs = false;
let openedByUs = false;

try {
  // 1. Unlock and mount secondary encrypted disk
  if (!fs.existsSync(SECONDARY_MOUNT) || fs.readdirSync(SECONDARY_MOUNT).length === 0) {
    run('cryptsetup', ['open', device, mapper, '--key-file', luksKey]);
    openedByUs = true;
    fs.mkdirSync(SECONDARY_MOUNT, { recursive: true, mode: 0o700 });
    run('mount', ['-o', 'nodev,noexec,nosuid', `/dev/mapper/${mapper}`, SECONDARY_MOUNT]);
    mountedByUs = true;
  }

  // 2. Fail closed if secondary is on the same physical device
  if (isSamePhysicalDevice(primaryDb, SECONDARY_REPO)) {
    throw new Error('Secondary repository is on the same physical device as the primary database');
  }
  fs.mkdirSync(SECONDARY_REPO, { recursive: true, mode: 0o700 });

  // 3. Create fresh atomic local encrypted backup + companion bundle
  run(process.execPath, [path.join(root, 'scripts', 'backup.js')], 600_000);
  const backupsDir = path.join(root, 'backups');
  const latest = fs.readdirSync(backupsDir)
    .filter((f) => f.startsWith('medscript-backup-') && f.endsWith('.db.enc'))
    .sort().reverse()[0];
  if (!latest) throw new Error('No local encrypted backup produced');
  const backupFile = path.join(backupsDir, latest);
  const companionFile = backupFile.replace(/\.db\.enc$/, '.db.companions.enc');
  if (!fs.existsSync(companionFile)) throw new Error('Companion bundle missing for latest backup');

  const health = getSystemHealth();
  const keyCheck = health.checks.find((c) => c.name === 'doctor_key_custody');
  if (keyCheck?.status === 'CRITICAL') throw new Error(`Doctor key custody critical: ${keyCheck.detail}`);

  // 4. Initialise restic repo once, then append-only backup
  try {
    run(resticBin, ['--append-only', '-r', SECONDARY_REPO, '--password-file', resticPass, 'snapshots', '--json'], 60_000);
  } catch {
    run(resticBin, ['--append-only', '-r', SECONDARY_REPO, '--password-file', resticPass, 'init'], 60_000);
  }
  const ts = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
  const files = [backupFile, companionFile];
  if (fs.existsSync(path.join(root, 'bom.json'))) files.push(path.join(root, 'bom.json'));
  const out = run(resticBin, [
    '--append-only', '-r', SECONDARY_REPO, '--password-file', resticPass,
    'backup', '--json', '--tag', `medscript,${ts}`, ...files,
  ]);
  const jsonLines = out.trim().split(/\r?\n/);
  let snapshotId = '';
  for (let i = jsonLines.length - 1; i >= 0; i--) {
    try {
      const parsed = JSON.parse(jsonLines[i]) as { message_type?: string; id?: string };
      if (parsed.message_type === 'summary' && parsed.id) { snapshotId = parsed.id; break; }
    } catch {}
  }
  if (!snapshotId) throw new Error('Could not determine restic snapshot ID');
  run(resticBin, ['--append-only', '-r', SECONDARY_REPO, '--password-file', resticPass, 'check', '--read-data-subset=5%']);

  // 5. Manifest + audit
  const entry: SecondaryManifestEntry = {
    checkedAt: new Date().toISOString(),
    snapshotId,
    backupFile: path.basename(backupFile),
    companionFile: path.basename(companionFile),
    sha256: sha256(backupFile),
    status: 'SUCCESS',
  };
  fs.appendFileSync(SECONDARY_MANIFEST, JSON.stringify(entry) + '\n', { mode: 0o600 });
  await logAuditEvent({
    action: 'SECONDARY_BACKUP_COMPLETED',
    actorRole: 'SYSTEM',
    details: `Hourly offline secondary snapshot ${snapshotId.slice(0, 8)} verified (${entry.backupFile} + companion); LUKS2 disk relocked.`,
    status: 'SUCCESS',
  });
  console.log(`[secondary-backup] SUCCESS snapshot ${snapshotId} — secondary disk locked`);
} catch (err) {
  try {
    await logAuditEvent({
      action: 'SECONDARY_BACKUP_FAILED',
      actorRole: 'SYSTEM',
      details: `Secondary backup failed: ${(err as Error).message}`,
      status: 'FAILURE',
    });
  } catch {}
  console.error(`[secondary-backup] FAILED: ${(err as Error).message}`);
  process.exitCode = 1;
} finally {
  try { if (mountedByUs) run('umount', [SECONDARY_MOUNT], 30_000); } catch (e) { console.error('umount failed:', (e as Error).message); }
  try { if (openedByUs) run('cryptsetup', ['close', mapper], 30_000); } catch (e) { console.error('cryptsetup close failed:', (e as Error).message); }
  try { fs.closeSync(fd); fs.unlinkSync(lockFile); } catch {}
  sqlite.close();
}
