import { describe, it, expect, vi, beforeEach, beforeAll, afterAll } from 'vitest';
import { sqlite } from '@/db';

let storedCookies: Record<string, string> = {};

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) => {
      if (storedCookies[name]) {
        return { value: storedCookies[name] };
      }
      return undefined;
    }),
    set: vi.fn().mockImplementation((name: string, value: string) => {
      storedCookies[name] = value;
    }),
    delete: vi.fn().mockImplementation((name: string) => {
      delete storedCookies[name];
    }),
  })),
  headers: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockReturnValue('127.0.0.1'),
  })),
}));

import { loginWithPin, loginWithCredentials, elevateToAdminDoctorAction, updateSecuritySettings } from '@/app/login/actions';
import { parseSessionToken, SESSION_COOKIE_NAME, hashPin, getRolePinStatus } from '@/lib/auth';

describe('Login Actions End-to-End Test', () => {
  let originalPinHash: string | null = null;
  let originalStaffPinHash: string | null = null;
  let originalAdminPasswordHash: string | null = null;
  let originalAdminLastLogin: number | null = null;
  let originalSecurityEnabled: number | null = null;
  let originalClinicMfa: { mfa_enabled: number | null; mfa_secret: string | null; mfa_backup_codes: string | null } | undefined;
  let originalAdminMfa: { mfa_enabled: number | null; mfa_secret: string | null; mfa_backup_codes: string | null } | undefined;
  let originalRateLimits: { key: string; attempts: number; first_attempt: number; locked_until: number }[] = [];

  beforeAll(() => {
    const settings = sqlite.prepare('SELECT pin_hash, staff_pin_hash, security_enabled, mfa_enabled, mfa_secret, mfa_backup_codes FROM clinic_settings WHERE id = 1').get() as {
      pin_hash: string | null;
      staff_pin_hash: string | null;
      security_enabled: number | null;
      mfa_enabled: number | null;
      mfa_secret: string | null;
      mfa_backup_codes: string | null;
    } | undefined;
    originalPinHash = settings?.pin_hash ?? null;
    originalStaffPinHash = settings?.staff_pin_hash ?? null;
    originalSecurityEnabled = settings?.security_enabled ?? null;
    if (settings) {
      originalClinicMfa = {
        mfa_enabled: settings.mfa_enabled,
        mfa_secret: settings.mfa_secret,
        mfa_backup_codes: settings.mfa_backup_codes,
      };
    }
    const admin = sqlite.prepare("SELECT password_hash, last_login_at, mfa_enabled, mfa_secret, mfa_backup_codes FROM staff_users WHERE login_id = 'nitin'").get() as {
      password_hash: string | null;
      last_login_at: number | null;
      mfa_enabled: number | null;
      mfa_secret: string | null;
      mfa_backup_codes: string | null;
    } | undefined;
    originalAdminPasswordHash = admin?.password_hash ?? null;
    originalAdminLastLogin = admin?.last_login_at ?? null;
    if (admin) {
      originalAdminMfa = {
        mfa_enabled: admin.mfa_enabled,
        mfa_secret: admin.mfa_secret,
        mfa_backup_codes: admin.mfa_backup_codes,
      };
    }
    originalRateLimits = sqlite.prepare("SELECT key, attempts, first_attempt, locked_until FROM rate_limits WHERE key = '127.0.0.1' OR key = 'user:nitin'").all() as typeof originalRateLimits;
  });

  afterAll(() => {
    sqlite.prepare('UPDATE clinic_settings SET pin_hash = ?, staff_pin_hash = ?, security_enabled = ?, mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE id = 1')
      .run(
        originalPinHash,
        originalStaffPinHash,
        originalSecurityEnabled,
        originalClinicMfa?.mfa_enabled ?? 0,
        originalClinicMfa?.mfa_secret ?? null,
        originalClinicMfa?.mfa_backup_codes ?? null
      );
    sqlite.prepare("UPDATE staff_users SET password_hash = ?, last_login_at = ?, mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE login_id = 'nitin'")
      .run(
        originalAdminPasswordHash,
        originalAdminLastLogin,
        originalAdminMfa?.mfa_enabled ?? 0,
        originalAdminMfa?.mfa_secret ?? null,
        originalAdminMfa?.mfa_backup_codes ?? null
      );
    sqlite.prepare("DELETE FROM rate_limits WHERE key = '127.0.0.1' OR key = 'user:nitin' OR key = 'pin:master' OR key = 'elevate:admin' OR key LIKE 'mfa-%'").run();
    const restore = sqlite.prepare('INSERT INTO rate_limits (key, attempts, first_attempt, locked_until) VALUES (?, ?, ?, ?)');
    for (const row of originalRateLimits) {
      restore.run(row.key, row.attempts, row.first_attempt, row.locked_until);
    }
  });

  beforeEach(() => {
    storedCookies = {};
    sqlite.prepare("DELETE FROM rate_limits WHERE key = '127.0.0.1' OR key = 'user:nitin' OR key = 'pin:master' OR key = 'elevate:admin' OR key LIKE 'mfa-%'").run();
    sqlite.prepare("UPDATE clinic_settings SET pin_hash = ?, security_enabled = 1, mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE id = 1").run(hashPin('1234'));
    sqlite.prepare("UPDATE staff_users SET password_hash = ?, last_login_at = ?, mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE login_id = 'nitin'").run(hashPin('Doctor@2026!'), Date.now());
  });

  it('should authenticate with PIN 1234 on first login and permanently eliminate default PIN', async () => {
    const res = await loginWithPin('1234', '/');
    expect(res.success).toBe(true);
    expect(res.role).toBe('admin_doctor');
    expect(storedCookies[SESSION_COOKIE_NAME]).toBeDefined();

    const parsed = parseSessionToken(storedCookies[SESSION_COOKIE_NAME]);
    expect(parsed.valid).toBe(true);
    expect(parsed.role).toBe('admin_doctor');

    // Verify default PIN is eliminated from the database
    const row = sqlite.prepare('SELECT pin_hash FROM clinic_settings WHERE id = 1').get() as { pin_hash?: string | null };
    expect(row.pin_hash).toBeNull();

    // Subsequent login attempt with 1234 is rejected
    const secondRes = await loginWithPin('1234', '/');
    expect(secondRes.success).toBe(false);
  });

  it('should eliminate default PIN when logging in with staff credentials', async () => {
    const res = await loginWithCredentials('nitin', 'Doctor@2026!', '/');
    expect(res.success).toBe(true);

    const row = sqlite.prepare('SELECT pin_hash FROM clinic_settings WHERE id = 1').get() as { pin_hash?: string | null };
    expect(row.pin_hash).toBeNull();
  });

  it('should reject wrong PIN 9999', async () => {
    const res = await loginWithPin('9999', '/');
    expect(res.success).toBe(false);
    expect(res.error).toBeDefined();
    expect(storedCookies[SESSION_COOKIE_NAME]).toBeUndefined();
  });

  it('should authenticate with nitin and Doctor@2026! and set valid admin_doctor session', async () => {
    const res = await loginWithCredentials('nitin', 'Doctor@2026!', '/');
    expect(res.success).toBe(true);
    expect(res.role).toBe('admin_doctor');
    expect(storedCookies[SESSION_COOKIE_NAME]).toBeDefined();

    const parsed = parseSessionToken(storedCookies[SESSION_COOKIE_NAME]);
    expect(parsed.valid).toBe(true);
    expect(parsed.role).toBe('admin_doctor');
  });

  it('should reject wrong password for nitin', async () => {
    const res = await loginWithCredentials('nitin', 'WrongPass!', '/');
    expect(res.success).toBe(false);
    expect(storedCookies[SESSION_COOKIE_NAME]).toBeUndefined();
  });

  it('should reject desk PIN if role has not logged in with credentials in 24 hours', async () => {
    // Set last credential login to 25 hours ago
    sqlite.prepare("UPDATE staff_users SET last_login_at = ? WHERE login_id = 'nitin'").run(Date.now() - 25 * 3600 * 1000);
    sqlite.prepare("UPDATE clinic_settings SET pin_hash = ? WHERE id = 1").run(hashPin('7777'));

    const res = await loginWithPin('7777', '/');
    expect(res.success).toBe(false);
    expect(res.error).toContain('expired for security reasons');
    expect(res.error).toContain('24 hours');
  });

  it('should allow desk PIN if role has logged in with credentials within 24 hours', async () => {
    // Set last credential login to 2 hours ago
    sqlite.prepare("UPDATE staff_users SET last_login_at = ? WHERE login_id = 'nitin'").run(Date.now() - 2 * 3600 * 1000);
    sqlite.prepare("UPDATE clinic_settings SET pin_hash = ? WHERE id = 1").run(hashPin('7777'));

    const res = await loginWithPin('7777', '/');
    expect(res.success).toBe(true);
    expect(res.role).toBe('admin_doctor');
  });

  it('should activate 24-hour desk PIN window upon credential login', async () => {
    sqlite.prepare("UPDATE staff_users SET last_login_at = NULL WHERE login_id = 'nitin'").run();
    expect(getRolePinStatus('admin_doctor').isActive).toBe(false);

    const loginRes = await loginWithCredentials('nitin', 'Doctor@2026!', '/');
    expect(loginRes.success).toBe(true);

    const status = getRolePinStatus('admin_doctor');
    expect(status.isActive).toBe(true);
    expect(status.hoursRemaining).toBeGreaterThanOrEqual(23);
  });

  describe('Admin Doctor Elevation and Session Role Retention', () => {
    it('elevates to admin_doctor via Doctor Master PIN', async () => {
      sqlite.prepare("UPDATE clinic_settings SET pin_hash = ? WHERE id = 1").run(hashPin('2847'));
      const res = await elevateToAdminDoctorAction('2847');
      expect(res.success).toBe(true);

      const parsed = parseSessionToken(storedCookies[SESSION_COOKIE_NAME]);
      expect(parsed.valid).toBe(true);
      expect(parsed.role).toBe('admin_doctor');
    });

    it('elevates to admin_doctor via Admin Doctor password', async () => {
      const res = await elevateToAdminDoctorAction('Doctor@2026!');
      expect(res.success).toBe(true);

      const parsed = parseSessionToken(storedCookies[SESSION_COOKIE_NAME]);
      expect(parsed.valid).toBe(true);
      expect(parsed.role).toBe('admin_doctor');
    });

    it('rejects elevation with incorrect credentials', async () => {
      const res = await elevateToAdminDoctorAction('WrongPassword999!');
      expect(res.success).toBe(false);
      expect(res.error).toContain('Invalid Doctor Master PIN or Admin Password');
    });

    it('preserves admin_doctor role when saving security settings', async () => {
      // First log in as admin
      await loginWithCredentials('nitin', 'Doctor@2026!', '/');
      const tokenBefore = storedCookies[SESSION_COOKIE_NAME];
      expect(parseSessionToken(tokenBefore).role).toBe('admin_doctor');

      // Update security settings (set strong PIN 2847)
      const secRes = await updateSecuritySettings(true, '2847', '2847', 15);
      expect(secRes.success).toBe(true);

      // Verify session cookie still has role admin_doctor (NOT demoted to doctor)
      const tokenAfter = storedCookies[SESSION_COOKIE_NAME];
      const parsedAfter = parseSessionToken(tokenAfter);
      expect(parsedAfter.valid).toBe(true);
      expect(parsedAfter.role).toBe('admin_doctor');
    });
  });
});
