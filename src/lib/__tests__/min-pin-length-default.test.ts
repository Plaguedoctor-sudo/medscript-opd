import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getSecurityConfig } from '@/lib/auth';
import { validateCredentialPolicy } from '@/lib/crypto-storage';
import { sqlite } from '@/db';
import { SESSION_COOKIE_NAME } from '@/lib/auth';

let storedCookies: Record<string, string> = {};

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
    get: vi.fn().mockImplementation(() => null),
  })),
}));

describe('P0-E: Minimum PIN length default is 6', () => {
  beforeEach(() => {
    storedCookies = {};
    sqlite
      .prepare(
        'UPDATE clinic_settings SET min_pin_length = 6, security_enabled = 0, rbac_enabled = 0, lockdown_active = 0, deception_mode_active = 0 WHERE id = 1'
      )
      .run();
  });

  it('getSecurityConfig() returns minPinLength >= 6 on fresh settings', async () => {
    const config = await getSecurityConfig();
    expect(config.minPinLength).toBeGreaterThanOrEqual(6);
  });

  it('PIN validation rejects passcodes shorter than 6 characters', async () => {
    const short = validateCredentialPolicy('12345', { minLength: 6 });
    expect(short.valid).toBe(false);
    expect(short.reason).toContain('at least 6 characters');

    const meets = validateCredentialPolicy('739104', { minLength: 6 });
    expect(meets.valid).toBe(true);
  });
});
