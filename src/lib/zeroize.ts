/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Shared in-memory zeroization primitive (NIST SP 800-88 / DoD 5220.22-M 3-pass).
 */
import crypto from 'crypto';

export function secureWipeBuffer(buffer: Buffer): void {
  if (!buffer || !Buffer.isBuffer(buffer)) return;
  try {
    crypto.randomFillSync(buffer);
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] = ~buffer[i];
    }
    buffer.fill(0);
  } catch {
    buffer.fill(0);
  }
}
