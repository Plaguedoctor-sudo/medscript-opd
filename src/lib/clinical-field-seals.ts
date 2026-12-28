/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 */
import type Database from 'better-sqlite3';
import {
  generateAuthoritativeClinicalSeal,
  verifyAuthoritativeClinicalSeal,
} from './doctor-pki';
import { assertSafeSqlIdentifier, assertSafeColumnTargets } from './sql-identifiers';

export interface ClinicalSealTarget {
  table: string;
  columns: string[];
}

export const CLINICAL_SEAL_TARGETS: ClinicalSealTarget[] = [
  {
    table: 'ipd_rounds',
    columns: ['admission_id', 'round_date', 'doctor_or_staff', 'notes', 'treatment_orders', 'vitals', 'created_at'],
  },
  {
    table: 'ipd_nursing_notes',
    columns: ['admission_id', 'shift', 'shift_date', 'nurse_name', 'observations', 'vitals_summary', 'handover_notes', 'created_at'],
  },
  {
    table: 'ipd_discharges',
    columns: [
      'admission_id', 'patient_id', 'discharge_date', 'discharge_condition', 'admission_diagnosis',
      'final_diagnosis', 'clinical_summary', 'investigation_summary', 'procedures_performed',
      'discharge_vitals', 'discharge_medications', 'follow_up_instructions', 'urgent_warning_signs',
      'consultant_doctor_name', 'doctor_reg_no', 'created_at',
    ],
  },
];

export interface ClinicalSealResult {
  table: string;
  sealed: number;
  alreadySealed: number;
}

function canonicalPayload(row: Record<string, unknown>, columns: string[]): string {
  return columns.map((column) => `${column}:${row[column] ?? ''}`).join('||');
}

function payloadFor(
  table: string,
  row: Record<string, unknown>,
  targets: ClinicalSealTarget[]
): string {
  assertSafeColumnTargets(targets);
  assertSafeSqlIdentifier(table, 'table');
  const target = targets.find((candidate) => candidate.table === table);
  if (!target) throw new Error(`UNKNOWN_CLINICAL_SEAL_TARGET:${table}`);
  return `${table}|${canonicalPayload(row, target.columns)}`;
}

export function clinicalRecordSeal(
  table: string,
  row: Record<string, unknown>,
  doctorUserId: number,
  doctorRegNo?: string,
  targets: ClinicalSealTarget[] = CLINICAL_SEAL_TARGETS
): string {
  return generateAuthoritativeClinicalSeal(
    payloadFor(table, row, targets),
    doctorUserId,
    doctorRegNo
  ).seal;
}

export function sealClinicalFields(
  database: Database.Database,
  doctorUserId: number,
  doctorRegNo?: string,
  targets: ClinicalSealTarget[] = CLINICAL_SEAL_TARGETS
): ClinicalSealResult[] {
  assertSafeColumnTargets(targets);
  return targets.map((target) => {
    const hasSealColumn = (database
      .prepare(`PRAGMA table_info(${target.table})`)
      .all() as Array<{ name: string }>).some((column) => column.name === 'digital_seal_hash');
    if (!hasSealColumn) {
      database.exec(`ALTER TABLE ${target.table} ADD COLUMN digital_seal_hash TEXT`);
    }

    const rows = database
      .prepare(`SELECT * FROM ${target.table} WHERE digital_seal_hash IS NULL OR digital_seal_hash = ''`)
      .all() as Array<Record<string, unknown> & { id: number }>;
    const seal = database.prepare(`UPDATE ${target.table} SET digital_seal_hash = ? WHERE id = ?`);
    const apply = database.transaction(() => {
      for (const row of rows) {
        seal.run(clinicalRecordSeal(target.table, row, doctorUserId, doctorRegNo, targets), row.id);
      }
    });
    apply.immediate();
    return { table: target.table, sealed: rows.length, alreadySealed: 0 };
  });
}

export function verifyClinicalFieldSeal(
  database: Database.Database,
  table: string,
  rowId: number,
  doctorUserId: number,
  doctorRegNo?: string,
  targets: ClinicalSealTarget[] = CLINICAL_SEAL_TARGETS
): boolean {
  assertSafeColumnTargets(targets);
  assertSafeSqlIdentifier(table, 'table');
  const target = targets.find((candidate) => candidate.table === table);
  if (!target) return false;
  const row = database.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(rowId) as
    | (Record<string, unknown> & { digital_seal_hash?: string })
    | undefined;
  if (!row?.digital_seal_hash) return false;
  return verifyAuthoritativeClinicalSeal(
    payloadFor(table, row, targets),
    row.digital_seal_hash,
    null,
    doctorUserId
  ).valid;
}
