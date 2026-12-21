import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';
import {
  createSessionToken,
  parseSessionToken,
  revokeSession,
  SESSION_COOKIE_NAME,
} from '@/lib/auth-core/session-token';
import { sqlite } from '@/db';

function tokenHash(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

interface SessionRow {
  user_id: number;
  user_role: string;
  revoked_at: number | null;
}

function sessionRow(hash: string): SessionRow | undefined {
  return sqlite
    .prepare('SELECT id, token_hash, user_id, user_role, revoked_at, expires_at FROM sessions WHERE token_hash = ?')
    .get(hash) as SessionRow | undefined;
}

describe('P0-C: Sessions table + per-token revocation', () => {
  beforeEach(() => {
    sqlite.prepare('DELETE FROM sessions').run();
  });

  afterEach(() => {
    sqlite.prepare('DELETE FROM sessions').run();
  });

  it('sessions table exists with token_hash, user_id, revoked_at columns', () => {
    const table = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sessions'")
      .get() as { name?: string } | undefined;
    expect(table?.name).toBe('sessions');

    const cols = sqlite.prepare('PRAGMA table_info(sessions)').all() as { name: string }[];
    const colNames = cols.map((c) => c.name);
    expect(colNames).toContain('token_hash');
    expect(colNames).toContain('user_id');
    expect(colNames).toContain('user_role');
    expect(colNames).toContain('revoked_at');
    expect(colNames).toContain('expires_at');
  });

  it('createSessionToken inserts a sessions row that is not revoked', () => {
    const token = createSessionToken('doctor', 0, '127.0.0.1');
    const hash = tokenHash(token);

    const row = sessionRow(hash);
    expect(row).toBeDefined();
    expect(row!.user_id).toBe(0);
    expect(row!.user_role).toBe('doctor');
    expect(row!.revoked_at).toBeNull();

    const parsed = parseSessionToken(token, '127.0.0.1');
    expect(parsed.valid).toBe(true);
    expect(parsed.role).toBe('doctor');
  });

  it('revokeSession(token) makes parseSessionToken return valid: false', () => {
    const token = createSessionToken('nurse', 0, '127.0.0.1');
    expect(parseSessionToken(token, '127.0.0.1').valid).toBe(true);

    revokeSession(token);

    const parsed = parseSessionToken(token, '127.0.0.1');
    expect(parsed.valid).toBe(false);
    const row = sessionRow(tokenHash(token));
    expect(row!.revoked_at).not.toBeNull();
  });

  it('revokeSession accepts a pre-computed sha256 token hash', () => {
    const token = createSessionToken('receptionist', 0, '127.0.0.1');
    expect(parseSessionToken(token).valid).toBe(true);

    revokeSession(tokenHash(token));

    expect(parseSessionToken(token).valid).toBe(false);
  });

  it('revoking one token does not affect another token for the same user', () => {
    const tokenA = createSessionToken('doctor', 0, '127.0.0.1');
    const tokenB = createSessionToken('doctor', 0, '10.0.0.5');

    expect(parseSessionToken(tokenA, '127.0.0.1').valid).toBe(true);
    expect(parseSessionToken(tokenB, '10.0.0.5').valid).toBe(true);

    revokeSession(tokenA);

    expect(parseSessionToken(tokenA, '127.0.0.1').valid).toBe(false);
    expect(parseSessionToken(tokenB, '10.0.0.5').valid).toBe(true);
  });

  it('SESSION_COOKIE_NAME is exported', () => {
    expect(SESSION_COOKIE_NAME).toBe('medscript_session');
  });
});
