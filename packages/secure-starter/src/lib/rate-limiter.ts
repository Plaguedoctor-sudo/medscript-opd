import Database from 'better-sqlite3';
import path from 'path';

const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'security.db');
const db = new Database(dbPath);

// Initialize persistent rate limit table (survives process restarts)
db.exec(`
  CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL DEFAULT 0,
    first_attempt INTEGER NOT NULL,
    locked_until INTEGER NOT NULL DEFAULT 0
  );
`);

export interface RateLimitStatus {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
}

/**
 * Checks a sliding-window rate limit key
 */
export function checkRateLimit(
  key: string,
  maxAttempts = 5,
  windowMs = 15 * 60 * 1000
): RateLimitStatus {
  const now = Date.now();
  try {
    const row = db
      .prepare('SELECT attempts, first_attempt, locked_until FROM rate_limits WHERE key = ?')
      .get(key) as { attempts: number; first_attempt: number; locked_until: number } | undefined;

    if (!row) {
      return { allowed: true, remainingAttempts: maxAttempts, retryAfterSeconds: 0 };
    }

    // Check lock
    if (row.locked_until > now) {
      return {
        allowed: false,
        remainingAttempts: 0,
        retryAfterSeconds: Math.ceil((row.locked_until - now) / 1000),
      };
    }

    // Check expired window
    if (now - row.first_attempt > windowMs) {
      db.prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
      return { allowed: true, remainingAttempts: maxAttempts, retryAfterSeconds: 0 };
    }

    if (row.attempts >= maxAttempts) {
      const lockUntil = now + windowMs;
      db.prepare('UPDATE rate_limits SET locked_until = ? WHERE key = ?').run(lockUntil, key);
      return {
        allowed: false,
        remainingAttempts: 0,
        retryAfterSeconds: Math.ceil(windowMs / 1000),
      };
    }

    return {
      allowed: true,
      remainingAttempts: Math.max(0, maxAttempts - row.attempts),
      retryAfterSeconds: 0,
    };
  } catch {
    return { allowed: true, remainingAttempts: maxAttempts, retryAfterSeconds: 0 };
  }
}

/**
 * Records an attempt against a sliding-window rate limit key
 */
export function recordRateLimitAttempt(key: string, windowMs = 15 * 60 * 1000): void {
  const now = Date.now();
  try {
    const row = db
      .prepare('SELECT attempts, first_attempt FROM rate_limits WHERE key = ?')
      .get(key) as { attempts: number; first_attempt: number } | undefined;

    if (!row || now - row.first_attempt > windowMs) {
      db.prepare(`
        INSERT INTO rate_limits (key, attempts, first_attempt, locked_until)
        VALUES (?, 1, ?, 0)
        ON CONFLICT(key) DO UPDATE SET
          attempts = 1,
          first_attempt = excluded.first_attempt,
          locked_until = 0
      `).run(key, now);
    } else {
      db.prepare('UPDATE rate_limits SET attempts = attempts + 1 WHERE key = ?').run(key);
    }
  } catch {
    // Ignore db logging error
  }
}

/**
 * Resets rate limit key upon successful authentication
 */
export function resetRateLimit(key: string): void {
  try {
    db.prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
  } catch {}
}

/**
 * Dual-Keyed Authentication Rate Limiter (Client IP + Target Account)
 * Defeats distributed botnets cycling proxy IPs against single user accounts.
 */
export function checkDualAuthRateLimit(clientIp: string, loginId: string): RateLimitStatus {
  const ipKey = `auth_ip_${clientIp.trim()}`;
  const userKey = `auth_user_${loginId.trim().toLowerCase()}`;

  const ipStatus = checkRateLimit(ipKey, 5, 15 * 60 * 1000);
  if (!ipStatus.allowed) return ipStatus;

  const userStatus = checkRateLimit(userKey, 5, 15 * 60 * 1000);
  if (!userStatus.allowed) return userStatus;

  return {
    allowed: true,
    remainingAttempts: Math.min(ipStatus.remainingAttempts, userStatus.remainingAttempts),
    retryAfterSeconds: 0,
  };
}

export function recordFailedAuthAttempt(clientIp: string, loginId: string): void {
  const ipKey = `auth_ip_${clientIp.trim()}`;
  const userKey = `auth_user_${loginId.trim().toLowerCase()}`;
  recordRateLimitAttempt(ipKey);
  recordRateLimitAttempt(userKey);
}

export function resetSuccessfulAuth(clientIp: string, loginId: string): void {
  resetRateLimit(`auth_ip_${clientIp.trim()}`);
  resetRateLimit(`auth_user_${loginId.trim().toLowerCase()}`);
}
