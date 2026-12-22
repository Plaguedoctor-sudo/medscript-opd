import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  collectTableRowCounts,
  restoreBackupToDatabase,
  runBackupRestoreDrill,
  verifySqliteIntegrity,
} from '@/lib/backup-restore';
import { decryptPhi, encryptBufferAesGcm, encryptPhiV2 } from '@/lib/crypto-storage';

let tempRoot: string;

function randomKey(): string {
  return crypto.randomBytes(32).toString('hex');
}

function createSampleClinicalDb(dbPath: string, phiKey: string): void {
  const db = new Database(dbPath);
  try {
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.exec(`
      CREATE TABLE patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL
      );
      CREATE TABLE prescriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL REFERENCES patients(id),
        diagnosis TEXT NOT NULL
      );
      CREATE TABLE audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        action TEXT NOT NULL
      );
      CREATE TRIGGER prevent_audit_log_delete
      BEFORE DELETE ON audit_logs
      BEGIN
        SELECT RAISE(FAIL, 'immutable');
      END;
      CREATE TRIGGER prevent_audit_log_update
      BEFORE UPDATE ON audit_logs
      BEGIN
        SELECT RAISE(FAIL, 'immutable');
      END;
    `);
    const encryptedPhone = encryptPhiV2('+919876543210', phiKey);
    const info = db
      .prepare('INSERT INTO patients (name, phone) VALUES (?, ?)')
      .run('Drill Patient', encryptedPhone);
    db.prepare('INSERT INTO prescriptions (patient_id, diagnosis) VALUES (?, ?)').run(
      info.lastInsertRowid,
      'Essential Hypertension'
    );
    db.prepare('INSERT INTO audit_logs (action) VALUES (?)').run('DRILL_SEEDED');
    db.pragma('wal_checkpoint(TRUNCATE)');
  } finally {
    db.close();
  }
}

describe('backup and restore drill', () => {
  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-drill-test-'));
  });

  afterEach(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('executes full backup, encryption, shredding, off-site staging, tamper checks, and restore on a relational DB with PHI and audit triggers', async () => {
    const phiKey = randomKey();
    const backupKey = randomKey();
    const offsiteKey = randomKey();
    const sourceDb = path.join(tempRoot, 'source.db');
    createSampleClinicalDb(sourceDb, phiKey);

    const workspace = path.join(tempRoot, 'workspace');
    const report = await runBackupRestoreDrill({
      sourceDbPath: sourceDb,
      backupPassphrase: backupKey,
      offsiteKey,
      workspaceDir: workspace,
      keepArtifacts: true,
    });

    expect(report.passed).toBe(true);
    expect(report.plaintextSnapshotsRemaining).toBe(0);
    expect(report.rowCountParity).toBe(true);
    expect(report.auditTriggersValid).toBe(true);
    expect(report.integrity.ok).toBe(true);
    expect(report.integrity.foreignKeyViolations).toBe(0);
    expect(report.negativeChecks).toEqual({
      wrongPassphraseRejected: true,
      tamperedCiphertextRejected: true,
      tamperedManifestRejected: true,
    });

    // Verify encrypted PHI survives restore and decrypts cleanly
    const restoredDb = new Database(path.join(workspace, 'restored-target.db'), { readonly: true });
    try {
      const row = restoredDb
        .prepare('SELECT name, phone FROM patients LIMIT 1')
        .get() as { name: string; phone: string };
      expect(row.name).toBe('Drill Patient');
      expect(row.phone.startsWith('enc:v2:')).toBe(true);
      expect(decryptPhi(row.phone, phiKey)).toBe('+919876543210');
    } finally {
      restoredDb.close();
    }
  });

  it('executes full backup/restore drill against the staging application database when available', async () => {
    const stagingDb = process.env.DATABASE_PATH || path.join(process.cwd(), '.staging', 'sqlite.db');
    expect(fs.existsSync(stagingDb)).toBe(true);

    const report = await runBackupRestoreDrill({
      sourceDbPath: stagingDb,
      backupPassphrase: randomKey(),
      offsiteKey: randomKey(),
    });

    expect(report.passed).toBe(true);
    expect(report.tablesChecked).toBeGreaterThan(5);
    expect(report.rowCountParity).toBe(true);
    expect(report.integrity.ok).toBe(true);
    expect(report.integrity.foreignKeyViolations).toBe(0);
    expect(report.auditTriggersValid).toBe(true);
  });

  it('rejects corrupt SQLite payloads before overwriting the target database', () => {
    const targetDb = path.join(tempRoot, 'live.db');
    const phiKey = randomKey();
    createSampleClinicalDb(targetDb, phiKey);
    const originalCounts = collectTableRowCounts(targetDb);

    const corruptBackup = path.join(tempRoot, 'corrupt.db.enc');
    fs.writeFileSync(
      corruptBackup,
      encryptBufferAesGcm(Buffer.from('NOT_A_VALID_SQLITE_HEADER_PAYLOAD'), randomKey())
    );

    expect(() =>
      restoreBackupToDatabase({
        backupFile: corruptBackup,
        targetDbPath: targetDb,
        passphrase: randomKey(),
      })
    ).toThrow();

    expect(verifySqliteIntegrity(targetDb).ok).toBe(true);
    expect(collectTableRowCounts(targetDb)).toEqual(originalCounts);
  });
});
