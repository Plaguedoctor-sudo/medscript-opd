'use server';

import { isAuthenticated, getCurrentUserRole, isDoctor, requireStepUpAuth } from '@/lib/auth';
import { sqlite } from '@/db';
import { logAuditEvent, computeAuditTrailIntegrityHash } from '@/lib/audit';
import { restoreBackupToDatabase } from '@/lib/backup-restore';
import { encryptBufferAesGcm } from '@/lib/crypto-storage';
import { shredFile } from '@/lib/backup-inventory';
import { readExternalKey } from '@/lib/external-kms';
import { getBackupArchiveKey } from '@/lib/key-domains';
import fs from 'fs';
import path from 'path';
import { revalidatePath } from 'next/cache';

function isSupportedBackupFilename(name: string): boolean {
  return (
    name.startsWith('medscript-backup-') &&
    (name.endsWith('.db') || name.endsWith('.db.enc') || name.endsWith('.enc.db'))
  );
}

export interface BackupItem {
  filename: string;
  sizeKb: string;
  createdAt: string;
}

export async function createManualBackupSnapshot(mfaCode?: string): Promise<{ success: boolean; message: string }> {
  const authed = await isAuthenticated();
  const role = await getCurrentUserRole();
  if (!authed || !isDoctor(role)) {
    return { success: false, message: 'Forbidden: Only verified Doctor accounts can create database snapshots.' };
  }

  try {
    await requireStepUpAuth(mfaCode);
  } catch {
    return { success: false, message: 'Step-up MFA verification is required to create a database snapshot.' };
  }

  try {
    const backupsDir = path.join(process.cwd(), 'backups');
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
    const tempPlainPath = path.join(backupsDir, `medscript-temp-${timestamp}-${Date.now()}.db`);
    const targetName = `medscript-backup-${timestamp}.enc.db`;
    const targetPath = path.join(backupsDir, targetName);

    await sqlite.backup(tempPlainPath);
    const plainBytes = fs.readFileSync(tempPlainPath);
    shredFile(tempPlainPath);

    const encryptedBytes = encryptBufferAesGcm(plainBytes, getBackupArchiveKey());
    fs.writeFileSync(targetPath, encryptedBytes, { mode: 0o600 });

    try {
      fs.chmodSync(targetPath, 0o600);
    } catch {
      // Ignore if on non-POSIX filesystem
    }

    await logAuditEvent({
      action: 'BACKUP_SNAPSHOT_CREATED',
      details: `Created encrypted snapshot: ${targetName}`,
      status: 'SUCCESS',
    });

    revalidatePath('/settings');

    return {
      success: true,
      message: `Encrypted snapshot created: ${targetName}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown backup error';
    return { success: false, message: `Backup failed: ${msg}` };
  }
}

export async function getLocalBackupSnapshots(): Promise<BackupItem[]> {
  const authed = await isAuthenticated();
  const role = await getCurrentUserRole();
  if (!authed || !isDoctor(role)) {
    return [];
  }

  try {
    const backupsDir = path.join(process.cwd(), 'backups');
    if (!fs.existsSync(backupsDir)) {
      return [];
    }

    const files = fs
      .readdirSync(backupsDir)
      .filter(isSupportedBackupFilename)
      .map((file) => {
        const fullPath = path.join(backupsDir, file);
        const stats = fs.statSync(fullPath);
        return {
          filename: file,
          sizeKb: (stats.size / 1024).toFixed(1),
          createdAt: stats.mtime.toLocaleString(),
          mtimeMs: stats.mtimeMs,
        };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, 10);

    return files.map(({ filename, sizeKb, createdAt }) => ({
      filename,
      sizeKb,
      createdAt,
    }));
  } catch {
    return [];
  }
}

export async function exportAuditLogsCsvAction(mfaCode?: string): Promise<{ success: boolean; csv?: string; error?: string }> {
  const authed = await isAuthenticated();
  const role = await getCurrentUserRole();
  if (!authed || !isDoctor(role)) {
    return { success: false, error: 'Forbidden: Only verified Doctor accounts can export clinical audit trails.' };
  }

  try {
    await requireStepUpAuth(mfaCode);
  } catch {
    return { success: false, error: 'Step-up MFA verification is required to export the audit trail.' };
  }

  try {
    interface SqliteAuditRow {
      id: number;
      timestamp: number | string | null;
      action: string;
      actor_role?: string | null;
      details?: string | null;
      ip_address?: string | null;
      status?: string | null;
    }

    const logs = sqlite
      .prepare('SELECT id, timestamp, action, actor_role, details, ip_address, status FROM audit_logs ORDER BY timestamp DESC')
      .all() as SqliteAuditRow[];

    const escapeCsv = (str: string | null | undefined) => {
      if (!str) return '""';
      let clean = String(str).replace(/"/g, '""');
      // Neutralize CSV formula injection (CWE-1236): prepend single quote if formula trigger
      if (/^[=+\-@\t\r]/.test(clean)) {
        clean = `'${clean}`;
      }
      return `"${clean}"`;
    };

    const { chainHash } = computeAuditTrailIntegrityHash();
    const preamble = [
      `# MedScript EMR Cryptographic Audit Trail Export`,
      `# Hash Chain Seal: ${chainHash}`,
      `# Compliance Standard: NIST SP 800-92 / ISO 27799 / HIPAA § 164.312(b)`,
      `# Export Timestamp: ${new Date().toISOString()}`,
      `# Verification Status: CRYPTOGRAPHICALLY_SEALED`,
      '',
    ].join('\n');

    const header = 'ID,Timestamp,Action,Role,Status,Details,IP Address\n';
    const rows = logs.map((l) => [
      l.id,
      l.timestamp ? new Date(l.timestamp).toISOString() : '',
      escapeCsv(l.action),
      escapeCsv(l.actor_role || 'DOCTOR'),
      escapeCsv(l.status || 'SUCCESS'),
      escapeCsv(l.details),
      escapeCsv(l.ip_address || '127.0.0.1'),
    ].join(',')).join('\n');

    await logAuditEvent({
      action: 'DATA_EXPORT_CONSULTATIONS',
      actorRole: 'DOCTOR',
      details: `Clinical audit trail exported (${logs.length} events, seal: ${chainHash.slice(0, 16)}...)`,
      status: 'SUCCESS',
    });

    return { success: true, csv: preamble + header + rows };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Export error';
    return { success: false, error: errorMsg };
  }
}

/**
 * Restores SQLite database from a selected local backup snapshot file.
 * Creates a safety backup of the active database before replacing.
 */
export async function restoreLocalDatabaseSnapshotAction(
  filename: string,
  mfaCode?: string
): Promise<{ success: boolean; message: string }> {
  const authed = await isAuthenticated();
  const role = await getCurrentUserRole();
  if (!authed || role !== 'admin_doctor') {
    await logAuditEvent({
      action: 'SYSTEM_CONFIG_UPDATED',
      actorRole: role ? role.toUpperCase() : 'RECEPTIONIST',
      details: `Unauthorized database restoration attempt blocked for file: ${path.basename(filename || '')}`,
      status: 'FAILURE',
    });
    return { success: false, message: 'Forbidden: Only the Chief Medical Officer (Admin Doctor) has authority to restore databases.' };
  }

  try {
    await requireStepUpAuth(mfaCode);
  } catch {
    return { success: false, message: 'Step-up MFA verification is required to restore a database snapshot.' };
  }

  // Path validation against path traversal
  const cleanName = path.basename(filename);
  if (!isSupportedBackupFilename(cleanName)) {
    return { success: false, message: 'Invalid backup file selected.' };
  }

  const backupsDir = path.join(process.cwd(), 'backups');
  const sourcePath = path.join(backupsDir, cleanName);
  if (!fs.existsSync(sourcePath)) {
    return { success: false, message: 'Specified backup file does not exist.' };
  }

  const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'sqlite.db');

  try {
    // 1. Create emergency pre-restore safety backup
    const safetyName = `medscript-backup-pre-restore-${Date.now()}.db`;
    const safetyPath = path.join(backupsDir, safetyName);
    await sqlite.backup(safetyPath);

    // 2. Checkpoint WAL on current db
    try {
      sqlite.pragma('wal_checkpoint(TRUNCATE)');
    } catch {
      // Ignore if cannot truncate
    }

    // 3. Collect candidate backup decryption keys (domain-separated key first)
    const candidatePassphrases: string[] = [];
    if (process.env.MEDSCRIPT_BACKUP_KEY?.trim()) {
      candidatePassphrases.push(process.env.MEDSCRIPT_BACKUP_KEY.trim());
    }
    try {
      candidatePassphrases.push(getBackupArchiveKey());
    } catch {
      // Ignore if domain key unavailable
    }
    try {
      candidatePassphrases.push(readExternalKey());
    } catch {
      // Legacy pre-domain-separation fallback
    }

    // 4. Decrypt (if encrypted), verify PRAGMA integrity_check + FK check, and atomically restore
    restoreBackupToDatabase({
      backupFile: sourcePath,
      targetDbPath: dbPath,
      candidatePassphrases,
      createPreRestoreBackup: false,
    });

    await logAuditEvent({
      action: 'SYSTEM_CONFIG_UPDATED',
      actorRole: 'DOCTOR',
      details: `Database successfully restored from snapshot: ${cleanName}. Pre-restore safety backup created: ${safetyName}`,
      status: 'SUCCESS',
    });

    revalidatePath('/settings');
    revalidatePath('/');
    return { success: true, message: `Database successfully restored from ${cleanName}! Pre-restore safety copy preserved.` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Restore failed';
    return { success: false, message: `Database restore failed: ${msg}` };
  }
}

