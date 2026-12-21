/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import { verifyTotpToken } from './totp';

export interface DeceptionAuthorizationInput {
  role: string;
  totpCode?: string;
  totpSecret?: string | null;
  durationMinutes?: number;
  now?: number;
}

export interface DeceptionAuthorization {
  authorized: boolean;
  error?: string;
  expiresAt?: number;
}

export function authorizeDeceptionArming(input: DeceptionAuthorizationInput): DeceptionAuthorization {
  if (input.role !== 'admin_doctor') {
    return { authorized: false, error: 'Security officer (admin doctor) authorization required.' };
  }
  if (!input.totpSecret || !input.totpCode || !verifyTotpToken(input.totpCode, input.totpSecret, input.now ?? Date.now())) {
    return { authorized: false, error: 'Valid TOTP MFA code required to arm deception mode.' };
  }
  const duration = input.durationMinutes ?? 15;
  if (!Number.isFinite(duration) || duration < 5 || duration > 60) {
    return { authorized: false, error: 'Deception duration must be between 5 and 60 minutes.' };
  }
  return {
    authorized: true,
    expiresAt: (input.now ?? Date.now()) + duration * 60 * 1000,
  };
}

export function isDeceptionExpired(expiresAt: number | null | undefined, now = Date.now()): boolean {
  if (!expiresAt) return true;
  return now >= expiresAt;
}
