import { describe, it, expect, vi, beforeEach } from 'vitest';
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

import { loginWithPin, loginWithCredentials } from '@/app/login/actions';
import { parseSessionToken, SESSION_COOKIE_NAME, hashPin, getRolePinStatus } from '@/lib/auth';

describe('Login Actions End-to-End Test', () => {
  beforeEach(() => {
    storedCookies = {};
    sqlite.prepare("DELETE FROM rate_limits WHERE key = '127.0.0.1' OR key = 'user:nitin'").run();
    sqlite.prepare("UPDATE clinic_settings SET pin_hash = ?, security_enabled = 1 WHERE id = 1").run(hashPin('1234'));
    sqlite.prepare("UPDATE staff_users SET last_login_at = ? WHERE login_id = 'nitin'").run(Date.now());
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
});
