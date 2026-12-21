/**
 * Client-safe role primitives.
 *
 * This module intentionally has NO server-only imports (db, crypto, fs, child_process)
 * so it can be used from Client Components such as MobileNavigation.
 */

export type UserRole =
  | 'admin_doctor'
  | 'doctor'
  | 'nurse'
  | 'receptionist'
  | 'lab_technician'
  | 'pharmacist'
  | 'manager';

const VALID_ROLES: readonly string[] = [
  'admin_doctor',
  'doctor',
  'nurse',
  'receptionist',
  'lab_technician',
  'pharmacist',
  'manager',
];

export function isValidUserRole(role: string): role is UserRole {
  return VALID_ROLES.includes(role);
}
