#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const root = path.resolve(__dirname, '..');
const dbPath = process.env.DATABASE_PATH || path.join(root, 'sqlite.db');
const targetPatientId = 99991;
const targetRegNo = 'REG-TEST-99';
const targetPrescriptionId = 88881;

if (!fs.existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`);
  process.exit(1);
}

const db = new Database(dbPath);
try {
  const patientRows = db
    .prepare('SELECT id FROM patients WHERE id = ? OR reg_no = ?')
    .all(targetPatientId, targetRegNo);
  const patientIds = patientRows.map((r) => r.id);

  const admissionIds = patientIds.length
    ? db
        .prepare(`SELECT id FROM ipd_admissions WHERE patient_id IN (${patientIds.map(() => '?').join(',')})`)
        .all(...patientIds)
        .map((r) => r.id)
    : [];

  const prescriptionIds = patientIds.length
    ? db
        .prepare(`SELECT id FROM prescriptions WHERE patient_id IN (${patientIds.map(() => '?').join(',')}) OR id = ?`)
        .all(...patientIds, targetPrescriptionId)
        .map((r) => r.id)
    : [targetPrescriptionId];

  const valueSets = [
    { column: 'prescription_id', values: prescriptionIds },
    { column: 'admission_id', values: admissionIds },
    { column: 'patient_id', values: patientIds },
  ];

  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
  let totalDeleted = 0;

  db.pragma('foreign_keys = OFF');

  const cleanup = db.transaction(() => {
    for (let pass = 0; pass < 5; pass += 1) {
      let deletedThisPass = 0;
      for (const table of tables) {
        const columns = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
        for (const { column, values } of valueSets) {
          if (!columns.includes(column) || values.length === 0) continue;
          const placeholders = values.map(() => '?').join(',');
          const result = db
            .prepare(`DELETE FROM ${table} WHERE ${column} IN (${placeholders})`)
            .run(...values);
          deletedThisPass += result.changes;
        }
      }
      totalDeleted += deletedThisPass;
      if (deletedThisPass === 0) break;
    }

    const patientDeletes = db
      .prepare('DELETE FROM patients WHERE id = ? OR reg_no = ?')
      .run(targetPatientId, targetRegNo);
    totalDeleted += patientDeletes.changes;

    const violations = db.pragma('foreign_key_check');
    if (violations.length > 0) {
      throw new Error(`Foreign key violations after test-patient cleanup: ${JSON.stringify(violations.slice(0, 5))}`);
    }

    db.prepare(`
      INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      Date.now(),
      'PATIENT_DELETED',
      `Security remediation step 10 removed test patient artifacts: patient ${targetPatientId}/${targetRegNo}, prescription ${targetPrescriptionId}, and ${totalDeleted} dependent rows.`,
      '127.0.0.1',
      'SUCCESS',
      'ADMIN_DOCTOR'
    );
  });
  cleanup();

  const remainingPatient = db
    .prepare('SELECT COUNT(*) AS c FROM patients WHERE id = ? OR reg_no = ?')
    .get(targetPatientId, targetRegNo);
  const remainingPrescription = db
    .prepare('SELECT COUNT(*) AS c FROM prescriptions WHERE id = ?')
    .get(targetPrescriptionId);

  console.log(`Deleted dependent rows: ${totalDeleted}`);
  console.log(`Remaining target patients: ${remainingPatient.c}`);
  console.log(`Remaining target prescriptions: ${remainingPrescription.c}`);
  if (remainingPatient.c > 0 || remainingPrescription.c > 0) process.exit(1);
} finally {
  try {
    db.pragma('foreign_keys = ON');
  } catch {}
  db.close();
}
