/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import crypto from 'crypto';
import type Database from 'better-sqlite3';

export function generateRotationSecret(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function validateRotationSecret(value: string | undefined): string {
  if (!value || !/^[0-9a-fA-F]{32,}$/.test(value.trim())) {
    throw new Error('ROTATION_SECRET_INVALID');
  }
  return value.trim();
}

export interface AllSecretsRotationOptions {
  database: Database.Database;
  lanClusterSecret: string;
  meshClusterSecret: string;
  now?: number;
}

export function rotateAllSecrets(options: AllSecretsRotationOptions): {
  sessionRevocationAt: number;
  lanSecretUpdated: boolean;
  meshSecretUpdated: boolean;
} {
  const lan = validateRotationSecret(options.lanClusterSecret);
  const mesh = validateRotationSecret(options.meshClusterSecret);
  const now = options.now ?? Date.now();

  if (lan === mesh) throw new Error('ROTATION_SECRETS_MUST_DIFFER');

  const rotate = options.database.transaction(() => {
    const lanResult = options.database
      .prepare('UPDATE clinic_settings SET lan_mirror_cluster_secret = ? WHERE id = 1')
      .run(lan);
    const meshResult = options.database
      .prepare('UPDATE mesh_nodes SET cluster_secret = ?')
      .run(mesh);
    options.database
      .prepare('UPDATE clinic_settings SET session_revoked_before = ? WHERE id = 1')
      .run(now);
    options.database
      .prepare(`
        INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(
        now,
        'SECURITY_SETTINGS_UPDATED',
        'Rotated session revocation horizon, LAN cluster secret and mesh cluster secret.',
        '127.0.0.1',
        'SUCCESS',
        'ADMIN_DOCTOR'
      );
    return {
      sessionRevocationAt: now,
      lanSecretUpdated: lanResult.changes > 0,
      meshSecretUpdated: meshResult.changes > 0,
    };
  });
  return rotate.immediate();
}
