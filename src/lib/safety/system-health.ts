/**
 * Clinical safety health checks. Distinguishes:
 *  - CRITICAL: core clinical data/sealing is unsafe (fail closed)
 *  - DEGRADED: optional subsystem down; core consultation/prescription still works
 *  - HEALTHY: all checked subsystems nominal
 *
 * No PHI is returned.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { sqlite } from '@/db';
import { doctorKeyDirectory, readDoctorPrivateKey } from '@/lib/doctor-key-store';
import { cctvDbPath } from '@/db/cctv-compartment';
import { telemetryDbPath } from '@/db/telemetry-compartment';
import { secondaryHealth } from './secondary-storage';
import { decryptPhiStrict } from '@/lib/crypto-storage';

export interface HealthCheck {
  name: string;
  status: 'OK' | 'DEGRADED' | 'CRITICAL';
  detail: string;
}

export interface SystemHealth {
  status: 'HEALTHY' | 'DEGRADED' | 'CRITICAL';
  checkedAt: string;
  checks: HealthCheck[];
}

function checkDatabaseFile(filePath: string): 'OK' | 'CRITICAL' {
  try {
    if (!fs.existsSync(filePath)) return 'CRITICAL';
    const Database = require('better-sqlite3') as typeof import('better-sqlite3');
    const db = new Database(filePath, { readonly: true, fileMustExist: true, timeout: 2000 });
    try {
      const res = db.pragma('quick_check') as Array<{ quick_check: string }>;
      return res[0]?.quick_check === 'ok' ? 'OK' : 'CRITICAL';
    } finally {
      db.close();
    }
  } catch {
    return 'CRITICAL';
  }
}

export function getSystemHealth(): SystemHealth {
  const checks: HealthCheck[] = [];
  const root = process.cwd();

  // 1. Primary clinical database integrity
  const dbPath = process.env.DATABASE_PATH || path.join(root, 'sqlite.db');
  checks.push({
    name: 'primary_database',
    status: checkDatabaseFile(dbPath),
    detail: checkDatabaseFile(dbPath) === 'OK' ? 'quick_check ok' : 'quick_check failed or database unreadable',
  });

  // 1b. PHI key compatibility: sample recent v3 envelopes to detect key mismatch
  //     (unreadable clinical records are a CRITICAL safety state).
  try {
    const samples = sqlite
      .prepare("SELECT phone AS v FROM patients WHERE phone LIKE 'enc:v3:%' LIMIT 10")
      .all() as Array<{ v: string }>;
    const originalError = console.error;
    console.error = () => undefined;
    let failures = 0;
    try {
      for (const s of samples) {
        try { decryptPhiStrict(s.v); } catch { failures++; }
      }
    } finally {
      console.error = originalError;
    }
    checks.push({
      name: 'phi_key_compatibility',
      status: failures > 0 ? 'CRITICAL' : 'OK',
      detail: failures > 0
        ? `${failures}/${samples.length} sampled PHI envelopes undecryptable (PHI key mismatch)`
        : samples.length > 0
          ? `${samples.length} sampled v3 PHI envelopes decryptable`
          : 'no v3 PHI envelopes present',
    });
  } catch (err) {
    checks.push({ name: 'phi_key_compatibility', status: 'CRITICAL', detail: `check failed: ${(err as Error).message}` });
  }

  // 2. Compartment databases (physically separated PHI / surveillance stores)
  for (const [name, file] of [['cctv_compartment', cctvDbPath], ['telemetry_compartment', telemetryDbPath]] as const) {
    const st = checkDatabaseFile(file);
    checks.push({ name, status: st, detail: st === 'OK' ? 'quick_check ok' : 'unreadable or corrupt' });
  }

  // 3. Doctor signing-key custody (mismatch blocks clinical sealing)
  try {
    const rows = sqlite
      .prepare('SELECT doctor_user_id, public_key_pem, encrypted_private_key, fingerprint_sha256 FROM doctor_signing_keys')
      .all() as Array<{ doctor_user_id: number; public_key_pem: string; encrypted_private_key: string; fingerprint_sha256: string }>;
    let mismatches = 0;
    let legacy = 0;
    for (const r of rows) {
      let priv: string | null = null;
      try { priv = readDoctorPrivateKey(r.doctor_user_id); } catch { mismatches++; continue; }
      if (!priv) {
        if (r.encrypted_private_key) legacy++;
        else mismatches++;
        continue;
      }
      const derived = crypto.createPublicKey(priv).export({ type: 'spki', format: 'pem' }).toString();
      const fp = crypto.createHash('sha256').update(derived).digest('hex').slice(0, 16);
      if (fp !== r.fingerprint_sha256 || derived !== r.public_key_pem) mismatches++;
    }
    checks.push({
      name: 'doctor_key_custody',
      status: mismatches > 0 ? 'CRITICAL' : legacy > 0 ? 'DEGRADED' : 'OK',
      detail: mismatches > 0
        ? `${mismatches} key/DB mismatch(es) — clinical sealing blocked`
        : legacy > 0
          ? `${legacy} legacy encrypted key(s) pending migration; ${rows.length} registered`
          : `${rows.length} registered key(s) verified in ${doctorKeyDirectory()}`,
    });
  } catch (err) {
    checks.push({ name: 'doctor_key_custody', status: 'CRITICAL', detail: `audit failed: ${(err as Error).message}` });
  }

  // 4. Backup freshness (RPO target <= 24h)
  const backupsDir = path.join(root, 'backups');
  let latestBackupAgeHours = Infinity;
  let companionPresent = false;
  try {
    for (const f of fs.readdirSync(backupsDir)) {
      if (f.startsWith('medscript-backup-') && f.endsWith('.db.enc')) {
        const age = (Date.now() - fs.statSync(path.join(backupsDir, f)).mtimeMs) / 3_600_000;
        if (age < latestBackupAgeHours) latestBackupAgeHours = age;
        companionPresent = fs.existsSync(path.join(backupsDir, f.replace(/\.db\.enc$/, '.db.companions.enc')));
      }
    }
  } catch {}
  checks.push({
    name: 'backup_freshness',
    status: !Number.isFinite(latestBackupAgeHours) || latestBackupAgeHours > 48
      ? 'DEGRADED'
      : companionPresent ? 'OK' : 'DEGRADED',
    detail: Number.isFinite(latestBackupAgeHours)
      ? `latest encrypted backup ${latestBackupAgeHours.toFixed(1)}h ago; companion=${companionPresent}`
      : 'no encrypted backup found',
  });

  // 4b. Offline secondary storage (hourly append-only restic on separate LUKS2 disk)
  const secondary = secondaryHealth(dbPath);
  checks.push({ name: 'secondary_backup', status: secondary.status, detail: secondary.detail });

  // 5. Optional integrations (degraded, never critical to core OPD workflow)
  const tokenOk = (process.env.MEDSCRIPT_DEVICE_IMPORT_TOKEN || '').length >= 16;
  const allowlistOk = (process.env.MEDSCRIPT_TRUSTED_DEVICE_IPS || '').trim().length > 0;
  checks.push({
    name: 'device_listener_config',
    status: tokenOk && allowlistOk ? 'OK' : 'DEGRADED',
    detail: tokenOk && allowlistOk
      ? 'ingest token and trusted-device allowlist configured'
      : 'device listener disabled (core consultation workflow unaffected)',
  });

  // 6. Disk headroom
  try {
    const stat = fs.statfsSync(root);
    const freeGb = (stat.bavail * stat.bsize) / (1024 ** 3);
    checks.push({
      name: 'disk_space',
      status: freeGb < 1 ? 'CRITICAL' : freeGb < 5 ? 'DEGRADED' : 'OK',
      detail: `${freeGb.toFixed(1)} GB available`,
    });
  } catch {
    checks.push({ name: 'disk_space', status: 'OK', detail: 'unavailable on this platform' });
  }

  const status = checks.some((c) => c.status === 'CRITICAL')
    ? 'CRITICAL'
    : checks.some((c) => c.status === 'DEGRADED')
      ? 'DEGRADED'
      : 'HEALTHY';
  return { status, checkedAt: new Date().toISOString(), checks };
}
