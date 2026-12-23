/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 * Medical Device Telemetry Database Compartment
 * Physically isolates high-frequency patient vitals, bedside monitor streaming, and NEWS2 clinical alerts
 * from the Core Clinical PHI database and physical CCTV surveillance streams.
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

export const telemetryDbPath =
  process.env.DEVICE_TELEMETRY_DB_PATH ||
  process.env.EDGE_DATABASE_PATH ||
  path.resolve(compartmentBaseDir, 'device-telemetry.db');

export const telemetrySqlite = new Database(telemetryDbPath, { timeout: 10000 });

// WAL mode and high-velocity micro-transaction tuning
try {
  telemetrySqlite.pragma('busy_timeout = 10000');
  telemetrySqlite.pragma('journal_mode = WAL');
  telemetrySqlite.pragma('synchronous = NORMAL');
  telemetrySqlite.pragma('cache_size = -32000'); // 32MB page cache in RAM for time-series vitals
  telemetrySqlite.pragma('mmap_size = 134217728'); // 128MB memory-mapped I/O
  telemetrySqlite.pragma('secure_delete = ON');
  telemetrySqlite.pragma('temp_store = MEMORY');
} catch {}

// Enforce strict POSIX file permissions (0600) on telemetry storage
try {
  if (fs.existsSync(/*turbopackIgnore: true*/ telemetryDbPath)) fs.chmodSync(telemetryDbPath, 0o600);
  if (fs.existsSync(/*turbopackIgnore: true*/ `${telemetryDbPath}-wal`)) fs.chmodSync(`${telemetryDbPath}-wal`, 0o600);
  if (fs.existsSync(/*turbopackIgnore: true*/ `${telemetryDbPath}-shm`)) fs.chmodSync(`${telemetryDbPath}-shm`, 0o600);
} catch {
  // Best effort on non-POSIX / Windows
}

// Initialize Medical Device Telemetry Schema
telemetrySqlite.exec(`
  CREATE TABLE IF NOT EXISTS medical_devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    device_type TEXT NOT NULL DEFAULT 'patient_monitor',
    model TEXT,
    serial_number TEXT,
    location_ward TEXT NOT NULL DEFAULT 'ICU',
    assigned_bed TEXT,
    current_admission_id INTEGER,
    status TEXT NOT NULL DEFAULT 'STANDBY',
    ip_address TEXT,
    mac_address TEXT,
    protocol TEXT DEFAULT 'HL7_V2_ORU',
    battery_percent INTEGER DEFAULT 100,
    last_telemetry_at INTEGER,
    config TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_devices_bed ON medical_devices(assigned_bed);
  CREATE INDEX IF NOT EXISTS idx_devices_admission ON medical_devices(current_admission_id);
  CREATE INDEX IF NOT EXISTS idx_devices_status ON medical_devices(status);

  CREATE TABLE IF NOT EXISTS device_telemetry_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    admission_id INTEGER,
    patient_id INTEGER,
    heart_rate INTEGER,
    pulse_rate INTEGER,
    spo2 INTEGER,
    systolic_bp INTEGER,
    diastolic_bp INTEGER,
    mean_arterial_pressure INTEGER,
    respiratory_rate INTEGER,
    body_temperature REAL,
    etco2 INTEGER,
    ventilator_mode TEXT,
    fio2 INTEGER,
    peep REAL,
    tidal_volume INTEGER,
    peak_inspiratory_pressure REAL,
    minute_ventilation REAL,
    infusion_drug TEXT,
    infusion_rate REAL,
    infusion_dose TEXT,
    total_volume_infused REAL,
    infusion_status TEXT,
    news2_score INTEGER,
    alert_level TEXT DEFAULT 'NORMAL',
    active_alerts TEXT,
    raw_payload TEXT,
    recorded_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_telemetry_device ON device_telemetry_records(device_id);
  CREATE INDEX IF NOT EXISTS idx_telemetry_admission ON device_telemetry_records(admission_id);
  CREATE INDEX IF NOT EXISTS idx_telemetry_recorded_at ON device_telemetry_records(recorded_at);

  CREATE TABLE IF NOT EXISTS device_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    admission_id INTEGER,
    severity TEXT NOT NULL DEFAULT 'WARNING',
    category TEXT NOT NULL DEFAULT 'VITALS',
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    is_acknowledged INTEGER NOT NULL DEFAULT 0,
    acknowledged_by TEXT,
    acknowledged_at INTEGER,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_device_alerts_device ON device_alerts(device_id);
  CREATE INDEX IF NOT EXISTS idx_device_alerts_admission ON device_alerts(admission_id);
  CREATE INDEX IF NOT EXISTS idx_device_alerts_ack ON device_alerts(is_acknowledged);
`);

export const telemetryDb = drizzle(telemetrySqlite, { schema });

/**
 * Synchronizes seed records into the isolated telemetry compartment if needed.
 */
export function syncTelemetryCompartmentSeed(sourceSqlite?: Database.Database): void {
  try {
    const devCount = telemetrySqlite.prepare('SELECT COUNT(*) as count FROM medical_devices').get() as { count: number };
    if (devCount.count === 0 && sourceSqlite) {
      try {
        const rows = sourceSqlite.prepare('SELECT * FROM medical_devices').all();
        if (rows && rows.length > 0) {
          const insertStmt = telemetrySqlite.prepare(`
            INSERT OR IGNORE INTO medical_devices (id, device_id, name, device_type, model, serial_number, location_ward, assigned_bed, current_admission_id, status, ip_address, mac_address, protocol, battery_percent, last_telemetry_at, config, created_at)
            VALUES (@id, @device_id, @name, @device_type, @model, @serial_number, @location_ward, @assigned_bed, @current_admission_id, @status, @ip_address, @mac_address, @protocol, @battery_percent, @last_telemetry_at, @config, @created_at)
          `);
          const tx = telemetrySqlite.transaction((deviceRows: Record<string, unknown>[]) => {
            for (const r of deviceRows) insertStmt.run(r);
          });
          tx(rows as Record<string, unknown>[]);
        }
      } catch {}
    }
  } catch (err: unknown) {
    console.warn('[COMPARTMENT:TELEMETRY] Seed sync notice:', err instanceof Error ? err.message : String(err));
  }
}

/**
 * Attaches the Medical Device Telemetry Compartment database to a host SQLite instance.
 */
export function attachTelemetryCompartment(mainSqlite: Database.Database): void {
  try {
    const attachedDbs = mainSqlite.pragma('database_list') as Array<{ name: string; file: string }>;
    const isAlreadyAttached = attachedDbs.some((db) => db.name === 'telemetry');
    if (!isAlreadyAttached) {
      const sanitizedPath = telemetryDbPath.replace(/'/g, "''");
      mainSqlite.exec(`ATTACH DATABASE '${sanitizedPath}' AS telemetry;`);
    }
    syncTelemetryCompartmentSeed(mainSqlite);
  } catch (err: unknown) {
    console.warn('[COMPARTMENT:TELEMETRY] Could not attach telemetry database to main connection:', err instanceof Error ? err.message : String(err));
  }
}

/**
 * Automatically purges edge telemetry records older than a retention threshold.
 * Prevents high-frequency IoT streaming from exhausting disk space.
 */
export function purgeExpiredTelemetry(retentionDays = 30): { purgedCount: number } {
  try {
    const cutoffTimestamp = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    const res = telemetrySqlite
      .prepare('DELETE FROM device_telemetry_records WHERE recorded_at < ?')
      .run(cutoffTimestamp);
    return { purgedCount: res.changes };
  } catch (err: unknown) {
    console.error('[COMPARTMENT:TELEMETRY] Failed to purge expired telemetry:', err instanceof Error ? err.message : String(err));
    return { purgedCount: 0 };
  }
}

/**
 * Returns diagnostic metrics and physical isolation statistics of the medical device telemetry compartment.
 */
export function getTelemetryCompartmentDiagnostics() {
  try {
    const stat = fs.existsSync(/*turbopackIgnore: true*/ telemetryDbPath) ? fs.statSync(/*turbopackIgnore: true*/ telemetryDbPath) : null;
    const deviceCountRow = telemetrySqlite
      .prepare('SELECT COUNT(*) as count FROM medical_devices')
      .get() as { count: number } | undefined;
    const telemetryCountRow = telemetrySqlite
      .prepare('SELECT COUNT(*) as count FROM device_telemetry_records')
      .get() as { count: number } | undefined;
    const alertCountRow = telemetrySqlite
      .prepare('SELECT COUNT(*) as count FROM device_alerts WHERE is_acknowledged = 0')
      .get() as { count: number } | undefined;

    return {
      compartment: 'MEDICAL_DEVICE_TELEMETRY',
      status: 'ISOLATED_COMPARTMENT_ACTIVE',
      databaseFile: telemetryDbPath,
      fileSizeBytes: stat ? stat.size : 0,
      mode: 'WAL',
      isolation: 'PHYSICALLY_SEPARATED_WRITE_LOCK',
      devices: deviceCountRow?.count || 0,
      telemetryRecords: telemetryCountRow?.count || 0,
      activeAlerts: alertCountRow?.count || 0,
    };
  } catch (err: unknown) {
    return {
      compartment: 'MEDICAL_DEVICE_TELEMETRY',
      status: 'COMPARTMENT_ERROR',
      databaseFile: telemetryDbPath,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
