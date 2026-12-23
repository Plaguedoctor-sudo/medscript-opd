/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 * CCTV Physical Surveillance Database Compartment
 * Physically isolates high-bandwidth physical security camera registries, incident triggers,
 * and NVR video recording chunk metadata from core clinical PHI and ICU patient vitals.
 */

import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import path from 'path';
import fs from 'fs';
import * as schema from './schema';

// Follow an explicit DATABASE_PATH directory (e.g. .staging) so isolated
// environments never touch root-level compartment databases.
const compartmentBaseDir =
  process.env.DATABASE_PATH &&
  path.resolve(process.env.DATABASE_PATH) !== path.resolve(process.cwd(), 'sqlite.db')
    ? path.dirname(path.resolve(process.env.DATABASE_PATH))
    : process.cwd();

export const cctvDbPath =
  process.env.CCTV_DATABASE_PATH ||
  path.resolve(compartmentBaseDir, 'cctv-surveillance.db');

export const cctvSqlite = new Database(cctvDbPath, { timeout: 10000 });

// WAL mode and burst recording metadata tuning
try {
  cctvSqlite.pragma('busy_timeout = 10000');
  cctvSqlite.pragma('journal_mode = WAL');
  cctvSqlite.pragma('synchronous = NORMAL');
  cctvSqlite.pragma('cache_size = -16000'); // 16MB page cache in RAM for CCTV event indexes
  cctvSqlite.pragma('mmap_size = 67108864'); // 64MB memory-mapped I/O
  cctvSqlite.pragma('secure_delete = ON');
  cctvSqlite.pragma('temp_store = MEMORY');
} catch {}

// Enforce strict POSIX file permissions (0600) on CCTV storage
try {
  if (fs.existsSync(/*turbopackIgnore: true*/ cctvDbPath)) fs.chmodSync(cctvDbPath, 0o600);
  if (fs.existsSync(/*turbopackIgnore: true*/ `${cctvDbPath}-wal`)) fs.chmodSync(`${cctvDbPath}-wal`, 0o600);
  if (fs.existsSync(/*turbopackIgnore: true*/ `${cctvDbPath}-shm`)) fs.chmodSync(`${cctvDbPath}-shm`, 0o600);
} catch {
  // Best effort on non-POSIX / Windows
}

// Initialize CCTV Surveillance Schema
cctvSqlite.exec(`
  CREATE TABLE IF NOT EXISTS hospital_cctv_cameras (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    zone TEXT NOT NULL,
    location TEXT,
    stream_url TEXT NOT NULL DEFAULT 'simulated:icu',
    status TEXT NOT NULL DEFAULT 'ONLINE',
    resolution TEXT NOT NULL DEFAULT '1080p',
    fps INTEGER NOT NULL DEFAULT 25,
    has_ptz INTEGER NOT NULL DEFAULT 0,
    privacy_masking INTEGER NOT NULL DEFAULT 0,
    motion_detection_enabled INTEGER NOT NULL DEFAULT 1,
    ip_address TEXT,
    last_ping_at INTEGER,
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_cctv_zone ON hospital_cctv_cameras(zone);
  CREATE INDEX IF NOT EXISTS idx_cctv_status ON hospital_cctv_cameras(status);

  CREATE TABLE IF NOT EXISTS hospital_cctv_incidents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    camera_id INTEGER REFERENCES hospital_cctv_cameras(id),
    camera_name TEXT NOT NULL,
    zone TEXT NOT NULL,
    incident_type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'MEDIUM',
    description TEXT NOT NULL,
    snapshot_url TEXT,
    acknowledged INTEGER NOT NULL DEFAULT 0,
    acknowledged_by TEXT,
    acknowledged_at INTEGER,
    notes TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_cctv_incidents_cam ON hospital_cctv_incidents(camera_id);
  CREATE INDEX IF NOT EXISTS idx_cctv_incidents_ack ON hospital_cctv_incidents(acknowledged);

  CREATE TABLE IF NOT EXISTS hospital_cctv_recordings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    camera_id INTEGER NOT NULL REFERENCES hospital_cctv_cameras(id),
    camera_name TEXT NOT NULL,
    zone TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL DEFAULT 0,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    start_time INTEGER NOT NULL,
    end_time INTEGER NOT NULL,
    trigger_type TEXT NOT NULL DEFAULT 'CONTINUOUS',
    incident_id INTEGER REFERENCES hospital_cctv_incidents(id),
    is_locked INTEGER NOT NULL DEFAULT 0,
    lock_reason TEXT,
    checksum_sha256 TEXT NOT NULL,
    thumbnail_data TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_cctv_recordings_camera ON hospital_cctv_recordings(camera_id);
  CREATE INDEX IF NOT EXISTS idx_cctv_recordings_zone ON hospital_cctv_recordings(zone);
  CREATE INDEX IF NOT EXISTS idx_cctv_recordings_start ON hospital_cctv_recordings(start_time);
  CREATE INDEX IF NOT EXISTS idx_cctv_recordings_locked ON hospital_cctv_recordings(is_locked);
`);

export const cctvDb = drizzle(cctvSqlite, { schema });

/**
 * Synchronizes seed records into the isolated CCTV compartment if needed.
 */
export function syncCctvCompartmentSeed(sourceSqlite?: Database.Database): void {
  try {
    const camCount = cctvSqlite.prepare('SELECT COUNT(*) as count FROM hospital_cctv_cameras').get() as { count: number };
    if (camCount.count === 0 && sourceSqlite) {
      try {
        const rows = sourceSqlite.prepare('SELECT * FROM hospital_cctv_cameras').all();
        if (rows && rows.length > 0) {
          const insertCam = cctvSqlite.prepare(`
            INSERT OR IGNORE INTO hospital_cctv_cameras (id, name, zone, location, stream_url, status, resolution, fps, has_ptz, privacy_masking, motion_detection_enabled, ip_address, last_ping_at, created_at, updated_at)
            VALUES (@id, @name, @zone, @location, @stream_url, @status, @resolution, @fps, @has_ptz, @privacy_masking, @motion_detection_enabled, @ip_address, @last_ping_at, @created_at, @updated_at)
          `);
          const tx = cctvSqlite.transaction((camRows: Record<string, unknown>[]) => {
            for (const r of camRows) insertCam.run(r);
          });
          tx(rows as Record<string, unknown>[]);
        }
      } catch {}
    }
  } catch (err: unknown) {
    console.warn('[COMPARTMENT:CCTV] Seed sync notice:', err instanceof Error ? err.message : String(err));
  }
}

/**
 * Attaches the CCTV Surveillance Compartment database to a host SQLite instance.
 */
export function attachCctvCompartment(mainSqlite: Database.Database): void {
  try {
    const attachedDbs = mainSqlite.pragma('database_list') as Array<{ name: string; file: string }>;
    const isAlreadyAttached = attachedDbs.some((db) => db.name === 'cctv');
    if (!isAlreadyAttached) {
      const sanitizedPath = cctvDbPath.replace(/'/g, "''");
      mainSqlite.exec(`ATTACH DATABASE '${sanitizedPath}' AS cctv;`);
    }
    syncCctvCompartmentSeed(mainSqlite);
  } catch (err: unknown) {
    console.warn('[COMPARTMENT:CCTV] Could not attach CCTV database to main connection:', err instanceof Error ? err.message : String(err));
  }
}

/**
 * Purges unflagged, acknowledged CCTV incidents older than a retention threshold.
 */
export function purgeExpiredCctvIncidents(retentionDays = 90): { purgedCount: number } {
  try {
    const cutoffTimestamp = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    const res = cctvSqlite
      .prepare('DELETE FROM hospital_cctv_incidents WHERE acknowledged = 1 AND created_at < ?')
      .run(cutoffTimestamp);
    return { purgedCount: res.changes };
  } catch (err: unknown) {
    console.error('[COMPARTMENT:CCTV] Failed to purge expired incidents:', err instanceof Error ? err.message : String(err));
    return { purgedCount: 0 };
  }
}

/**
 * Returns diagnostic metrics and physical isolation statistics of the CCTV surveillance compartment.
 */
export function getCctvCompartmentDiagnostics() {
  try {
    const stat = fs.existsSync(/*turbopackIgnore: true*/ cctvDbPath) ? fs.statSync(/*turbopackIgnore: true*/ cctvDbPath) : null;
    const cameraCountRow = cctvSqlite
      .prepare('SELECT COUNT(*) as count FROM hospital_cctv_cameras')
      .get() as { count: number } | undefined;
    const incidentCountRow = cctvSqlite
      .prepare('SELECT COUNT(*) as count FROM hospital_cctv_incidents WHERE acknowledged = 0')
      .get() as { count: number } | undefined;
    const recordingCountRow = cctvSqlite
      .prepare('SELECT COUNT(*) as count FROM hospital_cctv_recordings')
      .get() as { count: number } | undefined;
    const recordingSizeRow = cctvSqlite
      .prepare('SELECT SUM(file_size_bytes) as total FROM hospital_cctv_recordings')
      .get() as { total: number | null } | undefined;

    return {
      compartment: 'CCTV_PHYSICAL_SURVEILLANCE',
      status: 'ISOLATED_COMPARTMENT_ACTIVE',
      databaseFile: cctvDbPath,
      fileSizeBytes: stat ? stat.size : 0,
      recordingsMediaSizeBytes: recordingSizeRow?.total || 0,
      mode: 'WAL',
      isolation: 'PHYSICALLY_SEPARATED_WRITE_LOCK',
      cameras: cameraCountRow?.count || 0,
      activeIncidents: incidentCountRow?.count || 0,
      recordings: recordingCountRow?.count || 0,
    };
  } catch (err: unknown) {
    return {
      compartment: 'CCTV_PHYSICAL_SURVEILLANCE',
      status: 'COMPARTMENT_ERROR',
      databaseFile: cctvDbPath,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
