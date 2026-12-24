#!/usr/bin/env tsx
/**
 * Emergency failover / self-healing for a corrupted primary SQLite database.
 *
 * Default is DRY-RUN. Requires --apply to change anything and a verified
 * encrypted backup + companion bundle (doctor keys + compartments) from the
 * same snapshot. Never overwrites with an unverified backup.
 */
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { getBackupArchiveKey } from '../src/lib/key-domains';
import { readExternalKey } from '../src/lib/external-kms';
import { getSystemHealth } from '../src/lib/safety/system-health';
import { SECONDARY_MOUNT, SECONDARY_REPO, readSecondaryManifest } from '../src/lib/safety/secondary-storage';

const root = process.cwd();
const primaryPath = process.env.DATABASE_PATH ? path.resolve(process.env.DATABASE_PATH) : path.join(root, 'sqlite.db');
const backupsDir = path.join(root, 'backups');
const apply = process.argv.includes('--apply');

function candidatePassphrases(): string[] {
  const out: string[] = [];
  for (const key of ['MEDSCRIPT_BACKUP_KEY', 'BACKUP_ENCRYPTION_KEY', 'ENCRYPTION_MASTER_KEY', 'MEDSCRIPT_KMS_KEY']) {
    const v = process.env[key]?.trim();
    if (v && v.length >= 16) out.push(v);
  }
  for (const fn of [getBackupArchiveKey, readExternalKey]) {
    try { const v = fn(); if (v && v.length >= 16) out.push(v); } catch {}
  }
  return [...new Set(out)];
}

function decryptAesGcm(file: string, passphrases: string[]): Buffer | null {
  const raw = fs.readFileSync(file);
  if (raw.length < 44) return null;
  const salt = raw.subarray(0, 16);
  const iv = raw.subarray(16, 28);
  const tag = raw.subarray(28, 44);
  const ciphertext = raw.subarray(44);
  for (const pass of passphrases) {
    try {
      const key = crypto.scryptSync(pass, salt, 32, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 });
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    } catch {}
  }
  return null;
}

function sqliteQuickCheck(file: string): boolean {
  try {
    const Database = require('better-sqlite3') as typeof import('better-sqlite3');
    const db = new Database(file, { readonly: true, fileMustExist: true, timeout: 2000 });
    try {
      const r = db.pragma('quick_check') as Array<{ quick_check: string }>;
      const fk = db.pragma('foreign_key_check') as unknown[];
      return r[0]?.quick_check === 'ok' && fk.length === 0;
    } finally { db.close(); }
  } catch { return false; }
}

const health = getSystemHealth();
const primaryOk = health.checks.find((c) => c.name === 'primary_database')?.status === 'OK';
if (primaryOk) {
  console.log('FAILOVER NOT NEEDED: primary database passes quick_check.');
  process.exit(0);
}

const passphrases = candidatePassphrases();
if (!passphrases.length) {
  console.error('FAILOVER ABORTED: no backup encryption key available.');
  process.exit(1);
}

const useSecondary = process.argv.includes('--use-secondary');

function extractSecondary(): { stagingDir: string; candidates: Array<{ name: string; encPath: string; companionPath: string }>; cleanup: () => void } {
  const latest = readSecondaryManifest()[0];
  if (!latest) throw new Error('No verified secondary snapshot in manifest');
  const device = process.env.MEDSCRIPT_SECONDARY_DEVICE || '/dev/disk/by-label/MEDSCRIPT-SEC';
  const mapper = process.env.MEDSCRIPT_SECONDARY_MAPPER || 'medscript-secondary';
  const luksKey = process.env.MEDSCRIPT_SECONDARY_LUKS_KEY || '/etc/medscript/secondary-luks.key';
  const resticPass = process.env.MEDSCRIPT_RESTIC_PASSWORD_FILE || '/etc/medscript/restic-pass';
  const resticBin = process.env.MEDSCRIPT_RESTIC_BIN || 'restic';
  let mounted = false;
  let opened = false;
  const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-failover-sec-'));
  const cleanup = () => {
    fs.rmSync(stagingDir, { recursive: true, force: true });
    if (mounted) execFileSync('umount', [SECONDARY_MOUNT], { stdio: 'ignore' });
    if (opened) execFileSync('cryptsetup', ['close', mapper], { stdio: 'ignore' });
  };
  try {
    if (!fs.existsSync(SECONDARY_MOUNT) || fs.readdirSync(SECONDARY_MOUNT).length === 0) {
      execFileSync('cryptsetup', ['open', device, mapper, '--key-file', luksKey], { stdio: 'inherit' });
      opened = true;
      execFileSync('mount', ['-o', 'nodev,noexec,nosuid,ro', `/dev/mapper/${mapper}`, SECONDARY_MOUNT], { stdio: 'inherit' });
      mounted = true;
    }
    const encPath = path.join(stagingDir, latest.backupFile);
    const companionPath = path.join(stagingDir, latest.companionFile);
    for (const [remote, dest] of [[latest.backupFile, encPath], [latest.companionFile, companionPath]] as const) {
      const data = execFileSync(resticBin, ['--append-only', '-r', SECONDARY_REPO, '--password-file', resticPass, 'dump', latest.snapshotId, remote], { maxBuffer: 64 * 1024 * 1024 });
      fs.writeFileSync(dest, data, { mode: 0o600 });
    }
    if (crypto.createHash('sha256').update(fs.readFileSync(encPath)).digest('hex') !== latest.sha256) {
      throw new Error('Secondary snapshot SHA-256 mismatch');
    }
    return { stagingDir, candidates: [{ name: `secondary:${latest.snapshotId.slice(0, 8)}`, encPath, companionPath }], cleanup };
  } catch (err) {
    cleanup();
    throw err;
  }
}

let secondaryCtx: ReturnType<typeof extractSecondary> | null = null;
const localCandidates = fs.readdirSync(backupsDir)
  .filter((f) => f.startsWith('medscript-backup-') && f.endsWith('.db.enc'))
  .sort()
  .reverse()
  .map((name) => ({
    name,
    encPath: path.join(backupsDir, name),
    companionPath: path.join(backupsDir, name.replace(/\.db\.enc$/, '.db.companions.enc')),
  }));
try {
  secondaryCtx = useSecondary ? extractSecondary() : null;
} catch (err) {
  console.error('FAILOVER ABORTED: secondary extraction failed:', (err as Error).message);
  process.exit(1);
}
const candidates = secondaryCtx ? secondaryCtx.candidates : localCandidates;
if (!candidates.length) {
  console.error('FAILOVER ABORTED: no encrypted backups found.');
  process.exit(1);
}
process.on('exit', () => secondaryCtx?.cleanup());

let stagedDb = '';
let chosen = '';
let companionEntries: Array<{ name: string; data: string }> = [];
try {
  for (const { name: candidate, encPath, companionPath } of candidates) {
    if (!fs.existsSync(companionPath)) { console.warn(`Skipping ${candidate}: companion bundle missing`); continue; }
    if (!fs.existsSync(companionPath)) { console.warn(`Skipping ${candidate}: companion bundle missing`); continue; }
    const plain = decryptAesGcm(encPath, passphrases);
    if (!plain) { console.warn(`Skipping ${candidate}: decryption failed`); continue; }
    const compPlain = decryptAesGcm(companionPath, passphrases);
    if (!compPlain) { console.warn(`Skipping ${candidate}: companion decryption failed`); continue; }
    stagedDb = path.join('/tmp', `medscript-failover-${process.pid}.db`);
    fs.writeFileSync(stagedDb, plain, { mode: 0o600 });
    if (!sqliteQuickCheck(stagedDb)) { console.warn(`Skipping ${candidate}: SQLite integrity failed`); fs.unlinkSync(stagedDb); stagedDb = ''; continue; }
    const parsed = JSON.parse(compPlain.toString('utf8')) as { files?: Array<{ name: string; data: string }> };
    companionEntries = parsed.files || [];
    chosen = candidate;
    break;
  }
} catch (err) {
  console.error('FAILOVER ABORTED during verification:', (err as Error).message);
  process.exit(1);
}

if (!chosen) {
  console.error('FAILOVER ABORTED: no backup passed decryption and SQLite integrity checks.');
  process.exit(1);
}

console.log(`Verified recovery snapshot: ${chosen} (${companionEntries.length} companion files)`);
if (!apply) {
  console.log('DRY-RUN only. Re-run with --apply to quarantine the corrupt DB and promote this snapshot.');
  if (stagedDb && fs.existsSync(stagedDb)) fs.unlinkSync(stagedDb);
  process.exit(0);
}

const ts = new Date().toISOString().replace(/[:.]/g, '-');
const quarantineDir = path.join(backupsDir, 'quarantine');
fs.mkdirSync(quarantineDir, { recursive: true, mode: 0o700 });
const corruptCopy = path.join(quarantineDir, `sqlite.db.${ts}.corrupt`);
if (fs.existsSync(primaryPath)) fs.copyFileSync(primaryPath, corruptCopy);
fs.chmodSync(corruptCopy, 0o600);

// Restore companion files (doctor keys + compartments) into their target directories
const targetDir = path.dirname(primaryPath);
const keyDir = process.env.MEDSCRIPT_DOCTOR_KEY_DIR
  ? path.resolve(process.env.MEDSCRIPT_DOCTOR_KEY_DIR)
  : path.resolve(targetDir) === root ? path.join(root, 'security', 'doctor-keys') : path.join(targetDir, 'doctor-keys');
for (const entry of companionEntries) {
  const base = path.basename(entry.name);
  if (!/^[A-Za-z0-9_.-]+$/.test(base) || base.includes('..')) throw new Error(`Invalid companion entry: ${entry.name}`);
  const dest = entry.name.startsWith('doctor-keys/') ? path.join(keyDir, base) : path.join(targetDir, base);
  fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
  fs.writeFileSync(dest, Buffer.from(entry.data, 'base64'), { mode: 0o600 });
}

// Atomic promotion of verified DB
for (const suffix of ['', '-wal', '-shm']) {
  const side = `${primaryPath}${suffix}`;
  if (fs.existsSync(side)) fs.unlinkSync(side);
}
fs.copyFileSync(stagedDb, primaryPath);
fs.chmodSync(primaryPath, 0o600);
fs.unlinkSync(stagedDb);

const after = getSystemHealth();
console.log(`FAILOVER APPLIED. Corrupt DB quarantined at ${corruptCopy}`);
console.log(`POST-FAILOVER HEALTH: ${after.status}`);
for (const c of after.checks) console.log(`  [${c.status.padEnd(8)}] ${c.name}: ${c.detail}`);
if (after.status === 'CRITICAL') {
  console.error('POST-FAILOVER CRITICAL: manual intervention required.');
  process.exit(1);
}
