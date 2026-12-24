/**
 * Canonical patient identity resolution for imported device/clinical data.
 *
 * Devices often carry their own patient IDs. Never auto-create a patient from
 * an untrusted import and never guess when multiple patients match: fail closed
 * so imported results cannot be attached to the wrong person.
 */
import { sqlite } from '@/db';

export interface DevicePatientIdentity {
  patientId?: string | number | null;
  regNo?: string | null;
  abhaId?: string | null;
  externalSystem?: string | null;
  externalId?: string | null;
}

export type PatientMatch =
  | { status: 'MATCHED'; patientId: number; matchType: 'patient_id' | 'reg_no' | 'abha_id' | 'external_id' }
  | { status: 'UNMATCHED'; reason: string };

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS patient_external_ids (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    system TEXT NOT NULL,
    external_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE(system, external_id)
  );
  CREATE INDEX IF NOT EXISTS idx_patient_external_ids_patient ON patient_external_ids(patient_id);
`);

function clean(value?: string | number | null): string {
  return String(value ?? '').trim().toUpperCase();
}

export function resolveDevicePatient(identity: DevicePatientIdentity): PatientMatch {
  const idNum = Number(identity.patientId);
  if (Number.isSafeInteger(idNum) && idNum > 0) {
    const row = sqlite.prepare('SELECT id FROM patients WHERE id = ?').get(idNum) as { id: number } | undefined;
    if (row) return { status: 'MATCHED', patientId: row.id, matchType: 'patient_id' };
    return { status: 'UNMATCHED', reason: `Patient ID ${idNum} not found in EMR` };
  }

  const regNo = clean(identity.regNo);
  if (regNo) {
    const rows = sqlite.prepare('SELECT id FROM patients WHERE UPPER(TRIM(reg_no)) = ?').all(regNo) as Array<{ id: number }>;
    if (rows.length === 1) return { status: 'MATCHED', patientId: rows[0].id, matchType: 'reg_no' };
    if (rows.length > 1) return { status: 'UNMATCHED', reason: `Ambiguous registration number '${regNo}'` };
  }

  const abhaId = clean(identity.abhaId);
  if (abhaId) {
    const rows = sqlite.prepare('SELECT id FROM patients WHERE UPPER(TRIM(abha_id)) = ?').all(abhaId) as Array<{ id: number }>;
    if (rows.length === 1) return { status: 'MATCHED', patientId: rows[0].id, matchType: 'abha_id' };
    if (rows.length > 1) return { status: 'UNMATCHED', reason: `Ambiguous ABHA ID '${abhaId}'` };
  }

  const system = clean(identity.externalSystem);
  const externalId = clean(identity.externalId);
  if (system && externalId) {
    const row = sqlite
      .prepare('SELECT patient_id FROM patient_external_ids WHERE UPPER(system) = ? AND UPPER(external_id) = ?')
      .get(system, externalId) as { patient_id: number } | undefined;
    if (row) return { status: 'MATCHED', patientId: row.patient_id, matchType: 'external_id' };
  }

  return {
    status: 'UNMATCHED',
    reason: 'No unique patient match. Register the patient first or map the device patient ID explicitly.',
  };
}

export function linkDevicePatientId(
  patientId: number,
  system: string,
  externalId: string
): void {
  const s = clean(system);
  const e = clean(externalId);
  if (!s || !e) return;
  sqlite
    .prepare('INSERT OR IGNORE INTO patient_external_ids (patient_id, system, external_id, created_at) VALUES (?, ?, ?, ?)')
    .run(patientId, s, e, Date.now());
}
