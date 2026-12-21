/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
export class SealVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SealVerificationError';
  }
}

export function requireValidSeal(
  kind: string,
  seal: string | null | undefined,
  verify: () => boolean
): void {
  if (!seal || typeof seal !== 'string') {
    throw new SealVerificationError(`${kind}: missing digital seal`);
  }
  if (!verify()) {
    throw new SealVerificationError(`${kind}: digital seal mismatch or tampered content`);
  }
}
