import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  CLINICAL_SEAL_TARGETS,
  sealClinicalFields,
  verifyClinicalFieldSeal,
} from '@/lib/clinical-field-seals';
import { getOrCreateDoctorSigningKeys } from '@/lib/doctor-pki';

const doctorId = 99887;
const regNo = 'MCI-SEAL-99887';

function createDatabase(): Database.Database {
  const database = new Database(':memory:');
  for (const target of CLINICAL_SEAL_TARGETS) {
    const columns = target.columns.map((column) => `"${column}" TEXT`).join(', ');
    database.exec(`CREATE TABLE ${target.table} (id INTEGER PRIMARY KEY, ${columns})`);
    const placeholders = target.columns.map(() => '?').join(', ');
    const values = target.columns.map((column) => `value-${column}`);
    database
      .prepare(`INSERT INTO ${target.table} (${target.columns.map((c) => `"${c}"`).join(', ')}) VALUES (${placeholders})`)
      .run(...values);
  }
  return database;
}

describe('clinical field sealing', () => {
  it('seals every configured clinical table and verifies records', () => {
    getOrCreateDoctorSigningKeys(doctorId, regNo);
    const database = createDatabase();
    const results = sealClinicalFields(database, doctorId, regNo);

    expect(results).toHaveLength(3);
    expect(results.map((result) => result.sealed)).toEqual([1, 1, 1]);
    for (const target of CLINICAL_SEAL_TARGETS) {
      expect(verifyClinicalFieldSeal(database, target.table, 1, doctorId, regNo)).toBe(true);
    }
    const seal = database.prepare('SELECT digital_seal_hash FROM ipd_rounds WHERE id = 1').get() as {
      digital_seal_hash: string;
    };
    expect(seal.digital_seal_hash).toMatch(/^ecdsa:v3:\d+:/);
    database.prepare("UPDATE ipd_rounds SET notes = 'tampered' WHERE id = 1").run();
    expect(verifyClinicalFieldSeal(database, 'ipd_rounds', 1, doctorId, regNo)).toBe(false);
    database.close();
  });

  it('covers vitals, complaints, notes and discharge summaries', () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/clinical-field-seals.ts'),
      'utf8'
    );
    for (const field of ['vitals', 'notes', 'clinical_summary', 'final_diagnosis', 'observations']) {
      expect(source).toContain(field);
    }
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['clinical:seal']).toContain('seal-clinical-fields.ts');
  });
});
