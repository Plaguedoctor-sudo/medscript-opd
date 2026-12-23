import { db, sqlite } from '@/db';
import { clinicSettings } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { encryptPhiV4, decryptPhiStrict } from '@/lib/crypto-storage';
import { verifyAndConsumeBackupCode, verifyTotpToken } from '@/lib/totp';

export interface EffectiveMfaState {
  enabled: boolean;
  secret: string | null;
  backupCodesJson: string | null;
  source: 'user' | 'clinic' | 'none';
  sourceUserId: number | null;
}

function hasAnyPerUserMfa(): boolean {
  try {
    const row = sqlite
      .prepare('SELECT 1 FROM staff_users WHERE mfa_enabled = 1 AND mfa_secret IS NOT NULL AND is_active = 1 LIMIT 1')
      .get();
    return Boolean(row);
  } catch {
    return false;
  }
}

/**
 * Resolves the authoritative MFA configuration for a specific staff account.
 * Per-user secrets stored on `staff_users` always take precedence and isolate
 * individual clinicians from sharing a single TOTP authenticator.
 */
export async function resolveEffectiveMfa(userId?: number | null): Promise<EffectiveMfaState> {
  let userRole: string | undefined;

  if (userId && userId > 0) {
    try {
      const staff = sqlite
        .prepare('SELECT role, mfa_enabled, mfa_secret, mfa_backup_codes FROM staff_users WHERE id = ? AND is_active = 1')
        .get(userId) as
        | {
            role?: string;
            mfa_enabled?: number | boolean | null;
            mfa_secret?: string | null;
            mfa_backup_codes?: string | null;
          }
        | undefined;
      userRole = staff?.role;

      if (staff && Boolean(staff.mfa_enabled) && staff.mfa_secret) {
        return {
          enabled: true,
          secret: decryptPhiStrict(staff.mfa_secret),
          backupCodesJson: staff.mfa_backup_codes ?? null,
          source: 'user',
          sourceUserId: userId,
        };
      }
    } catch {
      // Fallback safely if unit tests mock SQLite without staff MFA columns
    }
  }

  // When any clinician has enrolled personal MFA, non-admin accounts must not
  // inherit the legacy clinic-wide MFA secret from clinic_settings.
  if (userId && hasAnyPerUserMfa() && userRole !== 'admin_doctor') {
    return {
      enabled: false,
      secret: null,
      backupCodesJson: null,
      source: 'none',
      sourceUserId: null,
    };
  }

  const settings = await db.query.clinicSettings.findFirst({
    where: eq(clinicSettings.id, 1),
  });

  if (settings?.mfaEnabled && settings.mfaSecret) {
    return {
      enabled: true,
      secret: decryptPhiStrict(settings.mfaSecret),
      backupCodesJson: settings.mfaBackupCodes ?? null,
      source: 'clinic',
      sourceUserId: userId ?? null,
    };
  }

  return {
    enabled: false,
    secret: null,
    backupCodesJson: null,
    source: 'none',
    sourceUserId: null,
  };
}

/**
 * Verifies a 6-digit TOTP or single-use recovery code against the resolved state,
 * atomically consuming recovery codes only on the authoritative owner record.
 */
export async function verifyAndConsumeMfaCode(
  code: string,
  state: EffectiveMfaState
): Promise<{ valid: boolean; usedBackupCode: boolean }> {
  const clean = (code || '').trim();
  if (!state.enabled || !state.secret || !clean) {
    return { valid: false, usedBackupCode: false };
  }

  if (/^\d{6}$/.test(clean) && verifyTotpToken(clean, state.secret)) {
    return { valid: true, usedBackupCode: false };
  }

  if (state.backupCodesJson) {
    const backupResult = verifyAndConsumeBackupCode(clean, state.backupCodesJson);
    if (backupResult.valid) {
      if (state.source === 'user' && state.sourceUserId) {
        sqlite
          .prepare('UPDATE staff_users SET mfa_backup_codes = ? WHERE id = ?')
          .run(backupResult.remainingHashedCodesJson, state.sourceUserId);
      } else if (state.source === 'clinic') {
        await db
          .update(clinicSettings)
          .set({ mfaBackupCodes: backupResult.remainingHashedCodesJson })
          .where(eq(clinicSettings.id, 1));
      }
      return { valid: true, usedBackupCode: true };
    }
  }

  return { valid: false, usedBackupCode: false };
}

/**
 * Persists MFA enrollment on the clinician's personal staff_users row (encrypted at rest).
 * Mirrors to clinic_settings only for admin_doctor / desk-level master PIN compatibility.
 */
export async function enablePerUserMfa(params: {
  userId?: number | null;
  role: string;
  secret: string;
  backupCodesJson: string;
}): Promise<void> {
  const encryptedSecret = encryptPhiV4(params.secret);

  if (params.userId && params.userId > 0) {
    sqlite
      .prepare('UPDATE staff_users SET mfa_enabled = 1, mfa_secret = ?, mfa_backup_codes = ? WHERE id = ?')
      .run(encryptedSecret, params.backupCodesJson, params.userId);
  }

  if (!params.userId || params.role === 'admin_doctor') {
    await db
      .update(clinicSettings)
      .set({
        mfaEnabled: true,
        mfaSecret: encryptedSecret,
        mfaBackupCodes: params.backupCodesJson,
      })
      .where(eq(clinicSettings.id, 1));
  }
}

/**
 * Clears MFA enrollment for the specific clinician account (and clinic master settings if admin_doctor).
 */
export async function disablePerUserMfa(params: {
  userId?: number | null;
  role: string;
}): Promise<void> {
  if (params.userId && params.userId > 0) {
    sqlite
      .prepare('UPDATE staff_users SET mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE id = ?')
      .run(params.userId);
  }

  if (!params.userId || params.role === 'admin_doctor') {
    await db
      .update(clinicSettings)
      .set({
        mfaEnabled: false,
        mfaSecret: null,
        mfaBackupCodes: null,
      })
      .where(eq(clinicSettings.id, 1));
  }
}
