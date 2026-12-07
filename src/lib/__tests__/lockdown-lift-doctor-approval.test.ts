import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  findFirst: vi.fn(),
  update: vi.fn(),
  set: vi.fn(),
  where: vi.fn(),
  prepare: vi.fn(),
  all: vi.fn(),
  verifyPinHash: vi.fn(),
  verifyTotp: vi.fn(),
  verifyBackup: vi.fn(),
  logAudit: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    query: { clinicSettings: { findFirst: h.findFirst } },
    update: h.update,
  },
  sqlite: { prepare: h.prepare },
}));

vi.mock('@/lib/audit', () => ({
  logAuditEvent: h.logAudit,
  computeAuditTrailIntegrityHash: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  verifyPinHash: h.verifyPinHash,
  getSessionSecret: vi.fn(),
  safeCompare: vi.fn(),
}));

vi.mock('@/lib/totp', () => ({
  verifyTotpToken: h.verifyTotp,
  verifyAndConsumeBackupCode: h.verifyBackup,
}));

import { liftEmergencyLockdown } from '@/lib/security-engine';

const baseSettings = {
  pinHash: null,
  mfaEnabled: false,
  mfaSecret: null,
  mfaBackupCodes: null,
};

describe('lockdown lift doctor approval', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.update.mockReturnValue({ set: h.set });
    h.set.mockReturnValue({ where: h.where });
    h.where.mockResolvedValue(undefined);
    h.prepare.mockReturnValue({ all: h.all });
    h.verifyPinHash.mockReturnValue(false);
    h.verifyTotp.mockReturnValue(false);
    h.verifyBackup.mockReturnValue({ valid: false, remainingHashedCodesJson: '[]' });
    h.logAudit.mockResolvedValue(undefined);
    h.all.mockReturnValue([]);
  });

  it('rejects an empty PIN even when no master PIN is configured', async () => {
    h.findFirst.mockResolvedValue({ ...baseSettings });

    const result = await liftEmergencyLockdown('');

    expect(result.success).toBe(false);
    expect(result.error).toContain('required');
    expect(h.update).not.toHaveBeenCalled();
  });

  it('accepts a verified active doctor credential when the master PIN is absent', async () => {
    h.findFirst.mockResolvedValue({ ...baseSettings });
    h.all.mockReturnValue([{ password_hash: 'scrypt:v1:salt:hash' }]);
    h.verifyPinHash.mockReturnValue(true);

    const result = await liftEmergencyLockdown('DoctorCredential123!');

    expect(result.success).toBe(true);
    expect(h.verifyPinHash).toHaveBeenCalled();
    expect(h.update).toHaveBeenCalled();
  });

  it('requires and verifies a TOTP code when MFA is enabled', async () => {
    h.findFirst.mockResolvedValue({
      ...baseSettings,
      pinHash: 'scrypt:v1:salt:hash',
      mfaEnabled: true,
      mfaSecret: 'JBSWY3DPEHPK3PXP',
    });
    h.verifyPinHash.mockReturnValue(true);
    h.verifyTotp.mockReturnValue(true);

    const result = await liftEmergencyLockdown('DoctorCredential123!', '123456');

    expect(result.success).toBe(true);
    expect(h.verifyTotp).toHaveBeenCalledWith('123456', 'JBSWY3DPEHPK3PXP');
    expect(h.update).toHaveBeenCalled();
  });

  it('rejects a valid doctor credential when MFA is enabled but no code is supplied', async () => {
    h.findFirst.mockResolvedValue({
      ...baseSettings,
      pinHash: 'scrypt:v1:salt:hash',
      mfaEnabled: true,
      mfaSecret: 'JBSWY3DPEHPK3PXP',
    });
    h.verifyPinHash.mockReturnValue(true);

    const result = await liftEmergencyLockdown('DoctorCredential123!', '');

    expect(result.success).toBe(false);
    expect(result.error).toContain('Authenticator code');
    expect(h.update).not.toHaveBeenCalled();
  });
});
