import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { requireStepUpAuth } from '@/lib/auth';
import { sqlite } from '@/db';
import { generateBase32Secret, generateTotpCode } from '@/lib/totp';

type SettingsSnapshot = {
  mfa_enabled: number | null;
  mfa_secret: string | null;
  mfa_backup_codes: string | null;
};

let original: SettingsSnapshot | undefined;
const secret = generateBase32Secret(20);

describe('step-up MFA gate', () => {
  beforeAll(() => {
    original = sqlite
      .prepare('SELECT mfa_enabled, mfa_secret, mfa_backup_codes FROM clinic_settings WHERE id = 1')
      .get() as SettingsSnapshot;
  });

  afterAll(() => {
    if (original) {
      sqlite
        .prepare('UPDATE clinic_settings SET mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE id = 1')
        .run(original.mfa_enabled, original.mfa_secret, original.mfa_backup_codes);
    }
  });

  beforeEach(() => {
    sqlite
      .prepare("UPDATE clinic_settings SET mfa_enabled = 1, mfa_secret = ?, mfa_backup_codes = '[]' WHERE id = 1")
      .run(secret);
    sqlite
      .prepare('UPDATE staff_users SET mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE id = 1')
      .run();
  });

  it('rejects sensitive operations without a second factor', async () => {
    await expect(requireStepUpAuth()).rejects.toThrow('STEP_UP_MFA_REQUIRED');
  });

  it('rejects an invalid authenticator code', async () => {
    await expect(requireStepUpAuth('000000')).rejects.toThrow('STEP_UP_MFA_INVALID');
  });

  it('accepts a valid authenticator code', async () => {
    await expect(requireStepUpAuth(generateTotpCode(secret))).resolves.toBeUndefined();
  });
});
