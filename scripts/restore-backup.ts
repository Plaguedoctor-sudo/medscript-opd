import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { restoreBackupToDatabase } from '../src/lib/backup-restore';
import { readExternalKey } from '../src/lib/external-kms';
import { getBackupArchiveKey } from '../src/lib/key-domains';
import { SECONDARY_MOUNT, SECONDARY_REPO, readSecondaryManifest } from '../src/lib/safety/secondary-storage';

function argValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
}

const backupArg = argValue('--backup');
const targetArg = argValue('--target');
const manifestArg = argValue('--manifest');
let companionArg = argValue('--companion');
const secondarySnapshot = argValue('--from-secondary');
const force = process.argv.includes('--force');
let restoreCompanion = process.argv.includes('--restore-companion');

if (!targetArg || (!backupArg && !secondarySnapshot)) {
  console.error('USAGE: backups:restore -- (--backup <file> | --from-secondary <snapshot-id>) --target <dbPath> [--manifest <file>] [--companion <file>] [--restore-companion] [--force]');
  process.exit(1);
}

function extractFromSecondary(snapshotId: string): { backupFile: string; cleanup: () => void } {
  const entry = readSecondaryManifest().find((e) => e.snapshotId === snapshotId || e.snapshotId.startsWith(snapshotId));
  if (!entry) throw new Error(`Snapshot ${snapshotId} not found in verified secondary manifest`);
  const device = process.env.MEDSCRIPT_SECONDARY_DEVICE || '/dev/disk/by-label/MEDSCRIPT-SEC';
  const mapper = process.env.MEDSCRIPT_SECONDARY_MAPPER || 'medscript-secondary';
  const luksKey = process.env.MEDSCRIPT_SECONDARY_LUKS_KEY || '/etc/medscript/secondary-luks.key';
  const resticPass = process.env.MEDSCRIPT_RESTIC_PASSWORD_FILE || '/etc/medscript/restic-pass';
  const resticBin = process.env.MEDSCRIPT_RESTIC_BIN || 'restic';
  let mounted = false;
  let opened = false;
  try {
    if (!fs.existsSync(SECONDARY_MOUNT) || fs.readdirSync(SECONDARY_MOUNT).length === 0) {
      execFileSync('cryptsetup', ['open', device, mapper, '--key-file', luksKey], { stdio: 'inherit' });
      opened = true;
      execFileSync('mount', ['-o', 'nodev,noexec,nosuid,ro', `/dev/mapper/${mapper}`, SECONDARY_MOUNT], { stdio: 'inherit' });
      mounted = true;
    }
    const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-secondary-restore-'));
    const backupOut = path.join(staging, entry.backupFile);
    const companionOut = path.join(staging, entry.companionFile);
    for (const [remoteName, dest] of [[entry.backupFile, backupOut], [entry.companionFile, companionOut]] as const) {
      const data = execFileSync(resticBin, ['--append-only', '-r', SECONDARY_REPO, '--password-file', resticPass, 'dump', snapshotId, remoteName], { maxBuffer: 64 * 1024 * 1024 });
      fs.writeFileSync(dest, data, { mode: 0o600 });
    }
    const actualSha = crypto.createHash('sha256').update(fs.readFileSync(backupOut)).digest('hex');
    if (actualSha !== entry.sha256) throw new Error('Secondary snapshot SHA-256 mismatch');
    companionArg = companionOut;
    restoreCompanion = true;
    console.log(`Extracted verified secondary snapshot ${snapshotId.slice(0, 8)} (SHA-256 matched)`);
    return {
      backupFile: backupOut,
      cleanup: () => {
        fs.rmSync(staging, { recursive: true, force: true });
        if (mounted) execFileSync('umount', [SECONDARY_MOUNT], { stdio: 'ignore' });
        if (opened) execFileSync('cryptsetup', ['close', mapper], { stdio: 'ignore' });
      },
    };
  } catch (err) {
    if (mounted) execFileSync('umount', [SECONDARY_MOUNT], { stdio: 'ignore' });
    if (opened) execFileSync('cryptsetup', ['close', mapper], { stdio: 'ignore' });
    throw err;
  }
}

const extracted = secondarySnapshot ? extractFromSecondary(secondarySnapshot) : null;
if (extracted) process.on('exit', () => extracted.cleanup());
const backupFile = extracted ? extracted.backupFile : path.resolve(backupArg!);
const targetDbPath = path.resolve(targetArg);
const manifestFile = manifestArg ? path.resolve(manifestArg) : undefined;

if (fs.existsSync(targetDbPath) && !force) {
  console.error(`Refusing to overwrite existing target database without --force: ${targetDbPath}`);
  process.exit(1);
}

function decryptCompanionBundle(file: string, passphrases: string[]): Array<{ name: string; data: string }> {
  const raw = fs.readFileSync(file);
  if (raw.length < 44) throw new Error('Companion bundle is truncated');
  const salt = raw.subarray(0, 16);
  const iv = raw.subarray(16, 28);
  const tag = raw.subarray(28, 44);
  const ciphertext = raw.subarray(44);
  for (const passphrase of passphrases) {
    try {
      const key = crypto.scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 });
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      const parsed = JSON.parse(plain.toString('utf8')) as { files?: Array<{ name: string; data: string }> };
      if (!Array.isArray(parsed.files)) throw new Error('Companion bundle missing files list');
      return parsed.files;
    } catch {
      // Try next candidate key
    }
  }
  throw new Error('Could not decrypt companion bundle with any configured key');
}

const candidatePassphrases: string[] = [];
if (process.env.MEDSCRIPT_BACKUP_KEY?.trim()) {
  candidatePassphrases.push(process.env.MEDSCRIPT_BACKUP_KEY.trim());
}
if (process.env.BACKUP_ENCRYPTION_KEY?.trim()) {
  candidatePassphrases.push(process.env.BACKUP_ENCRYPTION_KEY.trim());
}
try {
  candidatePassphrases.push(getBackupArchiveKey());
} catch {
  // External KMS unavailable
}
try {
  candidatePassphrases.push(readExternalKey());
} catch {
  // External KMS unavailable; plaintext restore or env key still supported
}

let offsiteKey = process.env.MEDSCRIPT_OFFSITE_KEY?.trim();
if (!offsiteKey) {
  try {
    offsiteKey = readExternalKey();
  } catch {
    offsiteKey = undefined;
  }
}

const result = restoreBackupToDatabase({
  backupFile,
  targetDbPath,
  candidatePassphrases,
  manifestFile,
  offsiteKey,
  createPreRestoreBackup: true,
});

console.log(`RESTORE PASSED: ${result.restoredFrom} -> ${result.targetDbPath}`);
console.log(
  `Encrypted=${result.encrypted}, ManifestVerified=${result.manifestVerified}, ` +
    `Integrity=${result.integrity.integrityResult}, FKViolations=${result.integrity.foreignKeyViolations}, ` +
    `Tables=${result.integrity.tableCount}`
);
if (result.preRestoreBackupPath) {
  console.log(`Pre-restore safety copy: ${result.preRestoreBackupPath}`);
}

const companionFile = companionArg
  ? path.resolve(companionArg)
  : backupFile.replace(/\.db\.enc$/, '.db.companions.enc');

if (restoreCompanion) {
  if (!fs.existsSync(companionFile)) {
    console.error(`Companion bundle not found: ${companionFile}`);
    process.exit(1);
  }
  const files = decryptCompanionBundle(companionFile, candidatePassphrases);
  const targetDir = path.dirname(targetDbPath);
  const keyDir = process.env.MEDSCRIPT_DOCTOR_KEY_DIR
    ? path.resolve(process.env.MEDSCRIPT_DOCTOR_KEY_DIR)
    : path.resolve(targetDir) === process.cwd()
      ? path.resolve(process.cwd(), 'security', 'doctor-keys')
      : path.join(targetDir, 'doctor-keys');

  for (const entry of files) {
    const base = path.basename(entry.name);
    if (!/^[A-Za-z0-9_.-]+$/.test(base) || base.includes('..')) {
      throw new Error(`Invalid companion file name: ${entry.name}`);
    }
    const dest = entry.name.startsWith('doctor-keys/') ? path.join(keyDir, base) : path.join(targetDir, base);
    if (fs.existsSync(dest) && !force) {
      console.error(`Refusing to overwrite existing companion file without --force: ${dest}`);
      process.exit(1);
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
    fs.writeFileSync(dest, Buffer.from(entry.data, 'base64'), { mode: 0o600 });
  }
  console.log(`COMPANION RESTORED: ${files.length} file(s) from ${path.basename(companionFile)}`);
  console.log(`Verify key/DB consistency: DATABASE_PATH=${targetDbPath} MEDSCRIPT_DOCTOR_KEY_DIR=${keyDir} npx tsx scripts/doctor-key-audit.ts`);
} else if (fs.existsSync(companionFile)) {
  console.warn(
    `NOTE: companion bundle exists (${path.basename(companionFile)}). ` +
    'Re-run with --restore-companion to restore doctor keys and compartment DBs from the same snapshot.'
  );
}
