/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 */
import type Database from 'better-sqlite3';
import { decryptPhi, encryptPhiV4 } from './crypto-storage';
import { assertSafeColumnTargets } from './sql-identifiers';

export const DEFAULT_ROTATION_TARGETS = [
  { table: 'patients', column: 'phone' },
  { table: 'patients', column: 'abha_id' },
  { table: 'patients', column: 'abha_address' },
  { table: 'prescriptions', column: 'diagnosis' },
  { table: 'prescriptions', column: 'medications' },
  { table: 'prescriptions', column: 'advice' },
  { table: 'prescriptions', column: 'lab_tests' },
  { table: 'clinic_settings', column: 'gdrive_private_key' },
  { table: 'clinic_settings', column: 'gdrive_encryption_key' },
  { table: 'clinic_settings', column: 'whatsapp_cloud_token' },
  { table: 'clinic_settings', column: 'cloud_sync_api_key' },
  { table: 'doctor_signing_keys', column: 'encrypted_private_key' },
] as const;

export interface RotationTarget {
  table: string;
  column: string;
}

export interface RotationOptions {
  database: Database.Database;
  oldKey: string;
  newKey: string;
  fromVersion: string;
  toVersion: string;
  targets?: readonly RotationTarget[];
}

export interface RotationResult {
  fromVersion: string;
  toVersion: string;
  fieldsRotated: number;
  decryptFailures: number;
}

function isSealed(value: unknown): value is string {
  return typeof value === 'string' && /^enc:v[1-4]:/.test(value);
}

export function rotatePhiKeyEnvelopes(options: RotationOptions): RotationResult {
  const { database, oldKey, newKey, fromVersion, toVersion } = options;
  if (!/^v[1-9]\d*$/.test(fromVersion) || !/^v[1-9]\d*$/.test(toVersion)) {
    throw new Error('INVALID_PHI_KEY_VERSION');
  }
  if (fromVersion === toVersion) throw new Error('ROTATION_VERSION_UNCHANGED');
  if (oldKey === newKey) throw new Error('ROTATION_KEY_UNCHANGED');

  const result = rewrapEnvelopes({
    database,
    oldKey,
    newKey,
    toVersion,
    targets: options.targets,
  });
  return { fromVersion, toVersion, ...result };
}

function rewrapEnvelopes(options: {
  database: Database.Database;
  oldKey: string;
  newKey: string;
  toVersion: string;
  targets?: readonly RotationTarget[];
}): { fieldsRotated: number; decryptFailures: number } {
  const { database, oldKey, newKey, toVersion } = options;
  const targets = options.targets ?? DEFAULT_ROTATION_TARGETS;
  assertSafeColumnTargets(targets);
  let fieldsRotated = 0;
  let decryptFailures = 0;

  const rewrap = database.transaction(() => {
    for (const { table, column } of targets) {
      const rows = database
        .prepare(`SELECT id, ${column} AS value FROM ${table} WHERE ${column} LIKE 'enc:v%'`)
        .all() as Array<{ id: number; value: string }>;
      for (const row of rows) {
        if (!isSealed(row.value)) continue;
        const plaintext = decryptPhi(row.value, oldKey);
        if (plaintext.startsWith('[Encrypted PHI - Decryption Failed]')) {
          decryptFailures += 1;
          continue;
        }
        const sealed = encryptPhiV4(plaintext, newKey, toVersion);
        if (decryptPhi(sealed, newKey) !== plaintext) {
          decryptFailures += 1;
          continue;
        }
        database.prepare(`UPDATE ${table} SET ${column} = ? WHERE id = ?`).run(sealed, row.id);
        fieldsRotated += 1;
      }
    }
    if (decryptFailures > 0) {
      throw new Error(`PHI rotation aborted with ${decryptFailures} decryption failures`);
    }
  });
  rewrap.immediate();
  return { fieldsRotated, decryptFailures };
}

export function reencryptPhiEnvelopes(options: {
  database: Database.Database;
  key: string;
  version: string;
  targets?: readonly RotationTarget[];
}): { version: string; fieldsRotated: number; decryptFailures: number } {
  if (!/^v[1-9]\d*$/.test(options.version)) throw new Error('INVALID_PHI_KEY_VERSION');
  const result = rewrapEnvelopes({
    database: options.database,
    oldKey: options.key,
    newKey: options.key,
    toVersion: options.version,
    targets: options.targets,
  });
  return { version: options.version, ...result };
}

export function nextKeyVersion(version: string): string {
  if (!/^v[1-9]\d*$/.test(version)) throw new Error('INVALID_PHI_KEY_VERSION');
  return `v${Number(version.slice(1)) + 1}`;
}

export function isRotationDue(
  lastRotatedAt: number | null | undefined,
  now: number,
  intervalDays: number
): boolean {
  if (!lastRotatedAt) return true;
  if (!Number.isFinite(intervalDays) || intervalDays <= 0) return false;
  return now - lastRotatedAt >= intervalDays * 24 * 60 * 60 * 1000;
}
