/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Edge Devices & Physical Security Compartments Bridge
 * Unifies access to the isolated Medical Device Telemetry Compartment and
 * the isolated CCTV Surveillance Compartment.
 */

import Database from 'better-sqlite3';
import {
  telemetryDbPath,
  telemetrySqlite,
  telemetryDb,
  attachTelemetryCompartment,
  syncTelemetryCompartmentSeed,
  purgeExpiredTelemetry,
  getTelemetryCompartmentDiagnostics,
} from './telemetry-compartment';

import {
  cctvDbPath,
  cctvSqlite,
  cctvDb,
  attachCctvCompartment,
  syncCctvCompartmentSeed,
  purgeExpiredCctvIncidents,
  getCctvCompartmentDiagnostics,
} from './cctv-compartment';

// Backward-compatible exports for existing callers
export const edgeDbPath = telemetryDbPath;
export const edgeSqlite = telemetrySqlite;
export const edgeDb = telemetryDb;

export {
  telemetryDbPath,
  telemetrySqlite,
  telemetryDb,
  attachTelemetryCompartment,
  syncTelemetryCompartmentSeed,
  purgeExpiredTelemetry,
  getTelemetryCompartmentDiagnostics,
  cctvDbPath,
  cctvSqlite,
  cctvDb,
  attachCctvCompartment,
  syncCctvCompartmentSeed,
  purgeExpiredCctvIncidents,
  getCctvCompartmentDiagnostics,
};

/**
 * Attaches both the Medical Telemetry and CCTV Surveillance compartments to the host database.
 */
export function attachEdgeCompartment(mainSqlite: Database.Database): void {
  attachTelemetryCompartment(mainSqlite);
  attachCctvCompartment(mainSqlite);
}

/**
 * Synchronizes seeds into both compartments if needed.
 */
export function syncCompartmentSeed(sourceSqlite?: Database.Database): void {
  syncTelemetryCompartmentSeed(sourceSqlite);
  syncCctvCompartmentSeed(sourceSqlite);
}

/**
 * Returns comprehensive diagnostic metrics across all isolated edge compartments.
 */
export function getEdgeCompartmentDiagnostics() {
  const telemetryDiag = getTelemetryCompartmentDiagnostics();
  const cctvDiag = getCctvCompartmentDiagnostics();

  return {
    status: 'ISOLATED_COMPARTMENTS_ACTIVE',
    mode: 'WAL',
    isolation: 'DUAL_PHYSICALLY_SEPARATED_WRITE_LOCKS',
    telemetry: telemetryDiag,
    cctv: cctvDiag,
    // Flat convenience properties for legacy health checks
    databaseFile: telemetryDbPath,
    devices: 'devices' in telemetryDiag ? telemetryDiag.devices : 0,
    telemetryRecords: 'telemetryRecords' in telemetryDiag ? telemetryDiag.telemetryRecords : 0,
    activeAlerts: 'activeAlerts' in telemetryDiag ? telemetryDiag.activeAlerts : 0,
    cameras: 'cameras' in cctvDiag ? cctvDiag.cameras : 0,
    activeIncidents: 'activeIncidents' in cctvDiag ? cctvDiag.activeIncidents : 0,
    recordings: 'recordings' in cctvDiag ? cctvDiag.recordings : 0,
  };
}
