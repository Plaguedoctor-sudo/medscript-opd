import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const storedCookies: Record<string, string> = {};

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
    get: vi.fn().mockReturnValue('127.0.0.1'),
  })),
}));

import { breakGlassEmergencyAction } from '@/app/login/actions';
import { sqlite } from '@/db';
import { hashPin } from '@/lib/auth';
import { generateBase32Secret, generateTotpCode } from '@/lib/totp';

const emergencyPin = 'EmergencyPin123!';
const approverPassword = 'Approver@123!';
const mfaSecret = generateBase32Secret(20);

type SettingsSnapshot = {
  pin_hash: string | null;
  security_enabled: number | null;
  mfa_enabled: number | null;
  mfa_secret: string | null;
  mfa_backup_codes: string | null;
};

let originalSettings: SettingsSnapshot | undefined;
let originalAdminHash: string | null = null;
let originalAdminMfa: { mfa_enabled: number | null; mfa_secret: string | null; mfa_backup_codes: string | null } | undefined;

describe('break-glass second-doctor approval', () => {
  beforeAll(() => {
    originalSettings = sqlite
      .prepare(
        'SELECT pin_hash, security_enabled, mfa_enabled, mfa_secret, mfa_backup_codes FROM clinic_settings WHERE id = 1'
      )
      .get() as SettingsSnapshot;
    const admin = sqlite
      .prepare("SELECT password_hash, mfa_enabled, mfa_secret, mfa_backup_codes FROM staff_users WHERE login_id = 'nitin'")
      .get() as {
        password_hash: string;
        mfa_enabled: number | null;
        mfa_secret: string | null;
        mfa_backup_codes: string | null;
      } | undefined;
    originalAdminHash = admin?.password_hash ?? null;
    if (admin) {
      originalAdminMfa = {
        mfa_enabled: admin.mfa_enabled,
        mfa_secret: admin.mfa_secret,
        mfa_backup_codes: admin.mfa_backup_codes,
      };
    }
  });

  afterAll(() => {
    if (originalSettings) {
      sqlite
        .prepare(
          `UPDATE clinic_settings
           SET pin_hash = ?, security_enabled = ?, mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ?
           WHERE id = 1`
        )
        .run(
          originalSettings.pin_hash,
          originalSettings.security_enabled,
          originalSettings.mfa_enabled,
          originalSettings.mfa_secret,
          originalSettings.mfa_backup_codes
        );
    }
    if (originalAdminHash) {
      sqlite
        .prepare("UPDATE staff_users SET password_hash = ?, mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE login_id = 'nitin'")
        .run(
          originalAdminHash,
          originalAdminMfa?.mfa_enabled ?? 0,
          originalAdminMfa?.mfa_secret ?? null,
          originalAdminMfa?.mfa_backup_codes ?? null
        );
    }
    sqlite.prepare("DELETE FROM break_glass_limits WHERE ip = '127.0.0.1'").run();
    sqlite.prepare("DELETE FROM rate_limits WHERE key = '127.0.0.1' OR key = 'user:nitin'").run();
  });

  beforeEach(() => {
    for (const key of Object.keys(storedCookies)) delete storedCookies[key];
    sqlite
      .prepare(
        `UPDATE clinic_settings
         SET pin_hash = ?, security_enabled = 1, mfa_enabled = 1, mfa_secret = ?, mfa_backup_codes = '[]'
         WHERE id = 1`
      )
      .run(hashPin(emergencyPin), mfaSecret);
    sqlite
      .prepare("UPDATE staff_users SET password_hash = ?, mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE login_id = 'nitin'")
      .run(hashPin(approverPassword));
    sqlite.prepare("DELETE FROM break_glass_limits WHERE ip = '127.0.0.1'").run();
    sqlite.prepare("DELETE FROM rate_limits WHERE key = '127.0.0.1' OR key = 'user:nitin'").run();
  });

  it('rejects break-glass without a second doctor credential', async () => {
    const result = await breakGlassEmergencyAction(
      'Adult patient in cardiac arrest requires immediate chart access',
      emergencyPin
    );
    expect(result.success).toBe(false);
    expect(result.error).toContain('second doctor credential');
  });

  it('rejects an invalid second-doctor credential', async () => {
    const result = await breakGlassEmergencyAction(
      'Adult patient in cardiac arrest requires immediate chart access',
      emergencyPin,
      'WrongApproverPassword!',
      generateTotpCode(mfaSecret)
    );
    expect(result.success).toBe(false);
    expect(result.error).toContain('Second doctor approval credential');
  });

  it('allows break-glass with a verified second doctor and authenticator code', async () => {
    const result = await breakGlassEmergencyAction(
      'Adult patient in cardiac arrest requires immediate chart access',
      emergencyPin,
      approverPassword,
      generateTotpCode(mfaSecret)
    );
    expect(result.success).toBe(true);
    expect(result.redirectUrl).toBe('/patients');
  });
});
