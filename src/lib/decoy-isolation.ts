/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import type Database from 'better-sqlite3';

export interface DecoyPatient {
  id?: number;
  regNo?: string | null;
}

export function assertNoRealPatientsInDecoy(
  productionDatabase: Database.Database,
  decoyPatients: DecoyPatient[]
): void {
  const realRows = productionDatabase
    .prepare('SELECT id, reg_no FROM patients')
    .all() as Array<{ id: number; reg_no: string }>;
  const realIds = new Set(realRows.map((row) => Number(row.id)));
  const realRegNos = new Set(realRows.map((row) => String(row.reg_no || '')));

  for (const patient of decoyPatients) {
    if (patient.id != null && realIds.has(Number(patient.id))) {
      throw new Error('DECOY_ISOLATION_FAILURE: decoy patient id overlaps a real record');
    }
    if (patient.regNo && realRegNos.has(patient.regNo)) {
      throw new Error('DECOY_ISOLATION_FAILURE: decoy registration number overlaps a real record');
    }
  }
}
