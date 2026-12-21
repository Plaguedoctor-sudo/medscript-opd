import { describe, expect, it, vi } from 'vitest';

const { requirePermissionMock, liftMock } = vi.hoisted(() => ({
  requirePermissionMock: vi.fn(),
  liftMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  requirePermission: requirePermissionMock,
  isDoctor: (role: string) => role === 'doctor' || role === 'admin_doctor',
  requireAuth: vi.fn(),
  getCurrentUserRole: vi.fn(),
  getCurrentUser: vi.fn(),
}));

vi.mock('@/lib/security-engine', () => ({
  getSecurityAlerts: vi.fn(),
  acknowledgeAlert: vi.fn(),
  acknowledgeAllAlerts: vi.fn(),
  triggerSecurityTestIncident: vi.fn(),
  getLockdownStatus: vi.fn(),
  triggerEmergencyLockdown: vi.fn(),
  liftEmergencyLockdown: liftMock,
  toggleDeceptionMode: vi.fn(),
}));

vi.mock('@/lib/audit', () => ({ logAuditEvent: vi.fn() }));
vi.mock('@/db', () => ({ sqlite: { prepare: vi.fn() } }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { liftEmergencyLockdownAction } from '@/app/actions/security-alert-actions';

describe('lockdown lift server-action authorization guard', () => {
  it('rejects callers without a verified session', async () => {
    requirePermissionMock.mockRejectedValueOnce(new Error('Unauthorized'));
    liftMock.mockClear();

    const result = await liftEmergencyLockdownAction('1234');

    expect(result.success).toBe(false);
    expect(liftMock).not.toHaveBeenCalled();
  });

  it('rejects authenticated non-doctor roles', async () => {
    requirePermissionMock.mockResolvedValueOnce('receptionist');
    liftMock.mockClear();

    const result = await liftEmergencyLockdownAction('1234');

    expect(result.success).toBe(false);
    expect(result.error).toContain('Doctor authorization');
    expect(liftMock).not.toHaveBeenCalled();
  });

  it('allows a doctor-authorized request to reach the security engine', async () => {
    requirePermissionMock.mockResolvedValueOnce('doctor');
    liftMock.mockResolvedValueOnce({ success: false, error: 'Invalid PIN' });

    const result = await liftEmergencyLockdownAction('1234');

    expect(liftMock).toHaveBeenCalledWith('1234', undefined);
    expect(result.success).toBe(false);
  });
});
