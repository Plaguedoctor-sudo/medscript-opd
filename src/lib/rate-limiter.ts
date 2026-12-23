import crypto from 'crypto';
import { headers } from 'next/headers';
import { sqlite } from '@/db';

interface RateLimitRow {
  key: string;
  attempts: number;
  first_attempt: number;
  locked_until: number;
}

interface BreakGlassRow {
  ip: string;
  uses: number;
  first_use: number;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes lockout
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes tracking window

// Emergency break-glass rate limit settings (Max 2 uses per 60 minutes)
const BREAK_GLASS_MAX_USES = 2;
const BREAK_GLASS_WINDOW_MS = 60 * 60 * 1000;

// Ensure database tables exist for crash/restart persistence (CWE-799 Hardened)
try {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      first_attempt INTEGER NOT NULL,
      locked_until INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS break_glass_limits (
      ip TEXT PRIMARY KEY,
      uses INTEGER NOT NULL DEFAULT 0,
      first_use INTEGER NOT NULL
    );
  `);
} catch {
  // Table initialization handled
}

/**
 * Extracts client IP address safely from Next.js request headers.
 * Prioritizes x-real-ip from trusted reverse proxies (Caddy/Nginx)
 * and sanitizes against IP-spoofing injection strings (CWE-290 Hardened).
 */
function verifyRateLimiterGatewaySig(ip: string, sig: string | null, secret: string): boolean {
  if (!sig) return false;
  try {
    const expected = crypto.createHmac('sha256', secret).update(`gateway:${ip}`).digest('hex');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function getClientIp(): Promise<string> {
  try {
    const headerList = await headers();
    const verifiedIp = headerList.get('x-medscript-verified-ip');
    if (verifiedIp && isValidIp(verifiedIp.trim())) {
      const cleanVerified = verifiedIp.trim();
      const gatewaySecret = process.env.INTERNAL_GATEWAY_SECRET;
      if (!gatewaySecret || verifyRateLimiterGatewaySig(cleanVerified, headerList.get('x-medscript-gateway-sig'), gatewaySecret)) {
        return cleanVerified;
      }
    }
    if (process.env.MEDSCRIPT_TRUST_PROXY_HEADERS === 'true') {
      const realIp = headerList.get('x-real-ip');
      if (realIp && isValidIp(realIp.trim())) {
        return realIp.trim();
      }
      const forwarded = headerList.get('x-forwarded-for');
      if (forwarded) {
        const ips = forwarded.split(',').map((s) => s.trim()).filter(Boolean);
        if (ips.length > 0) {
          const candidate = ips[ips.length - 1];
          if (isValidIp(candidate)) {
            return candidate;
          }
        }
      }
    }
    return '127.0.0.1';
  } catch {
    return '127.0.0.1';
  }
}

function isValidIp(ip: string): boolean {
  const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
  const ipv6Regex = /^[0-9a-fA-F:]+$/;
  return ipv4Regex.test(ip) || ipv6Regex.test(ip);
}

/**
 * Checks whether an IP or the global consultation desk is currently locked out.
 * Reads directly from persistent SQLite storage to survive service reboots.
 */
export function checkPinRateLimit(key: string): {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds?: number;
} {
  const now = Date.now();

  try {
    // Check Client IP Record (isolated per client to prevent cross-client DoS)
    const record = sqlite
      .prepare('SELECT attempts, first_attempt, locked_until FROM rate_limits WHERE key = ?')
      .get(key) as RateLimitRow | undefined;

    if (!record) {
      return { allowed: true, remainingAttempts: MAX_FAILED_ATTEMPTS };
    }

    if (record.locked_until > now) {
      const retryAfterSeconds = Math.ceil((record.locked_until - now) / 1000);
      return {
        allowed: false,
        remainingAttempts: 0,
        retryAfterSeconds,
      };
    }

    if (now - record.first_attempt > ATTEMPT_WINDOW_MS) {
      sqlite.prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
      return { allowed: true, remainingAttempts: MAX_FAILED_ATTEMPTS };
    }

    const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - record.attempts);
    return {
      allowed: remaining > 0,
      remainingAttempts: remaining,
      retryAfterSeconds: remaining === 0
        ? Math.max(1, Math.ceil((ATTEMPT_WINDOW_MS - (now - record.first_attempt)) / 1000))
        : undefined,
    };
  } catch {
    return { allowed: false, remainingAttempts: 0, retryAfterSeconds: 60 };
  }
}

/**
 * Records a failed PIN attempt and applies lockout if threshold exceeded.
 * Tracks individual client IP to prevent credential brute-forcing while avoiding cross-desk DoS.
 * Persisted synchronously in SQLite WAL.
 */
export function recordFailedPinAttempt(key: string): {
  isLocked: boolean;
  remainingAttempts: number;
  retryAfterSeconds?: number;
} {
  const now = Date.now();

  try {
    // Update Client IP Record
    const row = sqlite
      .prepare('SELECT attempts, first_attempt, locked_until FROM rate_limits WHERE key = ?')
      .get(key) as RateLimitRow | undefined;

    let clientAttempts = 1;
    let clientFirst = now;
    let clientLockedUntil = 0;

    if (row && now - row.first_attempt <= ATTEMPT_WINDOW_MS) {
      clientAttempts = row.attempts + 1;
      clientFirst = row.first_attempt;
    }

    if (clientAttempts >= MAX_FAILED_ATTEMPTS) {
      clientLockedUntil = now + LOCKOUT_DURATION_MS;
      sqlite
        .prepare(`
          INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET
            attempts = excluded.attempts,
            first_attempt = excluded.first_attempt,
            locked_until = excluded.locked_until
        `)
        .run(key, clientAttempts, clientFirst, clientLockedUntil);

      const retryAfterSeconds = Math.ceil(LOCKOUT_DURATION_MS / 1000);
      return {
        isLocked: true,
        remainingAttempts: 0,
        retryAfterSeconds,
      };
    }

    sqlite
      .prepare(`
        INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
          attempts = excluded.attempts,
          first_attempt = excluded.first_attempt,
          locked_until = excluded.locked_until
      `)
      .run(key, clientAttempts, clientFirst, clientLockedUntil);

    return {
      isLocked: false,
      remainingAttempts: MAX_FAILED_ATTEMPTS - clientAttempts,
    };
  } catch {
    return {
      isLocked: false,
      remainingAttempts: 1,
    };
  }
}

/**
 * Resets rate limit counters upon successful authentication
 */
export function resetPinRateLimit(key: string): void {
  try {
    sqlite.prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
  } catch {
    // Ignore
  }
}

/**
 * Emergency Break-Glass rate limiter (Prevents triage credential harvesting).
 * Persisted synchronously in SQLite.
 */
export function checkBreakGlassRateLimit(ip: string): { allowed: boolean; retryAfterMinutes?: number } {
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT uses, first_use FROM break_glass_limits WHERE ip = ?')
      .get(ip) as BreakGlassRow | undefined;

    if (!entry) return { allowed: true };

    if (now - entry.first_use > BREAK_GLASS_WINDOW_MS) {
      sqlite.prepare('DELETE FROM break_glass_limits WHERE ip = ?').run(ip);
      return { allowed: true };
    }

    if (entry.uses >= BREAK_GLASS_MAX_USES) {
      const retryAfterMinutes = Math.ceil((BREAK_GLASS_WINDOW_MS - (now - entry.first_use)) / (60 * 1000));
      return { allowed: false, retryAfterMinutes };
    }

    return { allowed: true };
  } catch {
    return { allowed: false, retryAfterMinutes: 60 };
  }
}

export function recordBreakGlassAttempt(ip: string): void {
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT uses, first_use FROM break_glass_limits WHERE ip = ?')
      .get(ip) as BreakGlassRow | undefined;

    let uses = 1;
    let firstUse = now;

    if (entry && now - entry.first_use <= BREAK_GLASS_WINDOW_MS) {
      uses = entry.uses + 1;
      firstUse = entry.first_use;
    }

    sqlite
      .prepare(`
        INSERT INTO break_glass_limits (ip, uses, first_use)
        VALUES (?, ?, ?)
        ON CONFLICT(ip) DO UPDATE SET
          uses = excluded.uses,
          first_use = excluded.first_use
      `)
      .run(ip, uses, firstUse);
  } catch {
    // Ignore
  }
}

const KIOSK_LOOKUP_MAX_PER_MINUTE = 10;
const GLOBAL_KIOSK_LOOKUP_MAX_PER_MINUTE = 60;
const KIOSK_LOOKUP_WINDOW_MS = 60 * 1000;

export function checkKioskLookupRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const key = `kiosk_${ip}`;
  const globalKey = '__global_kiosk_lookup__';
  const now = Date.now();
  try {
    // 1. Check Global Cluster Velocity (Prevents distributed residential AI proxy swarm scraping - CWE-799)
    const globalEntry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(globalKey) as { attempts: number; first_attempt: number } | undefined;

    if (globalEntry && now - globalEntry.first_attempt <= KIOSK_LOOKUP_WINDOW_MS && globalEntry.attempts >= GLOBAL_KIOSK_LOOKUP_MAX_PER_MINUTE) {
      const retryAfterSeconds = Math.ceil((KIOSK_LOOKUP_WINDOW_MS - (now - globalEntry.first_attempt)) / 1000);
      return { allowed: false, retryAfterSeconds };
    }

    // 2. Check Per-IP Limit
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(key) as { attempts: number; first_attempt: number } | undefined;

    if (!entry) return { allowed: true };

    if (now - entry.first_attempt > KIOSK_LOOKUP_WINDOW_MS) {
      sqlite.prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
      return { allowed: true };
    }

    if (entry.attempts >= KIOSK_LOOKUP_MAX_PER_MINUTE) {
      const retryAfterSeconds = Math.ceil((KIOSK_LOOKUP_WINDOW_MS - (now - entry.first_attempt)) / 1000);
      return { allowed: false, retryAfterSeconds };
    }

    return { allowed: true };
  } catch {
    return { allowed: false, retryAfterSeconds: 60 };
  }
}

export function recordKioskLookupAttempt(ip: string): void {
  const key = `kiosk_${ip}`;
  const globalKey = '__global_kiosk_lookup__';
  const now = Date.now();
  try {
    for (const k of [key, globalKey]) {
      const entry = sqlite
        .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
        .get(k) as { attempts: number; first_attempt: number } | undefined;

      let attempts = 1;
      let firstAttempt = now;

      if (entry && now - entry.first_attempt <= KIOSK_LOOKUP_WINDOW_MS) {
        attempts = entry.attempts + 1;
        firstAttempt = entry.first_attempt;
      }

      sqlite
        .prepare(`
          INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
          VALUES (?, ?, ?, 0)
          ON CONFLICT(key) DO UPDATE SET
            attempts = excluded.attempts,
            first_attempt = excluded.first_attempt
        `)
        .run(k, attempts, firstAttempt);
    }
  } catch {
    // Ignore
  }
}

// FHIR R4 Bulk Query Rate Limiting (Prevents Medibank-style mass demographic scraping)
const FHIR_QUERY_MAX_PER_MINUTE = 30;
const FHIR_QUERY_WINDOW_MS = 60 * 1000;

export function checkFhirQueryRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const key = `fhir_${ip}`;
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(key) as { attempts: number; first_attempt: number } | undefined;

    if (!entry) return { allowed: true };

    if (now - entry.first_attempt > FHIR_QUERY_WINDOW_MS) {
      sqlite.prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
      return { allowed: true };
    }

    if (entry.attempts >= FHIR_QUERY_MAX_PER_MINUTE) {
      const retryAfterSeconds = Math.ceil((FHIR_QUERY_WINDOW_MS - (now - entry.first_attempt)) / 1000);
      return { allowed: false, retryAfterSeconds };
    }

    return { allowed: true };
  } catch {
    return { allowed: false, retryAfterSeconds: 60 };
  }
}

export function recordFhirQueryAttempt(ip: string): void {
  const key = `fhir_${ip}`;
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(key) as { attempts: number; first_attempt: number } | undefined;

    let attempts = 1;
    let firstAttempt = now;

    if (entry && now - entry.first_attempt <= FHIR_QUERY_WINDOW_MS) {
      attempts = entry.attempts + 1;
      firstAttempt = entry.first_attempt;
    }

    sqlite
      .prepare(`
        INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
        VALUES (?, ?, ?, 0)
        ON CONFLICT(key) DO UPDATE SET
          attempts = excluded.attempts,
          first_attempt = excluded.first_attempt
      `)
      .run(key, attempts, firstAttempt);
  } catch {
    // Ignore
  }
}

/**
 * Rate limiter for Android APK package downloads (MITRE T1499 / DoS protection)
 * Max 10 downloads per 10 minutes per IP
 */
const APK_MAX_DOWNLOADS = 10;
const APK_WINDOW_MS = 10 * 60 * 1000;

export function checkApkDownloadRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  try {
    const key = `apk_${ip.trim()}`;
    const now = Date.now();
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt, locked_until FROM rate_limits WHERE key = ?')
      .get(key) as RateLimitRow | undefined;

    if (!entry) return { allowed: true, retryAfterSeconds: 0 };

    if (entry.locked_until > now) {
      return { allowed: false, retryAfterSeconds: Math.ceil((entry.locked_until - now) / 1000) };
    }

    if (now - entry.first_attempt > APK_WINDOW_MS) {
      sqlite.prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (entry.attempts >= APK_MAX_DOWNLOADS) {
      const lockUntil = now + APK_WINDOW_MS;
      sqlite.prepare('UPDATE rate_limits SET locked_until = ? WHERE key = ?').run(lockUntil, key);
      return { allowed: false, retryAfterSeconds: Math.ceil(APK_WINDOW_MS / 1000) };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    return { allowed: false, retryAfterSeconds: 60 };
  }
}

export function recordApkDownloadAttempt(ip: string): void {
  const key = `apk_${ip.trim()}`;
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(key) as RateLimitRow | undefined;

    if (!entry || now - entry.first_attempt > APK_WINDOW_MS) {
      sqlite
        .prepare(`
          INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
          VALUES (?, 1, ?, 0)
          ON CONFLICT(key) DO UPDATE SET
            attempts = 1,
            first_attempt = excluded.first_attempt,
            locked_until = 0
        `)
        .run(key, now);
    } else {
      sqlite
        .prepare('UPDATE rate_limits SET attempts = attempts + 1 WHERE key = ?')
        .run(key);
    }
  } catch {
    // Ignore
  }
}

/**
 * Rate limiter for Kiosk Self Check-in (MITRE T1499 / DoS & Queue Flooding Protection)
 * Max 10 self check-ins per 10 minutes per IP
 */
const KIOSK_CHECKIN_MAX = 10;
const KIOSK_CHECKIN_WINDOW_MS = 10 * 60 * 1000;

export function checkKioskCheckinRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  try {
    const key = `kiosk_checkin_${ip.trim()}`;
    const now = Date.now();
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt, locked_until FROM rate_limits WHERE key = ?')
      .get(key) as RateLimitRow | undefined;

    if (!entry) return { allowed: true, retryAfterSeconds: 0 };

    if (entry.locked_until > now) {
      return { allowed: false, retryAfterSeconds: Math.ceil((entry.locked_until - now) / 1000) };
    }

    if (now - entry.first_attempt > KIOSK_CHECKIN_WINDOW_MS) {
      sqlite.prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (entry.attempts >= KIOSK_CHECKIN_MAX) {
      const lockUntil = now + KIOSK_CHECKIN_WINDOW_MS;
      sqlite.prepare('UPDATE rate_limits SET locked_until = ? WHERE key = ?').run(lockUntil, key);
      return { allowed: false, retryAfterSeconds: Math.ceil(KIOSK_CHECKIN_WINDOW_MS / 1000) };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    return { allowed: false, retryAfterSeconds: 60 };
  }
}

export function recordKioskCheckinAttempt(ip: string): void {
  const key = `kiosk_checkin_${ip.trim()}`;
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(key) as RateLimitRow | undefined;

    if (!entry || now - entry.first_attempt > KIOSK_CHECKIN_WINDOW_MS) {
      sqlite
        .prepare(`
          INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
          VALUES (?, 1, ?, 0)
          ON CONFLICT(key) DO UPDATE SET
            attempts = 1,
            first_attempt = excluded.first_attempt,
            locked_until = 0
        `)
        .run(key, now);
    } else {
      sqlite
        .prepare('UPDATE rate_limits SET attempts = attempts + 1 WHERE key = ?')
        .run(key);
    }
  } catch {
    // Ignore
  }
}

/**
 * Rate limiter for Certificate Digital Seal Verification (CWE-359 / Anti-Scraping Protection)
 * Max 30 verifications per 10 minutes per IP
 */
const CERT_VERIFY_MAX = 30;
const CERT_VERIFY_WINDOW_MS = 10 * 60 * 1000;

export function checkCertificateVerifyRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  try {
    const key = `cert_verify_${ip.trim()}`;
    const now = Date.now();
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt, locked_until FROM rate_limits WHERE key = ?')
      .get(key) as RateLimitRow | undefined;

    if (!entry) return { allowed: true, retryAfterSeconds: 0 };

    if (entry.locked_until > now) {
      return { allowed: false, retryAfterSeconds: Math.ceil((entry.locked_until - now) / 1000) };
    }

    if (now - entry.first_attempt > CERT_VERIFY_WINDOW_MS) {
      sqlite.prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (entry.attempts >= CERT_VERIFY_MAX) {
      const lockUntil = now + CERT_VERIFY_WINDOW_MS;
      sqlite.prepare('UPDATE rate_limits SET locked_until = ? WHERE key = ?').run(lockUntil, key);
      return { allowed: false, retryAfterSeconds: Math.ceil(CERT_VERIFY_WINDOW_MS / 1000) };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    return { allowed: false, retryAfterSeconds: 60 };
  }
}

export function recordCertificateVerifyAttempt(ip: string): void {
  const key = `cert_verify_${ip.trim()}`;
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(key) as RateLimitRow | undefined;

    if (!entry || now - entry.first_attempt > CERT_VERIFY_WINDOW_MS) {
      sqlite
        .prepare(`
          INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
          VALUES (?, 1, ?, 0)
          ON CONFLICT(key) DO UPDATE SET
            attempts = 1,
            first_attempt = excluded.first_attempt,
            locked_until = 0
        `)
        .run(key, now);
    } else {
      sqlite
        .prepare('UPDATE rate_limits SET attempts = attempts + 1 WHERE key = ?')
        .run(key);
    }
  } catch {
    // Ignore
  }
}

/**
 * Rate limiter for Database Backup Snapshot Exports (MITRE T1499 / DoS & Heavy I/O protection)
 * Max 3 exports per 15 minutes
 */
const BACKUP_EXPORT_MAX = 3;
const BACKUP_EXPORT_WINDOW_MS = 15 * 60 * 1000;

export function checkBackupDownloadRateLimit(key: string): { allowed: boolean; retryAfterSeconds: number } {
  try {
    const rateKey = `backup_export_${key.trim()}`;
    const now = Date.now();
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt, locked_until FROM rate_limits WHERE key = ?')
      .get(rateKey) as RateLimitRow | undefined;

    if (!entry) return { allowed: true, retryAfterSeconds: 0 };

    if (entry.locked_until > now) {
      return { allowed: false, retryAfterSeconds: Math.ceil((entry.locked_until - now) / 1000) };
    }

    if (now - entry.first_attempt > BACKUP_EXPORT_WINDOW_MS) {
      sqlite.prepare('DELETE FROM rate_limits WHERE key = ?').run(rateKey);
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (entry.attempts >= BACKUP_EXPORT_MAX) {
      const lockUntil = now + BACKUP_EXPORT_WINDOW_MS;
      sqlite.prepare('UPDATE rate_limits SET locked_until = ? WHERE key = ?').run(lockUntil, rateKey);
      return { allowed: false, retryAfterSeconds: Math.ceil(BACKUP_EXPORT_WINDOW_MS / 1000) };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    return { allowed: false, retryAfterSeconds: 60 };
  }
}

export function recordBackupDownloadAttempt(key: string): void {
  const rateKey = `backup_export_${key.trim()}`;
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(rateKey) as RateLimitRow | undefined;

    if (!entry || now - entry.first_attempt > BACKUP_EXPORT_WINDOW_MS) {
      sqlite
        .prepare(`
          INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
          VALUES (?, 1, ?, 0)
          ON CONFLICT(key) DO UPDATE SET
            attempts = 1,
            first_attempt = excluded.first_attempt,
            locked_until = 0
        `)
        .run(rateKey, now);
    } else {
      sqlite
        .prepare('UPDATE rate_limits SET attempts = attempts + 1 WHERE key = ?')
        .run(rateKey);
    }
  } catch {
    // Ignore
  }
}

// ============================================================================
// 9. CCTV / RTSP ACTION RATE LIMITING (CWE-400 / DoS Prevention)
// ============================================================================

const CCTV_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_CCTV_ACTIONS_PER_WINDOW = 15;

export function checkCctvActionRateLimit(key: string): { allowed: boolean; retryAfterSeconds: number } {
  const rateKey = `cctv_action_${key.trim()}`;
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(rateKey) as RateLimitRow | undefined;

    if (!entry) return { allowed: true, retryAfterSeconds: 0 };

    if (now - entry.first_attempt > CCTV_RATE_LIMIT_WINDOW_MS) {
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (entry.attempts >= MAX_CCTV_ACTIONS_PER_WINDOW) {
      const remainingMs = entry.first_attempt + CCTV_RATE_LIMIT_WINDOW_MS - now;
      return { allowed: false, retryAfterSeconds: Math.ceil(Math.max(remainingMs, 1000) / 1000) };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    return { allowed: false, retryAfterSeconds: 60 };
  }
}

export function recordCctvActionAttempt(key: string): void {
  const rateKey = `cctv_action_${key.trim()}`;
  const now = Date.now();
  try {
    const entry = sqlite
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(rateKey) as RateLimitRow | undefined;

    if (!entry || now - entry.first_attempt > CCTV_RATE_LIMIT_WINDOW_MS) {
      sqlite
        .prepare(`
          INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
          VALUES (?, 1, ?, 0)
          ON CONFLICT(key) DO UPDATE SET
            attempts = 1,
            first_attempt = excluded.first_attempt,
            locked_until = 0
        `)
        .run(rateKey, now);
    } else {
      sqlite
        .prepare('UPDATE rate_limits SET attempts = attempts + 1 WHERE key = ?')
        .run(rateKey);
    }
  } catch {
    // Ignore
  }
}



