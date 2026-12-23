import { sqlite } from '@/db';
import { revalidatePath } from 'next/cache';
import {
  hashPin,
  getCurrentUserRole,
  isAuthenticated,
  UserRole,
  isDoctor,
} from '@/lib/auth';
import { SafeStaffUser } from '@/types';
import { logAuditEvent } from '@/lib/audit';
import { validateCredentialPolicy } from '@/lib/crypto-storage';

export interface CreateStaffUserInput {
  loginId: string;
  password: string;
  name: string;
  role: UserRole;
  subRole?: string;
  department?: string;
  phone?: string;
  email?: string;
  qualifications?: string;
  regNumber?: string;
}

export interface UpdateStaffUserInput {
  name: string;
  role: UserRole;
  subRole?: string;
  department?: string;
  phone?: string;
  email?: string;
  qualifications?: string;
  regNumber?: string;
  newPassword?: string;
}


/**
 * Returns all registered staff profiles (safe view without password hashes)
 */
export async function getStaffUsersImpl(): Promise<SafeStaffUser[]> {
  if (!(await isAuthenticated())) {
    return [];
  }
  const currentRole = await getCurrentUserRole();
  if (!isDoctor(currentRole)) {
    return [];
  }

  try {
    const rows = sqlite
      .prepare(
        "SELECT id, login_id as loginId, name, role, sub_role as subRole, department, phone, email, qualifications, reg_number as regNumber, is_active as isActive, password_updated_at as passwordUpdatedAt, last_login_at as lastLoginAt, created_at as createdAt FROM staff_users ORDER BY role = 'admin_doctor' DESC, id ASC"
      )
      .all() as {
        id: number;
        loginId: string;
        name: string;
        role: UserRole;
        subRole?: string | null;
        department?: string | null;
        phone?: string | null;
        email?: string | null;
        qualifications?: string | null;
        regNumber?: string | null;
        isActive: number;
        passwordUpdatedAt?: number | null;
        lastLoginAt?: number | null;
        createdAt?: number | null;
      }[];

    return rows.map((r) => ({
      ...r,
      isActive: Boolean(r.isActive),
      passwordUpdatedAt: r.passwordUpdatedAt || null,
      lastLoginAt: r.lastLoginAt ? new Date(r.lastLoginAt) : null,
      createdAt: r.createdAt ? new Date(r.createdAt) : null,
    }));
  } catch (err) {
    console.error('Failed to get staff users:', err);
    return [];
  }
}

/**
 * Authenticated staff persona lookup (never exposes staff login IDs or roles to unauthenticated callers).
 */
export async function getActiveStaffUsersForLoginImpl(): Promise<SafeStaffUser[]> {
  if (!(await isAuthenticated())) {
    return [];
  }
  try {
    const rows = sqlite
      .prepare(
        "SELECT id, login_id as loginId, name, role, sub_role as subRole, department FROM staff_users WHERE is_active = 1 AND password_hash NOT LIKE 'DISABLED:%' AND password_hash IS NOT NULL ORDER BY role = 'admin_doctor' DESC, id ASC"
      )
      .all() as {
        id: number;
        loginId: string;
        name: string;
        role: UserRole;
        subRole?: string | null;
        department?: string | null;
      }[];

    return rows.map((r) => ({
      id: r.id,
      loginId: r.loginId,
      name: r.name,
      role: r.role,
      subRole: r.subRole || null,
      department: r.department || null,
      phone: null,
      email: null,
      qualifications: null,
      regNumber: null,
      isActive: true,
      passwordUpdatedAt: null,
      lastLoginAt: null,
      createdAt: null,
    }));
  } catch (err) {
    console.error('Failed to get active staff users for login:', err);
    return [];
  }
}

/**
 * Creates a new staff member profile with dedicated Login ID & Password
 * Protected: Admin Doctor authority required
 */
export async function createStaffUserImpl(
  input: CreateStaffUserInput
): Promise<{ success: boolean; error?: string; userId?: number }> {
  if (!(await isAuthenticated())) {
    return { success: false, error: 'Unauthorized: Authentication required.' };
  }
  const currentRole = await getCurrentUserRole();
  if (currentRole !== 'admin_doctor') {
    return { success: false, error: 'Unauthorized: Only the Chief Medical Officer (Admin Doctor) can create new staff profiles.' };
  }

  const cleanLoginId = input.loginId.trim().toLowerCase();
  if (!cleanLoginId || cleanLoginId.length < 3) {
    return { success: false, error: 'Login ID must be at least 3 characters long.' };
  }

  if (!input.name.trim()) {
    return { success: false, error: 'Staff member name is required.' };
  }

  if (!input.password) {
    return { success: false, error: 'Password is required.' };
  }

  const policy = validateCredentialPolicy(input.password, { minLength: 8, requireComplexity: true });
  if (!policy.valid) {
    return {
      success: false,
      error: policy.reason || 'Password must be at least 8 characters long and contain both letters and numbers.',
    };
  }

  const forbiddenDefaults = ['admin123', 'doctor123', 'nurse123', 'reception123', 'lab123', 'password123'];
  if (forbiddenDefaults.includes(input.password.toLowerCase())) {
    return { success: false, error: 'Cannot use a factory default or common demo password.' };
  }

  const existing = sqlite.prepare('SELECT id FROM staff_users WHERE LOWER(login_id) = ?').get(cleanLoginId);
  if (existing) {
    return { success: false, error: `Login ID '${cleanLoginId}' is already in use by another staff member.` };
  }

  try {
    const passwordHash = hashPin(input.password);
    const now = Date.now();
    const result = sqlite
      .prepare(`
        INSERT INTO staff_users (login_id, password_hash, name, role, sub_role, department, phone, email, qualifications, reg_number, is_active, password_updated_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
      `)
      .run(
        cleanLoginId,
        passwordHash,
        input.name.trim(),
        input.role,
        input.subRole?.trim() || null,
        input.department?.trim() || null,
        input.phone?.trim() || null,
        input.email?.trim() || null,
        input.qualifications?.trim() || null,
        input.regNumber?.trim() || null,
        now,
        now
      );

    const newId = Number(result.lastInsertRowid);

    await logAuditEvent({
      action: 'STAFF_USER_CREATED',
      actorRole: currentRole === 'admin_doctor' ? 'ADMIN_DOCTOR' : 'DOCTOR',
      details: `Created new staff user '${input.name.trim()}' with role ${input.role} (${cleanLoginId})`,
      status: 'SUCCESS',
    });

    revalidatePath('/settings');
    return { success: true, userId: newId };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to create staff member.' };
  }
}

/**
 * Updates staff member details or resets their password
 * Protected: Admin Doctor or Doctor authority required
 */
export async function updateStaffUserImpl(
  id: number,
  input: UpdateStaffUserInput
): Promise<{ success: boolean; error?: string }> {
  if (!(await isAuthenticated())) {
    return { success: false, error: 'Unauthorized: Authentication required.' };
  }
  const currentRole = await getCurrentUserRole();
  if (currentRole !== 'admin_doctor') {
    return { success: false, error: 'Unauthorized: Only the Chief Medical Officer (Admin Doctor) can update staff profiles.' };
  }

  try {
    const now = Date.now();

    // Prevent demoting the sole active Admin Doctor
    if (input.role !== 'admin_doctor') {
      const targetUser = sqlite.prepare('SELECT role FROM staff_users WHERE id = ?').get(id) as { role: string } | undefined;
      if (targetUser?.role === 'admin_doctor') {
        const adminCount = sqlite
          .prepare("SELECT COUNT(*) as count FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1")
          .get() as { count: number };
        if (adminCount.count <= 1) {
          return { success: false, error: 'Cannot demote the sole active Admin Doctor account. Assign another Admin Doctor first.' };
        }
      }
    }

    if (input.newPassword && input.newPassword.trim().length > 0) {
      const trimmedPwd = input.newPassword.trim();
      const policy = validateCredentialPolicy(trimmedPwd, { minLength: 8, requireComplexity: true });
      if (!policy.valid) {
        return {
          success: false,
          error: policy.reason || 'Password must be at least 8 characters long and contain both letters and numbers.',
        };
      }

      const forbiddenDefaults = ['admin123', 'doctor123', 'nurse123', 'reception123', 'lab123', 'password123'];
      if (forbiddenDefaults.includes(trimmedPwd.toLowerCase())) {
        return { success: false, error: 'Cannot use a factory default or common demo password.' };
      }

      const newHash = hashPin(trimmedPwd);
      sqlite
        .prepare(`
          UPDATE staff_users
          SET name = ?, role = ?, sub_role = ?, department = ?, phone = ?, email = ?, qualifications = ?, reg_number = ?, password_hash = ?, password_updated_at = ?
          WHERE id = ?
        `)
        .run(
          input.name.trim(),
          input.role,
          input.subRole?.trim() || null,
          input.department?.trim() || null,
          input.phone?.trim() || null,
          input.email?.trim() || null,
          input.qualifications?.trim() || null,
          input.regNumber?.trim() || null,
          newHash,
          now,
          id
        );
    } else {
      sqlite
        .prepare(`
          UPDATE staff_users
          SET name = ?, role = ?, sub_role = ?, department = ?, phone = ?, email = ?, qualifications = ?, reg_number = ?
          WHERE id = ?
        `)
        .run(
          input.name.trim(),
          input.role,
          input.subRole?.trim() || null,
          input.department?.trim() || null,
          input.phone?.trim() || null,
          input.email?.trim() || null,
          input.qualifications?.trim() || null,
          input.regNumber?.trim() || null,
          id
        );
    }

    await logAuditEvent({
      action: 'STAFF_USER_UPDATED',
      actorRole: currentRole === 'admin_doctor' ? 'ADMIN_DOCTOR' : 'DOCTOR',
      details: `Updated staff profile id=${id} ('${input.name.trim()}', role: ${input.role})`,
      status: 'SUCCESS',
    });

    revalidatePath('/settings');
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update staff member.' };
  }
}


/**
 * Toggles active/inactive status of a staff member
 * Protected: Admin Doctor authority required
 */
export async function toggleStaffUserStatusImpl(
  id: number,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  if (!(await isAuthenticated())) {
    return { success: false, error: 'Unauthorized: Authentication required.' };
  }
  const currentRole = await getCurrentUserRole();
  if (currentRole !== 'admin_doctor') {
    return { success: false, error: 'Unauthorized: Only the Chief Medical Officer (Admin Doctor) can change account status.' };
  }

  // Prevent disabling the last admin doctor
  if (!isActive) {
    const adminCount = sqlite
      .prepare("SELECT COUNT(*) as count FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1")
      .get() as { count: number };
    const target = sqlite.prepare('SELECT role FROM staff_users WHERE id = ?').get(id) as { role: string } | undefined;
    if (target?.role === 'admin_doctor' && adminCount.count <= 1) {
      return { success: false, error: 'Cannot deactivate the sole active Admin Doctor account.' };
    }
  }

  try {
    sqlite.prepare('UPDATE staff_users SET is_active = ? WHERE id = ?').run(isActive ? 1 : 0, id);
    await logAuditEvent({
      action: 'STAFF_USER_UPDATED',
      actorRole: currentRole === 'admin_doctor' ? 'ADMIN_DOCTOR' : 'DOCTOR',
      details: `Changed staff account id=${id} status to ${isActive ? 'ACTIVE' : 'DEACTIVATED'}`,
      status: 'SUCCESS',
    });
    revalidatePath('/settings');
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update status.' };
  }
}

/**
 * Permanently removes a staff member profile
 * Protected: Admin Doctor or Doctor authority required
 */
export async function deleteStaffUserImpl(id: number): Promise<{ success: boolean; error?: string }> {
  if (!(await isAuthenticated())) {
    return { success: false, error: 'Unauthorized: Authentication required.' };
  }
  const currentRole = await getCurrentUserRole();
  if (currentRole !== 'admin_doctor') {
    return { success: false, error: 'Unauthorized: Only the Chief Medical Officer (Admin Doctor) can delete staff accounts.' };
  }

  const target = sqlite.prepare('SELECT role, name FROM staff_users WHERE id = ?').get(id) as { role: string; name: string } | undefined;
  if (!target) {
    return { success: false, error: 'Staff member not found.' };
  }

  if (target.role === 'admin_doctor') {
    const adminCount = sqlite
      .prepare("SELECT COUNT(*) as count FROM staff_users WHERE role = 'admin_doctor'")
      .get() as { count: number };
    if (adminCount.count <= 1) {
      return { success: false, error: 'Cannot delete the sole Admin Doctor account.' };
    }
  }

  try {
    sqlite.prepare('DELETE FROM staff_users WHERE id = ?').run(id);
    await logAuditEvent({
      action: 'STAFF_USER_DELETED',
      actorRole: currentRole === 'admin_doctor' ? 'ADMIN_DOCTOR' : 'DOCTOR',
      details: `Deleted staff profile id=${id} (${target.name})`,
      status: 'SUCCESS',
    });
    revalidatePath('/settings');
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete staff member.' };
  }
}

/**
 * Targeted session revocation for a compromised staff account (MITRE T1078.004)
 */
export async function revokeStaffSessionImpl(userId: number): Promise<{ success: boolean; error?: string }> {
  if (!(await isAuthenticated())) {
    return { success: false, error: 'Unauthorized: Authentication required.' };
  }
  const currentRole = await getCurrentUserRole();
  if (currentRole !== 'admin_doctor') {
    return { success: false, error: 'Unauthorized: Only the Chief Medical Officer (Admin Doctor) can revoke staff sessions.' };
  }
  const { revokeStaffSessions } = await import('@/lib/auth');
  revokeStaffSessions(userId);
  await logAuditEvent({
    action: 'SECURITY_ALERT_TRIGGERED',
    actorRole: currentRole === 'admin_doctor' ? 'ADMIN_DOCTOR' : 'DOCTOR',
    details: `Targeted session revocation executed for staff user id=${userId}`,
    status: 'WARNING',
  });
  revalidatePath('/settings');
  return { success: true };
}

