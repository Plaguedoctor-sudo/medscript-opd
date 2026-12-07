import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sqlite } from '@/db';

let storedCookies: Record<string, string> = {};

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) =>
      storedCookies[name] ? { value: storedCookies[name] } : undefined
    ),
    set: vi.fn().mockImplementation((name: string, value: string) => {
      storedCookies[name] = value;
    }),
    delete: vi.fn().mockImplementation((name: string) => {
      delete storedCookies[name];
    }),
  })),
  headers: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) => {
      if (name === 'x-medscript-verified-ip') return '127.0.0.1';
      if (name === 'x-forwarded-proto') return 'https';
      return null;
    }),
  })),
}));

import { loginWithCredentials } from '@/app/login/actions';
import { SESSION_COOKIE_NAME, hashPin } from '@/lib/auth';
import {
  generateBase32Secret,
  generateEmergencyBackupCodes,
  generateTotpCode,
} from '@/lib/totp';

const PASSWORD = 'Doctor@2026!';
const secret = generateBase32Secret(20);

interface Snapshot {
  pin_hash: string | null;
  password_hash: string | null;
  last_login_at: number | null;
  mfa_enabled: number | null;
  mfa_secret: string | null;
  mfa_backup_codes: string | null;
  user_mfa_enabled: number | null;
  user_mfa_secret: string | null;
  user_mfa_backup_codes: string | null;
}

describe('password login cannot bypass activated 2FA', () => {
  let original: Snapshot | undefined;

  beforeAll(() => {
    original = sqlite
      .prepare(
        `SELECT pin_hash, mfa_enabled, mfa_secret, mfa_backup_codes FROM clinic_settings WHERE id = 1`
      )
      .get() as Snapshot;
    const admin = sqlite
      .prepare("SELECT password_hash, last_login_at, mfa_enabled, mfa_secret, mfa_backup_codes FROM staff_users WHERE login_id = 'nitin'")
      .get() as {
        password_hash: string | null;
        last_login_at: number | null;
        mfa_enabled: number | null;
        mfa_secret: string | null;
        mfa_backup_codes: string | null;
      } | undefined;
    if (original && admin) {
      original.password_hash = admin.password_hash;
      original.last_login_at = admin.last_login_at;
      original.user_mfa_enabled = admin.mfa_enabled;
      original.user_mfa_secret = admin.mfa_secret;
      original.user_mfa_backup_codes = admin.mfa_backup_codes;
    }
  });

  afterAll(() => {
    if (original) {
      sqlite
        .prepare('UPDATE clinic_settings SET pin_hash = ?, mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE id = 1')
        .run(original.pin_hash, original.mfa_enabled, original.mfa_secret, original.mfa_backup_codes);
      sqlite
        .prepare('UPDATE staff_users SET password_hash = ?, last_login_at = ?, mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE login_id = ?')
        .run(
          original.password_hash,
          original.last_login_at,
          original.user_mfa_enabled ?? 0,
          original.user_mfa_secret ?? null,
          original.user_mfa_backup_codes ?? null,
          'nitin'
        );
    }
    const keys = [
      '127.0.0.1',
      'user:nitin',
      'mfa-login:ip:127.0.0.1',
      'mfa-login:user:user:nitin',
    ];
    const del = sqlite.prepare('DELETE FROM rate_limits WHERE key = ?');
    for (const key of keys) del.run(key);
  });

  beforeEach(() => {
    storedCookies = {};
    const backup = generateEmergencyBackupCodes(5);
    sqlite
      .prepare(
        "UPDATE clinic_settings SET pin_hash = NULL, mfa_enabled = 1, mfa_secret = ?, mfa_backup_codes = ? WHERE id = 1"
      )
      .run(secret, JSON.stringify(backup.hashedCodes));
    sqlite
      .prepare('UPDATE staff_users SET password_hash = ?, last_login_at = NULL, mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE login_id = ?')
      .run(hashPin(PASSWORD), 'nitin');
  });

  it('rejects a correct password without a second factor and grants no session', async () => {
    const result = await loginWithCredentials('nitin', PASSWORD, '/');

    expect(result.success).toBe(false);
    expect(result.requiresMfa).toBe(true);
    expect(storedCookies[SESSION_COOKIE_NAME]).toBeUndefined();
    const staff = sqlite
      .prepare("SELECT last_login_at FROM staff_users WHERE login_id = 'nitin'")
      .get() as { last_login_at: number | null };
    expect(staff.last_login_at).toBeNull();
  });

  it('rejects an incorrect authenticator code', async () => {
    const result = await loginWithCredentials('nitin', PASSWORD, '/', '000000');

    expect(result.success).toBe(false);
    expect(result.requiresMfa).toBe(true);
    expect(result.error).toMatch(/Incorrect 6-digit Authenticator code/);
    expect(storedCookies[SESSION_COOKIE_NAME]).toBeUndefined();
  });

  it('accepts a live TOTP code and only then authorizes the session', async () => {
    const result = await loginWithCredentials('nitin', PASSWORD, '/', generateTotpCode(secret));

    expect(result.success).toBe(true);
    expect(result.user?.role).toBe('admin_doctor');
    expect(storedCookies[SESSION_COOKIE_NAME]).toBeTruthy();
    const staff = sqlite
      .prepare("SELECT last_login_at FROM staff_users WHERE login_id = 'nitin'")
      .get() as { last_login_at: number | null };
    expect(staff.last_login_at).not.toBeNull();
  });

  it('accepts and consumes a single-use recovery code', async () => {
    const backup = generateEmergencyBackupCodes(5);
    sqlite
      .prepare('UPDATE clinic_settings SET mfa_backup_codes = ? WHERE id = 1')
      .run(JSON.stringify(backup.hashedCodes));

    const accepted = await loginWithCredentials('nitin', PASSWORD, '/', backup.rawCodes[0]);
    expect(accepted.success).toBe(true);

    const after = sqlite
      .prepare('SELECT mfa_backup_codes FROM clinic_settings WHERE id = 1')
      .get() as { mfa_backup_codes: string };
    expect(JSON.parse(after.mfa_backup_codes)).toHaveLength(4);
    expect(JSON.parse(after.mfa_backup_codes)).not.toContain(backup.hashedCodes[0]);
  });
});
