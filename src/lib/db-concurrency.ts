/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Concurrency Safeguard & SQLite Lock Contention Mitigator.
 * Protects OPD Outpatient Prescription Desks and Pharmacy POS from background telemetry write locks.
 */

export async function withBusyRetry<T>(
  fn: () => Promise<T> | T,
  maxRetries = 3,
  baseDelayMs = 50
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err: any) {
      attempt++;
      const isBusy =
        err?.code === 'SQLITE_BUSY' ||
        (typeof err?.message === 'string' &&
          (err.message.includes('database is locked') ||
            err.message.includes('SQLITE_BUSY') ||
            err.message.includes('busy')));

      if (isBusy && attempt <= maxRetries) {
        const delay = baseDelayMs * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 25);
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw err;
    }
  }
}
