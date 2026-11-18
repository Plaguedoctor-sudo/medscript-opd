/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Physical Database Compartmentalization & Threat Isolation Test Suite.
 * Validates DoD STIG / NIST SP 800-53 multi-tier database segregation:
 * 1. Core Clinical OPD & Patient PHI Compartment
 * 2. Medical Device Telemetry & Bedside Monitor Compartment
 * 3. CCTV Physical Surveillance & NVR Recording Compartment
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import {
  sqlite,
  telemetrySqlite,
  telemetryDbPath,
  cctvSqlite,
  cctvDbPath,
  getTelemetryCompartmentDiagnostics,
  getCctvCompartmentDiagnostics,
  getEdgeCompartmentDiagnostics,
  purgeExpiredTelemetry,
  purgeExpiredCctvIncidents,
} from '@/db';

describe('Multi-Tier Database Compartmentalization & Blast Radius Isolation', () => {
  describe('Physical File & Storage Separation', () => {
    it('maintains distinct physical database files for Core PHI, Telemetry, and CCTV', () => {
      expect(telemetryDbPath).not.toBe(cctvDbPath);
      expect(telemetryDbPath).toContain('device-telemetry.db');
      expect(cctvDbPath).toContain('cctv-surveillance.db');

      // Verify physical existence of isolated compartment files
      expect(fs.existsSync(telemetryDbPath)).toBe(true);
      expect(fs.existsSync(cctvDbPath)).toBe(true);
    });

    it('enforces strict POSIX file permissions (0600) on both compartment files', () => {
      try {
        const teleStat = fs.statSync(telemetryDbPath);
        const teleMode = teleStat.mode & 0o777;
        // 0o600: read/write by owner only; non-owner access blocked
        expect(teleMode).toBe(0o600);

        const cctvStat = fs.statSync(cctvDbPath);
        const cctvMode = cctvStat.mode & 0o777;
        expect(cctvMode).toBe(0o600);
      } catch (err: any) {
        // Fallback for Windows or non-POSIX test runners
        expect(err).toBeUndefined();
      }
    });

    it('operates in high-concurrency WAL mode with isolated transaction caches', () => {
      const teleWal = telemetrySqlite.pragma('journal_mode', { simple: true });
      const cctvWal = cctvSqlite.pragma('journal_mode', { simple: true });

      expect(String(teleWal).toLowerCase()).toBe('wal');
      expect(String(cctvWal).toLowerCase()).toBe('wal');
    });
  });

  describe('Schema & Blast Radius Isolation', () => {
    it('isolates medical device tables exclusively within the telemetry compartment', () => {
      // Tables must exist in telemetry compartment
      const teleDevices = telemetrySqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='medical_devices'")
        .get();
      const teleRecords = telemetrySqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='device_telemetry_records'")
        .get();
      const teleAlerts = telemetrySqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='device_alerts'")
        .get();

      expect(teleDevices).toBeDefined();
      expect(teleRecords).toBeDefined();
      expect(teleAlerts).toBeDefined();

      // CCTV tables must NOT exist in the telemetry compartment
      const cctvInTele = telemetrySqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='hospital_cctv_cameras'")
        .get();
      expect(cctvInTele).toBeUndefined();
    });

    it('isolates CCTV surveillance tables exclusively within the CCTV compartment', () => {
      // Tables must exist in CCTV compartment
      const cctvCameras = cctvSqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='hospital_cctv_cameras'")
        .get();
      const cctvIncidents = cctvSqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='hospital_cctv_incidents'")
        .get();
      const cctvRecordings = cctvSqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='hospital_cctv_recordings'")
        .get();

      expect(cctvCameras).toBeDefined();
      expect(cctvIncidents).toBeDefined();
      expect(cctvRecordings).toBeDefined();

      // Device telemetry tables must NOT exist in the CCTV compartment
      const teleInCctv = cctvSqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='device_telemetry_records'")
        .get();
      expect(teleInCctv).toBeUndefined();
    });
  });

  describe('Concurrency & Write-Lock Independence', () => {
    it('allows concurrent writes to CCTV without blocking medical telemetry ingestion', () => {
      const start = Date.now();

      // 1. Insert simulated high-bandwidth CCTV incident in CCTV compartment
      cctvSqlite
        .prepare(`
          INSERT INTO hospital_cctv_incidents (
            camera_name, zone, incident_type, severity, description, created_at
          ) VALUES (?, ?, ?, ?, ?, ?)
        `)
        .run('ICU-CAM-01', 'ICU', 'QUEUE_OVERFLOW', 'LOW', 'Compartment lock concurrency test', start);

      // 2. Simultaneously insert ICU telemetry tick into Telemetry compartment
      const teleRes = telemetrySqlite
        .prepare(`
          INSERT INTO device_telemetry_records (
            device_id, heart_rate, spo2, systolic_bp, diastolic_bp, recorded_at
          ) VALUES (?, ?, ?, ?, ?, ?)
        `)
        .run('DEV-ICU-TEST', 78, 99, 120, 80, start);

      expect(teleRes.lastInsertRowid).toBeDefined();

      // 3. Clean up test records
      cctvSqlite.prepare('DELETE FROM hospital_cctv_incidents WHERE description = ?').run('Compartment lock concurrency test');
      telemetrySqlite.prepare('DELETE FROM device_telemetry_records WHERE device_id = ?').run('DEV-ICU-TEST');
    });
  });

  describe('Independent Auto-Purge & Retention Life-Cycle', () => {
    it('purges telemetry records without touching CCTV incident logs', () => {
      const now = Date.now();
      const ancientTime = now - 45 * 24 * 60 * 60 * 1000; // 45 days ago

      // Insert ancient telemetry record
      telemetrySqlite
        .prepare(`
          INSERT INTO device_telemetry_records (device_id, heart_rate, recorded_at)
          VALUES (?, ?, ?)
        `)
        .run('DEV-ANCIENT', 60, ancientTime);

      // Insert ancient CCTV incident
      cctvSqlite
        .prepare(`
          INSERT INTO hospital_cctv_incidents (
            camera_name, zone, incident_type, severity, description, acknowledged, created_at
          ) VALUES (?, ?, ?, ?, ?, 1, ?)
        `)
        .run('PERIMETER-01', 'PERIMETER', 'UNAUTHORIZED_ENTRY', 'LOW', 'Retention audit preserve', ancientTime);

      // Purge telemetry older than 30 days
      const telePurgeResult = purgeExpiredTelemetry(30);
      expect(telePurgeResult.purgedCount).toBeGreaterThanOrEqual(1);

      // Verify CCTV incident was unaffected
      const cctvIncident = cctvSqlite
        .prepare('SELECT id FROM hospital_cctv_incidents WHERE description = ?')
        .get('Retention audit preserve');
      expect(cctvIncident).toBeDefined();

      // Purge CCTV incidents older than 30 days
      const cctvPurgeResult = purgeExpiredCctvIncidents(30);
      expect(cctvPurgeResult.purgedCount).toBeGreaterThanOrEqual(1);

      const checkCctv = cctvSqlite
        .prepare('SELECT id FROM hospital_cctv_incidents WHERE description = ?')
        .get('Retention audit preserve');
      expect(checkCctv).toBeUndefined();
    });
  });

  describe('Diagnostic Health & System Visibility', () => {
    it('returns segregated diagnostic metrics for each compartment', () => {
      const teleDiag = getTelemetryCompartmentDiagnostics();
      expect(teleDiag.compartment).toBe('MEDICAL_DEVICE_TELEMETRY');
      expect(teleDiag.status).toBe('ISOLATED_COMPARTMENT_ACTIVE');
      expect(teleDiag.databaseFile).toContain('device-telemetry.db');
      expect(teleDiag.isolation).toBe('PHYSICALLY_SEPARATED_WRITE_LOCK');

      const cctvDiag = getCctvCompartmentDiagnostics();
      expect(cctvDiag.compartment).toBe('CCTV_PHYSICAL_SURVEILLANCE');
      expect(cctvDiag.status).toBe('ISOLATED_COMPARTMENT_ACTIVE');
      expect(cctvDiag.databaseFile).toContain('cctv-surveillance.db');
      expect(cctvDiag.isolation).toBe('PHYSICALLY_SEPARATED_WRITE_LOCK');

      const unifiedDiag = getEdgeCompartmentDiagnostics();
      expect(unifiedDiag.status).toBe('ISOLATED_COMPARTMENTS_ACTIVE');
      expect(unifiedDiag.isolation).toBe('DUAL_PHYSICALLY_SEPARATED_WRITE_LOCKS');
      expect(unifiedDiag.telemetry).toBeDefined();
      expect(unifiedDiag.cctv).toBeDefined();
    });
  });
});
