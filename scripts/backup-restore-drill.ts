import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { runBackupRestoreDrill } from '../src/lib/backup-restore';

function argValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
}

function resolveSourceDb(): string {
  const explicit = argValue('--source') || process.env.DATABASE_PATH;
  if (explicit) return path.resolve(explicit);
  const staging = path.join(process.cwd(), '.staging', 'sqlite.db');
  if (fs.existsSync(staging)) return staging;
  return path.join(process.cwd(), 'sqlite.db');
}

async function main(): Promise<void> {
  const sourceDbPath = resolveSourceDb();
  const backupPassphrase =
    process.env.MEDSCRIPT_DRILL_BACKUP_KEY?.trim() || crypto.randomBytes(32).toString('hex');
  const offsiteKey =
    process.env.MEDSCRIPT_DRILL_OFFSITE_KEY?.trim() || crypto.randomBytes(32).toString('hex');

  console.log('--- MedScript OPD Isolated Backup & Restore Drill ---');
  console.log(`Source Database (read-only clone): ${sourceDbPath}`);

  const report = await runBackupRestoreDrill({
    sourceDbPath,
    backupPassphrase,
    offsiteKey,
  });

  console.log(`Drill Passed:                  ${report.passed}`);
  console.log(`RTO Duration:                  ${report.durationMs} ms`);
  console.log(`Source / Encrypted Bytes:      ${report.sourceBytes} / ${report.encryptedBytes}`);
  console.log(`Off-Site SHA-256:              ${report.offsiteSha256}`);
  console.log(`Plaintext Snapshots Remaining: ${report.plaintextSnapshotsRemaining}`);
  console.log(`Tables Verified:               ${report.tablesChecked} (row parity: ${report.rowCountParity})`);
  console.log(`Integrity / FK Violations:     ${report.integrity.integrityResult} / ${report.integrity.foreignKeyViolations}`);
  console.log(`Audit Triggers Valid:          ${report.auditTriggersValid === null ? 'n/a' : report.auditTriggersValid}`);
  console.log(
    `Tamper Rejections:             wrongKey=${report.negativeChecks.wrongPassphraseRejected}, ` +
      `tamperedCiphertext=${report.negativeChecks.tamperedCiphertextRejected}, ` +
      `tamperedManifest=${report.negativeChecks.tamperedManifestRejected}`
  );

  if (!report.passed) {
    console.error('BACKUP/RESTORE DRILL FAILED');
    process.exit(1);
  }
  console.log('BACKUP/RESTORE DRILL PASSED');
}

main().catch((err) => {
  console.error('BACKUP/RESTORE DRILL ERROR:', err);
  process.exit(1);
});
