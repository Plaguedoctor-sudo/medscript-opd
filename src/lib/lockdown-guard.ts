/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import { sqlite } from '@/db';
import { isCitadelModeActive } from '@/lib/military-fips';

export class ClinicalLockdownError extends Error {
  constructor(message = 'CLINICAL_MUTATIONS_FROZEN: emergency lockdown blocks all clinical mutations.') {
    super(message);
    this.name = 'ClinicalLockdownError';
  }
}

export function assertClinicalMutationsAllowed(role: string = 'doctor'): void {
  const row = sqlite
    .prepare('SELECT lockdown_active FROM clinic_settings WHERE id = 1')
    .get() as { lockdown_active?: number | boolean } | undefined;
  if (row?.lockdown_active) throw new ClinicalLockdownError();
  if (isCitadelModeActive() && role !== 'admin_doctor') {
    throw new ClinicalLockdownError('CITADEL_MODE_MUTATIONS_FROZEN: non-admin writes are blocked during Citadel isolation.');
  }
}
