/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import type Database from 'better-sqlite3';

export const DEFAULT_FEE_MASTER = [
  { code: 'PHARMACY_DISPENSATION', description: 'Pharmacy dispensation handling', price: 500 },
  { code: 'LAB_REPORT', description: 'Laboratory report processing', price: 1200 },
  { code: 'CLINICAL_SERVICE', description: 'Clinical service / procedure', price: 300 },
] as const;

export const FEE_MASTER_VERSION = 1;

export function ensureFeeMaster(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS approved_fee_master (
      code TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      version INTEGER NOT NULL,
      effective_from INTEGER NOT NULL,
      approved_by TEXT NOT NULL
    )
  `);
  const insert = database.prepare(`
    INSERT OR IGNORE INTO approved_fee_master (code, description, price, version, effective_from, approved_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const now = Date.now();
  const apply = database.transaction(() => {
    for (const fee of DEFAULT_FEE_MASTER) {
      insert.run(fee.code, fee.description, fee.price, FEE_MASTER_VERSION, now, 'APPROVED_FEE_MASTER_SEED');
    }
  });
  apply.immediate();
}

export function getApprovedFee(
  database: Database.Database,
  code: string,
  effectiveAt = Date.now()
): number {
  const row = database
    .prepare(
      'SELECT price FROM approved_fee_master WHERE code = ? AND effective_from <= ? ORDER BY version DESC, effective_from DESC LIMIT 1'
    )
    .get(code, effectiveAt) as { price: number } | undefined;
  if (!row) throw new Error(`APPROVED_FEE_MISSING: no approved fee for ${code}`);
  return row.price;
}
