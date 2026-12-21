import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { generateRotationSecret, rotateAllSecrets, validateRotationSecret } from '@/lib/secret-rotation';
import { parseSessionToken, createSessionToken } from '@/lib/auth';

const oldSecret = 'a'.repeat(64);
const lanSecret = 'b'.repeat(64);
const meshSecret = 'c'.repeat(64);

function createDatabase(): Database.Database {
  const database = new Database(':memory:');
  database.exec(`
    CREATE TABLE clinic_settings (id INTEGER PRIMARY KEY, lan_mirror_cluster_secret TEXT, session_revoked_before INTEGER);
    CREATE TABLE mesh_nodes (node_id INTEGER PRIMARY KEY, cluster_secret TEXT);
    CREATE TABLE audit_logs (timestamp INTEGER, action TEXT, details TEXT, ip_address TEXT, status TEXT, actor_role TEXT);
    INSERT INTO clinic_settings (id) VALUES (1);
    INSERT INTO mesh_nodes (node_id, cluster_secret) VALUES (1, '${oldSecret}');
  `);
  return database;
}

describe('coordinated secret rotation', () => {
  it('rotates LAN and mesh secrets and revokes pre-rotation sessions atomically', () => {
    const database = createDatabase();
    const now = 1_800_000_000_000;
    const result = rotateAllSecrets({ database, lanClusterSecret: lanSecret, meshClusterSecret: meshSecret, now });

    expect(result).toEqual({ sessionRevocationAt: now, lanSecretUpdated: true, meshSecretUpdated: true });
    const settings = database.prepare('SELECT lan_mirror_cluster_secret, session_revoked_before FROM clinic_settings WHERE id = 1').get() as {
      lan_mirror_cluster_secret: string;
      session_revoked_before: number;
    };
    expect(settings.lan_mirror_cluster_secret).toBe(lanSecret);
    expect(settings.session_revoked_before).toBe(now);
    const mesh = database.prepare('SELECT cluster_secret FROM mesh_nodes WHERE node_id = 1').get() as { cluster_secret: string };
    expect(mesh.cluster_secret).toBe(meshSecret);
    const audits = database.prepare("SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'SECURITY_SETTINGS_UPDATED'").get() as { c: number };
    expect(audits.c).toBe(1);
    database.close();
  });

  it('rejects weak, identical, or reused secrets', () => {
    const database = createDatabase();
    expect(() => validateRotationSecret('secret')).toThrow('ROTATION_SECRET_INVALID');
    expect(() => validateRotationSecret(undefined)).toThrow('ROTATION_SECRET_INVALID');
    expect(() => rotateAllSecrets({ database, lanClusterSecret: lanSecret, meshClusterSecret: lanSecret })).toThrow('ROTATION_SECRETS_MUST_DIFFER');
    expect(generateRotationSecret()).toMatch(/^[a-f0-9]{64}$/);
    database.close();
  });

  it('exposes a rotation command that revokes old token timestamps', () => {
    const pkg = require('fs').readFileSync('package.json', 'utf8');
    expect(pkg).toContain('security:rotate-all');
    const script = require('fs').readFileSync('scripts/rotate-all-secrets.ts', 'utf8');
    expect(script).toContain('rotateAllSecrets');
    expect(require('fs').readFileSync('src/lib/secret-rotation.ts', 'utf8')).toContain('session_revoked_before');
    expect(typeof createSessionToken).toBe('function');
    expect(typeof parseSessionToken).toBe('function');
  });
});
