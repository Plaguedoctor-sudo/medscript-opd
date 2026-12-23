import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sqlite } from '@/db';
import { decryptPhi } from '@/lib/crypto-storage';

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

import { confirmAndEnableMfaAction, disableMfaAction, setupMfaAction } from '@/app/login/actions';
import { createSessionToken, hashPin, SESSION_COOKIE_NAME } from '@/lib/auth';
import { generateTotpCode } from '@/lib/totp';
import {
  createMfaEnrollment,
  getMfaEnrollment,
  getMfaEnrollmentSecret,
  hashEnrollmentToken,
  hashSessionToken,
  recordEnrollmentFailure,
  validateEnrollmentBinding,
} from '@/lib/mfa-enrollment';

interface SettingsSnapshot {
  pin_hash: string | null;
  mfa_enabled: number | null;
  mfa_secret: string | null;
  mfa_backup_codes: string | null;
}

describe('server-authoritative 2FA activation', () => {
  let original: SettingsSnapshot | undefined;
  let originalUserMfa: { mfa_enabled: number | null; mfa_secret: string | null; mfa_backup_codes: string | null } | undefined;
  let adminId = 1;

  beforeAll(() => {
    original = sqlite
      .prepare(
        'SELECT pin_hash, mfa_enabled, mfa_secret, mfa_backup_codes FROM clinic_settings WHERE id = 1'
      )
      .get() as SettingsSnapshot;
    const admin = sqlite
      .prepare("SELECT id, mfa_enabled, mfa_secret, mfa_backup_codes FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1 LIMIT 1")
      .get() as { id: number; mfa_enabled: number | null; mfa_secret: string | null; mfa_backup_codes: string | null } | undefined;
    if (admin) {
      adminId = admin.id;
      originalUserMfa = {
        mfa_enabled: admin.mfa_enabled,
        mfa_secret: admin.mfa_secret,
        mfa_backup_codes: admin.mfa_backup_codes,
      };
    }
  });

  afterAll(() => {
    if (original) {
      sqlite
        .prepare(
          'UPDATE clinic_settings SET pin_hash = ?, mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE id = 1'
        )
        .run(original.pin_hash, original.mfa_enabled, original.mfa_secret, original.mfa_backup_codes);
    }
    sqlite
      .prepare('UPDATE staff_users SET mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE id = ?')
      .run(
        originalUserMfa?.mfa_enabled ?? 0,
        originalUserMfa?.mfa_secret ?? null,
        originalUserMfa?.mfa_backup_codes ?? null,
        adminId
      );
    sqlite.prepare('DELETE FROM mfa_enrollments').run();
    sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE 'mfa-enroll:%'").run();
  });

  beforeEach(() => {
    storedCookies = {
      [SESSION_COOKIE_NAME]: createSessionToken('admin_doctor', adminId, '127.0.0.1'),
    };
    sqlite
      .prepare(
        "UPDATE clinic_settings SET pin_hash = ?, mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE id = 1"
      )
      .run(hashPin('1234'));
    sqlite
      .prepare('UPDATE staff_users SET mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE id = ?')
      .run(adminId);
    sqlite.prepare('DELETE FROM mfa_enrollments').run();
    sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE 'mfa-enroll:%'").run();
  });

  it('generates enrollment server-side and never returns hashed recovery codes to the browser', async () => {
    const result = await setupMfaAction();

    expect(result.success).toBe(true);
    expect(result.enrollmentToken).toBeTruthy();
    expect(result.secret).toBeTruthy();
    expect(result.qrCodeDataUrl).toContain('data:image');
    expect(result.backupCodes).toHaveLength(5);
    expect('hashedBackupCodes' in result).toBe(false);

    const enrollment = getMfaEnrollment(result.enrollmentToken!);
    expect(enrollment).toBeDefined();
    expect(getMfaEnrollmentSecret(enrollment!)).toBe(result.secret);
    expect(enrollment!.secret).not.toBe(result.secret); // encrypted at rest
    expect(JSON.parse(enrollment!.backup_codes)).toHaveLength(5);
    // Only a hash of the opaque token is persisted.
    expect(enrollment!.token_hash).toBe(hashEnrollmentToken(result.enrollmentToken!));
    expect(enrollment!.token_hash).not.toBe(result.enrollmentToken);
  });

  it('binds enrollment to the doctor identity and exact session', async () => {
    const result = await setupMfaAction();
    const enrollment = getMfaEnrollment(result.enrollmentToken!)!;
    const ownerKey = `user:${adminId}`;
    const sameSession = hashSessionToken(storedCookies[SESSION_COOKIE_NAME]);

    expect(validateEnrollmentBinding(enrollment, ownerKey, sameSession)).toBeNull();
    expect(validateEnrollmentBinding(enrollment, ownerKey, hashSessionToken('other-session'))).toMatch(
      /could not be verified/
    );
    expect(validateEnrollmentBinding(enrollment, 'user:999', sameSession)).toMatch(
      /could not be verified/
    );
  });

  it('rejects expired enrollments and locks repeated failed verification', async () => {
    const enrollmentInput = {
      ownerKey: `user:${adminId}`,
      sessionHash: hashSessionToken(storedCookies[SESSION_COOKIE_NAME]),
      secret: 'JBSWY3DPEHPK3PXP',
      backupCodes: [],
    };

    const expiredToken = createMfaEnrollment(enrollmentInput);
    const expiredRow = getMfaEnrollment(expiredToken)!;
    sqlite.prepare('UPDATE mfa_enrollments SET expires_at = ? WHERE token_hash = ?').run(1, expiredRow.token_hash);
    expect(
      validateEnrollmentBinding(getMfaEnrollment(expiredToken)!, `user:${adminId}`, expiredRow.session_hash)
    ).toMatch(/expired/);
    // Validation prunes the expired enrollment.
    expect(getMfaEnrollment(expiredToken)).toBeUndefined();

    const token = createMfaEnrollment(enrollmentInput);
    let last = { isLocked: false, remainingAttempts: 5 };
    for (let i = 0; i < 5; i++) last = recordEnrollmentFailure(getMfaEnrollment(token)!);
    expect(last.isLocked).toBe(true);
    expect(last.remainingAttempts).toBe(0);
    expect(getMfaEnrollment(token)!.locked_until).toBeGreaterThan(Date.now());
  });

  it('activates 2FA only after a live TOTP code and Doctor PIN are verified, then cleans up', async () => {
    const setup = await setupMfaAction();
    const enrollment = getMfaEnrollment(setup.enrollmentToken!)!;
    const enrolledSecret = getMfaEnrollmentSecret(enrollment);
    const goodCode = generateTotpCode(enrolledSecret);

    const badPin = await confirmAndEnableMfaAction(setup.enrollmentToken!, goodCode, '9999');
    expect(badPin.success).toBe(false);
    expect(badPin.message).toMatch(/Incorrect Doctor PIN/);

    const badCode = await confirmAndEnableMfaAction(setup.enrollmentToken!, '000000', '1234');
    expect(badCode.success).toBe(false);
    expect(badCode.message).toMatch(/Verification code incorrect/);

    const settingsBefore = sqlite
      .prepare('SELECT mfa_enabled FROM clinic_settings WHERE id = 1')
      .get() as { mfa_enabled: number };
    expect(settingsBefore.mfa_enabled).toBe(0);

    const activated = await confirmAndEnableMfaAction(setup.enrollmentToken!, goodCode, '1234');
    expect(activated.success).toBe(true);

    const settingsAfter = sqlite
      .prepare('SELECT mfa_enabled, mfa_secret, mfa_backup_codes FROM clinic_settings WHERE id = 1')
      .get() as { mfa_enabled: number; mfa_secret: string; mfa_backup_codes: string };
    expect(settingsAfter.mfa_enabled).toBe(1);
    expect(settingsAfter.mfa_secret).toMatch(/^enc:v4:/);
    expect(decryptPhi(settingsAfter.mfa_secret)).toBe(enrolledSecret);
    expect(settingsAfter.mfa_backup_codes).toBe(enrollment.backup_codes);
    expect(getMfaEnrollment(setup.enrollmentToken!)).toBeUndefined();

    // Re-enrollment is refused while 2FA is active.
    const repeat = await setupMfaAction();
    expect(repeat.success).toBe(false);
    expect(repeat.error).toMatch(/already active/);

    const deactivated = await disableMfaAction('1234');
    expect(deactivated.success).toBe(true);
    const cleared = sqlite
      .prepare('SELECT mfa_enabled, mfa_secret, mfa_backup_codes FROM clinic_settings WHERE id = 1')
      .get() as { mfa_enabled: number; mfa_secret: string | null; mfa_backup_codes: string | null };
    expect(cleared.mfa_enabled).toBe(0);
    expect(cleared.mfa_secret).toBeNull();
    expect(cleared.mfa_backup_codes).toBeNull();
  });

  it('accepts the doctor login password as re-authentication when the desk PIN is unknown', async () => {
    const admin = sqlite
      .prepare('SELECT password_hash FROM staff_users WHERE id = ?')
      .get(adminId) as { password_hash: string | null };
    const originalPasswordHash = admin.password_hash;

    try {
      sqlite
        .prepare("UPDATE staff_users SET password_hash = ? WHERE id = ?")
        .run(hashPin('Doctor@2026!'), adminId);
      // The desk PIN exists but is unknown to this doctor; only the password works.
      sqlite.prepare('UPDATE clinic_settings SET pin_hash = ? WHERE id = 1').run(hashPin('SecretDeskPin'));

      const setup = await setupMfaAction();
      const enrollment = getMfaEnrollment(setup.enrollmentToken!)!;
      const code = generateTotpCode(getMfaEnrollmentSecret(enrollment));

      const rejected = await confirmAndEnableMfaAction(setup.enrollmentToken!, code, 'UnknownDeskPin99');
      expect(rejected.success).toBe(false);

      const activated = await confirmAndEnableMfaAction(setup.enrollmentToken!, code, 'Doctor@2026!');
      expect(activated.success).toBe(true);
    } finally {
      sqlite
        .prepare('UPDATE staff_users SET password_hash = ? WHERE id = ?')
        .run(originalPasswordHash, adminId);
    }
  });

  it('refuses client-supplied secrets without a pending server enrollment', async () => {
    const forged = await confirmAndEnableMfaAction('not-a-real-token', '123456', '1234');
    expect(forged.success).toBe(false);
    expect(forged.message).toMatch(/expired|could not be verified/);
  });
});
