import fs from 'fs';
import path from 'path';
import { restoreBackupToDatabase } from '../src/lib/backup-restore';
import { readExternalKey } from '../src/lib/external-kms';
import { getBackupArchiveKey } from '../src/lib/key-domains';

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
const force = process.argv.includes('--force');

if (!backupArg || !targetArg) {
  console.error('USAGE: backups:restore -- --backup <file> --target <dbPath> [--manifest <file>] [--force]');
  process.exit(1);
}

const backupFile = path.resolve(backupArg);
const targetDbPath = path.resolve(targetArg);
const manifestFile = manifestArg ? path.resolve(manifestArg) : undefined;

if (fs.existsSync(targetDbPath) && !force) {
  console.error(`Refusing to overwrite existing target database without --force: ${targetDbPath}`);
  process.exit(1);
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
