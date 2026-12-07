/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Anti-Diversion & Controlled Substance Dual-Custody Engine.
 *
 * Implements two-person integrity (TPI) dual-custody verification for high-potency
 * narcotics, Schedule H1, Schedule X pharmaceuticals, and inpatient eMAR bedside disposal.
 */

import { sqlite } from '@/db';
import { verifyPinHash } from '@/lib/auth';
export {
  SCHEDULE_H1_DRUG_NAMES,
  NARCOTIC_AND_SCHEDULE_X_DRUGS,
  isScheduleH1Drug,
  isControlledSubstance,
} from './controlled-substances';
import { isControlledSubstance } from './controlled-substances';

export interface SecondaryStaffVerificationResult {
  success: boolean;
  staff?: {
    id: number;
    name: string;
    role: string;
    loginId?: string;
  };
  error?: string;
}

/**
 * Verifies secondary authorization PIN for dual-custody verification.
 * Enforces two-person rule: the witness/co-signer MUST be an independent, distinct
 * staff member with authorized role permissions (e.g. Doctor, Manager, or Secondary Nurse).
 */
export function verifySecondaryStaffPin(params: {
  pin: string;
  allowedRoles?: string[];
  excludedUserId?: number;
}): SecondaryStaffVerificationResult {
  const cleanPin = (params.pin || '').trim();
  if (!cleanPin) {
    return {
      success: false,
      error: 'Dual-custody witness PIN is required for controlled substance operations.',
    };
  }

  const allowedRoles = params.allowedRoles || ['doctor', 'admin_doctor', 'nurse', 'manager'];

  try {
    // 1. Verify against active staff users in database
    const staffRows = sqlite
      .prepare(
        'SELECT id, login_id, name, role, password_hash FROM staff_users WHERE is_active = 1'
      )
      .all() as {
        id: number;
        login_id: string;
        name: string;
        role: string;
        password_hash: string;
      }[];

    for (const u of staffRows) {
      // Two-Person Rule: Primary operator cannot act as their own witness / co-signer
      if (params.excludedUserId && u.id === params.excludedUserId) {
        continue;
      }

      if (!allowedRoles.includes(u.role)) {
        continue;
      }

      if (u.password_hash && verifyPinHash(cleanPin, u.password_hash)) {
        return {
          success: true,
          staff: {
            id: u.id,
            name: u.name,
            role: u.role,
            loginId: u.login_id,
          },
        };
      }
    }

    // 2. Check clinic master doctor PIN if doctors are permitted
    if (allowedRoles.includes('doctor') || allowedRoles.includes('admin_doctor')) {
      const clinic = sqlite
        .prepare('SELECT doctor_name, pin_hash FROM clinic_settings WHERE id = 1')
        .get() as { doctor_name: string | null; pin_hash: string | null } | undefined;

      if (clinic?.pin_hash && verifyPinHash(cleanPin, clinic.pin_hash)) {
        const masterAdmin = sqlite
          .prepare("SELECT id, login_id, name FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1 ORDER BY id ASC LIMIT 1")
          .get() as { id: number; login_id: string; name: string } | undefined;
        const excludedStaff = params.excludedUserId
          ? (sqlite.prepare('SELECT role FROM staff_users WHERE id = ?').get(params.excludedUserId) as { role?: string } | undefined)
          : undefined;
        const masterAdminId = masterAdmin?.id ?? 1;
        const isSelfMasterSignOff =
          params.excludedUserId !== undefined &&
          (params.excludedUserId === masterAdminId ||
            params.excludedUserId === 1 ||
            excludedStaff?.role === 'admin_doctor');

        if (!isSelfMasterSignOff) {
          return {
            success: true,
            staff: {
              id: masterAdminId,
              name: masterAdmin?.name || clinic.doctor_name || 'Chief Medical Officer',
              role: 'admin_doctor',
              loginId: masterAdmin?.login_id || 'admin_doctor',
            },
          };
        }
      }
    }

    return {
      success: false,
      error: 'Invalid witness PIN or insufficient role authority for controlled substance dual sign-off.',
    };
  } catch (err) {
    console.error('Error during secondary staff PIN verification:', err);
    return {
      success: false,
      error: 'Database error verifying witness credentials.',
    };
  }
}
