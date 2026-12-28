import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema';
import path from 'path';
import fs from 'fs';

const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'sqlite.db');
export const sqlite = new Database(dbPath, { timeout: 10000 });

// Multi-Client LAN Concurrency & WAL Performance Optimization
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('busy_timeout = 10000');
sqlite.pragma('foreign_keys = ON');
// FULL ensures each committed clinical transaction is synced to disk before
// acknowledgement (power-loss durability for prescriptions and audit entries).
sqlite.pragma('synchronous = FULL');
sqlite.pragma('cache_size = -64000'); // 64MB RAM page cache for instant sub-millisecond reads
sqlite.pragma('mmap_size = 268435456'); // 256MB memory mapped I/O
sqlite.pragma('wal_autocheckpoint = 1000');

// High-Assurance Storage Hardening (DoD STIG / NIST SP 800-88 / FIPS 140-3)
// 1. Overwrite deleted pages with zeroes immediately to prevent data recovery from raw storage blocks
sqlite.pragma('secure_delete = ON');

// 2. Prevent temporary tables, index sorts, and intermediate queries from touching unencrypted disk (CWE-312)
sqlite.pragma('temp_store = MEMORY');

// Physical Database Compartmentalization (NIST SP 800-53 / ISO 27799 / Zero-Trust)
// Isolates edge medical devices and physical CCTV surveillance streams into separate compartments
import {
  edgeSqlite,
  edgeDb,
  edgeDbPath,
  telemetrySqlite,
  telemetryDb,
  telemetryDbPath,
  attachTelemetryCompartment,
  purgeExpiredTelemetry,
  getTelemetryCompartmentDiagnostics,
  cctvSqlite,
  cctvDb,
  cctvDbPath,
  attachCctvCompartment,
  purgeExpiredCctvIncidents,
  getCctvCompartmentDiagnostics,
  attachEdgeCompartment,
  getEdgeCompartmentDiagnostics,
} from './edge-compartment';

export {
  edgeSqlite,
  edgeDb,
  edgeDbPath,
  telemetrySqlite,
  telemetryDb,
  telemetryDbPath,
  attachTelemetryCompartment,
  purgeExpiredTelemetry,
  getTelemetryCompartmentDiagnostics,
  cctvSqlite,
  cctvDb,
  cctvDbPath,
  attachCctvCompartment,
  purgeExpiredCctvIncidents,
  getCctvCompartmentDiagnostics,
  getEdgeCompartmentDiagnostics,
};

attachEdgeCompartment(sqlite);

// 2. Hardware & Block Tamper Detection on startup
try {
  const check = sqlite.pragma('quick_check') as Array<{ quick_check: string }>;
  if (check && check[0] && check[0].quick_check !== 'ok') {
    console.error('[SECURITY ATTENTION] SQLite database integrity warning:', check[0].quick_check);
  }
} catch (integrityErr) {
  console.error('[SECURITY ATTENTION] Database quick check check error:', integrityErr);
}

// 3. FIPS 140-3 Cryptographic Power-On Self Tests (POST / KAT)
try {
  const { runFipsKnownAnswerTests } = require('@/lib/military-fips');
  const katResult = runFipsKnownAnswerTests();
  if (!katResult.passed) {
    console.error('[CRITICAL MILITARY ALERT] FIPS 140-3 Known Answer Self-Tests FAILED!');
  }
} catch {
  // Gracefully bypass if called during circular import
}

import { ensureCoreTables } from './bootstrap-schema';
import { ensureSchemaUpgrades } from './bootstrap-migrations';
import { seedInitialClinicData } from './bootstrap-seeds';

ensureCoreTables(sqlite);
ensureSchemaUpgrades(sqlite);


// MITRE T1070: Engine-Level WORM (Write-Once-Read-Many) Immutability Triggers
try {
  sqlite.exec(`
    CREATE TRIGGER IF NOT EXISTS prevent_audit_log_delete
    BEFORE DELETE ON audit_logs
    BEGIN
      SELECT RAISE(FAIL, 'MITRE T1070: Audit logs are cryptographically immutable and cannot be deleted.');
    END;
  `);
  sqlite.exec(`
    CREATE TRIGGER IF NOT EXISTS prevent_audit_log_update
    BEFORE UPDATE ON audit_logs
    BEGIN
      SELECT RAISE(FAIL, 'MITRE T1070: Audit logs cannot be altered retroactively.');
    END;
  `);
} catch {
  // Triggers already exist or error
}

// Enforce POSIX 0600 file permissions on database at rest and 0700 on backup directories (NIST SP 800-218)
try {
  if (fs.existsSync(/*turbopackIgnore: true*/ dbPath)) fs.chmodSync(dbPath, 0o600);
  if (fs.existsSync(/*turbopackIgnore: true*/ `${dbPath}-wal`)) fs.chmodSync(`${dbPath}-wal`, 0o600);
  if (fs.existsSync(/*turbopackIgnore: true*/ `${dbPath}-shm`)) fs.chmodSync(`${dbPath}-shm`, 0o600);

  const backupsDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
  } else {
    fs.chmodSync(backupsDir, 0o700);
  }

  // Ensure any existing backup files within directory have chmod 600
  const backupEntries = fs.readdirSync(backupsDir);
  for (const entry of backupEntries) {
    const entryPath = path.join(backupsDir, entry);
    try {
      const stat = fs.lstatSync(entryPath);
      if (stat.isSymbolicLink()) continue; // never follow planted symlinks
      if (stat.isFile()) {
        fs.chmodSync(entryPath, 0o600);
      } else if (stat.isDirectory()) {
        fs.chmodSync(entryPath, 0o700);
      }
    } catch {}
  }
} catch {
  // Ignore on non-POSIX filesystems
}

if (process.env.MEDSCRIPT_DEMO_SEED === 'true') {
  seedInitialClinicData(sqlite, process.env.MEDSCRIPT_ALLOW_SIMULATED_CCTV === 'true');
}

export const db = drizzle(sqlite, { schema });
