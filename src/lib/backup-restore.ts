/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>
 * SPDX-License-Identifier: Apache-2.0
 * See LICENSE at project root for full terms.
 */
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import {
  classifyBackups,
  encryptPlaintextBackups,
  shredFile,
} from './backup-inventory';
import { decryptBufferAesGcm } from './crypto-storage';
import {
  OffsiteManifest,
  stageOffsiteBackup,
  verifyOffsiteBackup,
} from './offsite-backups';
import { verifyAuditTriggers } from './schema-integrity';

const SQLITE_HEADER = Buffer.from('SQLite format 3\0');

export interface SqliteIntegritySummary {
  ok: boolean;
  integrityResult: string;
  foreignKeyViolations: number;
  tableCount: number;
}

export interface RestoreBackupOptions {
  backupFile: string;
  targetDbPath: string;
  passphrase?: string;
  candidatePassphrases?: string[];
  manifestFile?: string;
  offsiteKey?: string;
  createPreRestoreBackup?: boolean;
}

export interface RestoreBackupResult {
  restoredFrom: string;
  targetDbPath: string;
  encrypted: boolean;
  manifestVerified: boolean;
  preRestoreBackupPath?: string;
  bytes: number;
  integrity: SqliteIntegritySummary;
}

export interface BackupRestoreDrillOptions {
  sourceDbPath: string;
  backupPassphrase: string;
  offsiteKey: string;
  workspaceDir?: string;
  keepArtifacts?: boolean;
}

export interface BackupRestoreDrillReport {
  passed: boolean;
  durationMs: number;
  sourceBytes: number;
  encryptedBytes: number;
  offsiteSha256: string;
  plaintextSnapshotsRemaining: number;
  tablesChecked: number;
  rowCountParity: boolean;
  auditTriggersValid: boolean | null;
  negativeChecks: {
    wrongPassphraseRejected: boolean;
    tamperedCiphertextRejected: boolean;
    tamperedManifestRejected: boolean;
  };
  integrity: SqliteIntegritySummary;
}

export function isSqliteBuffer(buffer: Buffer): boolean {
  return buffer.length >= SQLITE_HEADER.length && buffer.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER);
}

export function verifySqliteIntegrity(dbPath: string): SqliteIntegritySummary {
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  try {
    const integrityRows = db.pragma('integrity_check') as Array<{ integrity_check?: string }>;
    const integrityResult = integrityRows[0]?.integrity_check ?? 'unknown';
    const fkRows = db.pragma('foreign_key_check') as unknown[];
    const tableRow = db
      .prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .get() as { count: number };
    const tableCount = Number(tableRow?.count ?? 0);
    return {
      ok: integrityResult === 'ok' && fkRows.length === 0 && tableCount > 0,
      integrityResult,
      foreignKeyViolations: fkRows.length,
      tableCount,
    };
  } finally {
    db.close();
  }
}

export function collectTableRowCounts(dbPath: string): Record<string, number> {
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  try {
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all() as Array<{ name: string }>;
    const counts: Record<string, number> = {};
    for (const { name } of tables) {
      if (!/^[a-zA-Z0-9_]+$/.test(name)) continue;
      const row = db.prepare(`SELECT COUNT(*) AS count FROM "${name}"`).get() as { count: number };
      counts[name] = Number(row?.count ?? 0);
    }
    return counts;
  } finally {
    db.close();
  }
}

function decryptOrExtractSqlite(
  backupFile: string,
  passphrases: string[]
): { sqliteBytes: Buffer; encrypted: boolean } {
  const raw = fs.readFileSync(backupFile);
  if (isSqliteBuffer(raw)) {
    return { sqliteBytes: raw, encrypted: false };
  }

  const validPassphrases = passphrases.map((p) => p.trim()).filter((p) => p.length >= 16);
  if (validPassphrases.length === 0) {
    throw new Error('RESTORE_PASSPHRASE_REQUIRED');
  }

  for (const passphrase of validPassphrases) {
    try {
      const decrypted = decryptBufferAesGcm(raw, passphrase);
      if (isSqliteBuffer(decrypted)) {
        return { sqliteBytes: decrypted, encrypted: true };
      }
    } catch {
      // Try next candidate key if multiple domains are configured
    }
  }

  throw new Error('RESTORE_DECRYPTION_OR_FORMAT_FAILED');
}

function safePreRestoreSnapshot(targetDbPath: string): string {
  const backupPath = `${targetDbPath}.pre-restore-${Date.now()}.bak`;
  try {
    const existing = new Database(targetDbPath, { readonly: true, fileMustExist: true });
    try {
      existing.pragma('wal_checkpoint(PASSIVE)');
    } catch {
      // Ignore checkpoint failure on read-only or corrupted file
    } finally {
      existing.close();
    }
  } catch {
    // Target may be corrupted during disaster recovery; preserve raw bytes below
  }
  fs.copyFileSync(targetDbPath, backupPath);
  try {
    fs.chmodSync(backupPath, 0o600);
  } catch {
    // Ignore on non-POSIX filesystems
  }
  return backupPath;
}

/**
 * Verifies, optionally decrypts, integrity-checks, and restores a SQLite backup
 * snapshot to targetDbPath without exposing unverified data to the target.
 */
export function restoreBackupToDatabase(options: RestoreBackupOptions): RestoreBackupResult {
  const {
    backupFile,
    targetDbPath,
    passphrase,
    candidatePassphrases = [],
    manifestFile,
    offsiteKey,
    createPreRestoreBackup = true,
  } = options;

  if (!fs.existsSync(backupFile)) {
    throw new Error('RESTORE_SOURCE_NOT_FOUND');
  }

  let manifestVerified = false;
  const resolvedManifest = manifestFile || `${backupFile}.manifest.json`;
  if (manifestFile || (offsiteKey && fs.existsSync(resolvedManifest))) {
    if (!offsiteKey) {
      throw new Error('OFFSITE_KEY_REQUIRED_FOR_MANIFEST');
    }
    if (!fs.existsSync(resolvedManifest)) {
      throw new Error('OFFSITE_MANIFEST_NOT_FOUND');
    }
    const manifest = JSON.parse(fs.readFileSync(resolvedManifest, 'utf8')) as OffsiteManifest;
    if (!verifyOffsiteBackup(manifest, offsiteKey, path.dirname(backupFile))) {
      throw new Error('OFFSITE_MANIFEST_VERIFICATION_FAILED');
    }
    manifestVerified = true;
  }

  const keys = passphrase ? [passphrase, ...candidatePassphrases] : candidatePassphrases;
  const { sqliteBytes, encrypted } = decryptOrExtractSqlite(backupFile, keys);

  const targetDir = path.dirname(targetDbPath);
  fs.mkdirSync(targetDir, { recursive: true, mode: 0o700 });
  const stagedPath = path.join(
    targetDir,
    `${path.basename(targetDbPath)}.restore-stage-${process.pid}-${Date.now()}.db`
  );

  try {
    fs.writeFileSync(stagedPath, sqliteBytes, { mode: 0o600 });
    const stagedIntegrity = verifySqliteIntegrity(stagedPath);
    if (!stagedIntegrity.ok) {
      throw new Error(
        `RESTORE_STAGED_INTEGRITY_FAILED:${stagedIntegrity.integrityResult}:fk=${stagedIntegrity.foreignKeyViolations}`
      );
    }

    let preRestoreBackupPath: string | undefined;
    if (createPreRestoreBackup && fs.existsSync(targetDbPath)) {
      preRestoreBackupPath = safePreRestoreSnapshot(targetDbPath);
    }

    for (const suffix of ['-wal', '-shm']) {
      const sidecar = `${targetDbPath}${suffix}`;
      if (fs.existsSync(sidecar)) fs.unlinkSync(sidecar);
    }

    fs.renameSync(stagedPath, targetDbPath);
    try {
      fs.chmodSync(targetDbPath, 0o600);
    } catch {
      // Ignore on non-POSIX filesystems
    }

    const postIntegrity = verifySqliteIntegrity(targetDbPath);
    if (!postIntegrity.ok) {
      throw new Error(`RESTORE_POST_VERIFY_FAILED:${postIntegrity.integrityResult}`);
    }

    return {
      restoredFrom: backupFile,
      targetDbPath,
      encrypted,
      manifestVerified,
      preRestoreBackupPath,
      bytes: sqliteBytes.length,
      integrity: postIntegrity,
    };
  } finally {
    if (fs.existsSync(stagedPath)) {
      shredFile(stagedPath);
    }
  }
}

async function expectRejection(fn: () => void): Promise<boolean> {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
}

/**
 * Executes an isolated end-to-end backup, encryption, shredding, off-site staging,
 * tamper rejection, disaster simulation, restore, and integrity parity drill.
 */
export async function runBackupRestoreDrill(
  options: BackupRestoreDrillOptions
): Promise<BackupRestoreDrillReport> {
  const startedAt = Date.now();
  const { sourceDbPath, backupPassphrase, offsiteKey, keepArtifacts = false } = options;

  if (!fs.existsSync(sourceDbPath)) {
    throw new Error(`DRILL_SOURCE_DB_NOT_FOUND:${sourceDbPath}`);
  }
  if (!backupPassphrase || backupPassphrase.length < 16) {
    throw new Error('DRILL_BACKUP_PASSPHRASE_INVALID');
  }
  if (!offsiteKey || offsiteKey.length < 16) {
    throw new Error('DRILL_OFFSITE_KEY_INVALID');
  }

  const root = options.workspaceDir || fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-drill-'));
  const backupsDir = path.join(root, 'backups');
  const offsiteDir = path.join(root, 'offsite');
  const liveSimDb = path.join(root, 'live-sim.db');
  const targetDb = path.join(root, 'restored-target.db');

  try {
    fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
    fs.mkdirSync(offsiteDir, { recursive: true, mode: 0o700 });

    // 1. Atomic clone of source DB so live/staging DB is never mutated
    const sourceDb = new Database(sourceDbPath, { readonly: true, fileMustExist: true });
    try {
      await sourceDb.backup(liveSimDb);
    } finally {
      sourceDb.close();
    }
    fs.chmodSync(liveSimDb, 0o600);

    const baselineCounts = collectTableRowCounts(liveSimDb);
    const sourceBytes = fs.statSync(liveSimDb).size;

    // 2. Atomic backup snapshot -> AES-256-GCM encryption -> plaintext shredding
    const plaintextSnapshot = path.join(backupsDir, 'medscript-backup-drill.db');
    const simDb = new Database(liveSimDb, { readonly: true, fileMustExist: true });
    try {
      await simDb.backup(plaintextSnapshot);
    } finally {
      simDb.close();
    }
    const encSummary = encryptPlaintextBackups(backupsDir, backupPassphrase);
    if (encSummary.encrypted !== 1 || encSummary.shredded !== 1 || encSummary.verified !== 1) {
      throw new Error('DRILL_ENCRYPTION_STEP_FAILED');
    }

    const plaintextSnapshotsRemaining = classifyBackups(backupsDir).filter(
      (entry) => entry.plaintextDatabase
    ).length;
    const encryptedFile = `${plaintextSnapshot}.enc`;
    const encryptedBytes = fs.statSync(encryptedFile).size;

    // 3. Stage signed off-site backup artifact + manifest
    const manifest = stageOffsiteBackup(encryptedFile, offsiteDir, offsiteKey);
    const offsiteBackupFile = path.join(offsiteDir, manifest.filename);
    const offsiteManifestFile = `${offsiteBackupFile}.manifest.json`;

    // 4. Negative security checks (wrong key, tampered ciphertext, tampered manifest)
    const wrongPassphraseRejected = await expectRejection(() =>
      restoreBackupToDatabase({
        backupFile: offsiteBackupFile,
        targetDbPath: path.join(root, 'neg-wrong-key.db'),
        passphrase: crypto.randomBytes(24).toString('hex'),
        manifestFile: offsiteManifestFile,
        offsiteKey,
        createPreRestoreBackup: false,
      })
    );

    const tamperedEncCopy = path.join(root, 'tampered.db.enc');
    const encBuf = Buffer.from(fs.readFileSync(encryptedFile));
    encBuf[encBuf.length - 1] ^= 0xff;
    fs.writeFileSync(tamperedEncCopy, encBuf, { mode: 0o600 });
    const tamperedCiphertextRejected = await expectRejection(() =>
      restoreBackupToDatabase({
        backupFile: tamperedEncCopy,
        targetDbPath: path.join(root, 'neg-tampered-cipher.db'),
        passphrase: backupPassphrase,
        createPreRestoreBackup: false,
      })
    );

    const tamperedManifestCopy = path.join(root, 'tampered.manifest.json');
    fs.writeFileSync(
      tamperedManifestCopy,
      JSON.stringify({ ...manifest, bytes: manifest.bytes + 1 }, null, 2)
    );
    const tamperedManifestRejected = await expectRejection(() =>
      restoreBackupToDatabase({
        backupFile: offsiteBackupFile,
        targetDbPath: path.join(root, 'neg-tampered-manifest.db'),
        passphrase: backupPassphrase,
        manifestFile: tamperedManifestCopy,
        offsiteKey,
        createPreRestoreBackup: false,
      })
    );

    // 5. Simulate disaster / corruption on target DB + stale WAL/SHM sidecars
    fs.writeFileSync(targetDb, 'CORRUPTED_STORAGE_SIMULATION', { mode: 0o600 });
    fs.writeFileSync(`${targetDb}-wal`, 'stale-wal');
    fs.writeFileSync(`${targetDb}-shm`, 'stale-shm');

    // 6. Execute full restore from signed off-site encrypted backup
    const restoreResult = restoreBackupToDatabase({
      backupFile: offsiteBackupFile,
      targetDbPath: targetDb,
      passphrase: backupPassphrase,
      manifestFile: offsiteManifestFile,
      offsiteKey,
      createPreRestoreBackup: true,
    });

    // 7. Verify row-count parity and audit trigger immutability
    const restoredCounts = collectTableRowCounts(targetDb);
    const baselineKeys = Object.keys(baselineCounts).sort();
    const restoredKeys = Object.keys(restoredCounts).sort();
    const rowCountParity =
      baselineKeys.length === restoredKeys.length &&
      baselineKeys.every((key, idx) => key === restoredKeys[idx] && baselineCounts[key] === restoredCounts[key]);

    let auditTriggersValid: boolean | null = null;
    if (Object.prototype.hasOwnProperty.call(restoredCounts, 'audit_logs')) {
      const checkDb = new Database(targetDb, { readonly: true, fileMustExist: true });
      try {
        auditTriggersValid = verifyAuditTriggers(checkDb).valid;
      } finally {
        checkDb.close();
      }
    }

    const negativeChecks = {
      wrongPassphraseRejected,
      tamperedCiphertextRejected,
      tamperedManifestRejected,
    };

    const passed =
      restoreResult.encrypted &&
      restoreResult.manifestVerified &&
      Boolean(restoreResult.preRestoreBackupPath && fs.existsSync(restoreResult.preRestoreBackupPath)) &&
      restoreResult.integrity.ok &&
      plaintextSnapshotsRemaining === 0 &&
      rowCountParity &&
      auditTriggersValid !== false &&
      wrongPassphraseRejected &&
      tamperedCiphertextRejected &&
      tamperedManifestRejected;

    return {
      passed,
      durationMs: Date.now() - startedAt,
      sourceBytes,
      encryptedBytes,
      offsiteSha256: manifest.sha256,
      plaintextSnapshotsRemaining,
      tablesChecked: baselineKeys.length,
      rowCountParity,
      auditTriggersValid,
      negativeChecks,
      integrity: restoreResult.integrity,
    };
  } finally {
    if (!keepArtifacts && !options.workspaceDir) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
}
