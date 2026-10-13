/**
 * Declarative Role-Based Access Control (RBAC) Permission Matrix
 */

export type Role = 'admin' | 'manager' | 'operator' | 'auditor' | 'user';

export type Permission =
  | 'user:create' | 'user:manage' | 'user:view'
  | 'data:create' | 'data:edit' | 'data:delete' | 'data:view'
  | 'financial:manage' | 'financial:view'
  | 'audit:export' | 'audit:view'
  | 'settings:security' | 'system:backup';

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: [
    'user:create', 'user:manage', 'user:view',
    'data:create', 'data:edit', 'data:delete', 'data:view',
    'financial:manage', 'financial:view',
    'audit:export', 'audit:view',
    'settings:security', 'system:backup',
  ],
  manager: [
    'user:view',
    'data:create', 'data:edit', 'data:view',
    'financial:manage', 'financial:view',
    'audit:view',
  ],
  operator: [
    'data:create', 'data:view',
    'financial:view',
  ],
  auditor: [
    'user:view',
    'data:view',
    'financial:view',
    'audit:export', 'audit:view',
  ],
  user: [
    'data:view',
  ],
};

/**
 * Authoritative permission evaluation engine
 */
export function canDo(role: string | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  if (role === 'admin') return true;
  return (ROLE_PERMISSIONS as Record<string, Permission[]>)[role]?.includes(permission) ?? false;
}
