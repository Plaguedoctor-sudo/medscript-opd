import Database from 'better-sqlite3';
import path from 'path';
import crypto from 'crypto';

const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'security.db');
const db = new Database(dbPath);

// Initialize WORM (Write-Once-Read-Many) Audit Table and SQLite Engine Triggers
db.exec(`
  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER NOT NULL,
    action TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    details TEXT NOT NULL,
    status TEXT NOT NULL,
    ip_address TEXT,
    prev_hash TEXT,
    entry_hash TEXT NOT NULL
  );

  -- Trigger: Prohibit UPDATE on audit logs
  CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
  BEFORE UPDATE ON audit_logs
  BEGIN
    SELECT RAISE(FAIL, 'WORM INTEGRITY VIOLATION: Audit logs are immutable and cannot be updated.');
  END;

  -- Trigger: Prohibit DELETE on audit logs
  CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
  BEFORE DELETE ON audit_logs
  BEGIN
    SELECT RAISE(FAIL, 'WORM INTEGRITY VIOLATION: Audit logs are append-only and cannot be deleted.');
  END;
`);

export interface AuditLogEntry {
  action: string;
  actorId?: string;
  actorRole: string;
  details: string;
  status: 'SUCCESS' | 'FAILURE' | 'WARNING';
  ipAddress?: string;
}

/**
 * Appends a tamper-evident audit record with cryptographic hash-chaining
 */
export function logAuditEvent(entry: AuditLogEntry): { id: number; hash: string } {
  const timestamp = Date.now();
  const actorId = entry.actorId || 'SYSTEM';

  // Get previous entry hash for blockchain-style hash chain
  const lastRow = db.prepare('SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1').get() as { entry_hash?: string } | undefined;
  const prevHash = lastRow?.entry_hash || '0'.repeat(64);

  const entryPayload = `${timestamp}|${entry.action}|${actorId}|${entry.actorRole}|${entry.details}|${entry.status}|${prevHash}`;
  const entryHash = crypto.createHash('sha256').update(entryPayload).digest('hex');

  const res = db.prepare(`
    INSERT INTO audit_logs (timestamp, action, actor_id, actor_role, details, status, ip_address, prev_hash, entry_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    timestamp,
    entry.action,
    actorId,
    entry.actorRole,
    entry.details,
    entry.status,
    entry.ipAddress || '127.0.0.1',
    prevHash,
    entryHash
  );

  return { id: Number(res.lastInsertRowid), hash: entryHash };
}

/**
 * Verifies integrity of the entire audit hash chain
 */
export function verifyAuditChainIntegrity(): { valid: boolean; brokenAtId?: number } {
  const rows = db.prepare('SELECT id, timestamp, action, actor_id, actor_role, details, status, prev_hash, entry_hash FROM audit_logs ORDER BY id ASC').all() as any[];

  let expectedPrevHash = '0'.repeat(64);

  for (const row of rows) {
    if (row.prev_hash !== expectedPrevHash) {
      return { valid: false, brokenAtId: row.id };
    }

    const payload = `${row.timestamp}|${row.action}|${row.actor_id}|${row.actor_role}|${row.details}|${row.status}|${row.prev_hash}`;
    const calculatedHash = crypto.createHash('sha256').update(payload).digest('hex');

    if (calculatedHash !== row.entry_hash) {
      return { valid: false, brokenAtId: row.id };
    }

    expectedPrevHash = row.entry_hash;
  }

  return { valid: true };
}
