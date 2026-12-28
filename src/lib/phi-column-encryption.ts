/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 */
import type Database from 'better-sqlite3';
import { decryptPhi, encryptPhiV4 } from './crypto-storage';
import { assertSafeColumnTargets } from './sql-identifiers';

export interface PhiColumnTarget {
  table: string;
  columns: string[];
}

export const PHI_COLUMN_TARGETS: PhiColumnTarget[] = [
  { table: 'patients', columns: ['name', 'phone', 'abha_id', 'abha_address', 'blood_group', 'allergies', 'address', 'city'] },
  { table: 'prescriptions', columns: ['chief_complaints', 'clinical_history', 'diagnosis', 'medications', 'advice', 'lab_tests'] },
  { table: 'ipd_rounds', columns: ['notes', 'treatment_orders', 'vitals'] },
  { table: 'ipd_nursing_notes', columns: ['observations', 'vitals_summary', 'handover_notes'] },
  { table: 'lab_reports', columns: ['results', 'interpretation', 'notes'] },
  { table: 'medical_certificates', columns: ['diagnosis', 'findings', 'advice'] },
];

export interface PhiEncryptionResult {
  table: string;
  column: string;
  encrypted: number;
  failures: number;
}

export function countPlaintextPhi(
  database: Database.Database,
  targets: PhiColumnTarget[] = PHI_COLUMN_TARGETS
): number {
  assertSafeColumnTargets(targets);
  let total = 0;
  for (const { table, columns } of targets) {
    for (const column of columns) {
      const row = database
        .prepare(
          `SELECT COUNT(*) AS c FROM ${table} WHERE ${column} IS NOT NULL AND ${column} != '' AND ${column} NOT LIKE 'enc:%'`
        )
        .get() as { c: number };
      total += row.c;
    }
  }
  return total;
}

export function encryptPlaintextPhi(
  database: Database.Database,
  key: string,
  version: string,
  targets: PhiColumnTarget[] = PHI_COLUMN_TARGETS
): PhiEncryptionResult[] {
  assertSafeColumnTargets(targets);
  const apply = database.transaction(() =>
    targets.flatMap(({ table, columns }) =>
      columns.map((column) => {
        const rows = database
          .prepare(
            `SELECT id, ${column} AS value FROM ${table} WHERE ${column} IS NOT NULL AND ${column} != '' AND ${column} NOT LIKE 'enc:%'`
          )
          .all() as Array<{ id: number; value: string }>;
        let failures = 0;
        for (const row of rows) {
          const sealed = encryptPhiV4(row.value, key, version);
          if (decryptPhi(sealed, key) !== row.value) {
            failures += 1;
            continue;
          }
          database.prepare(`UPDATE ${table} SET ${column} = ? WHERE id = ?`).run(sealed, row.id);
        }
        if (failures > 0) throw new Error(`PHI column encryption failed for ${table}.${column}`);
        return { table, column, encrypted: rows.length - failures, failures };
      })
    )
  );
  return apply.immediate();
}
