import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { SCHEMA_MIGRATIONS, runMigrations } from '@/db/migrations';

function createMinimalBaselineDb(): Database.Database {
  const mem = new Database(':memory:');
  mem.exec(`
    CREATE TABLE patients (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, age INTEGER NOT NULL, gender TEXT NOT NULL, created_at INTEGER);
    CREATE TABLE prescriptions (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id INTEGER NOT NULL, medications TEXT NOT NULL, created_at INTEGER);
    CREATE TABLE clinic_settings (id INTEGER PRIMARY KEY, doctor_name TEXT NOT NULL, qualifications TEXT NOT NULL, reg_number TEXT NOT NULL, clinic_name TEXT NOT NULL, address TEXT NOT NULL, contact TEXT NOT NULL);
    CREATE TABLE audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp INTEGER NOT NULL, action TEXT NOT NULL, details TEXT, ip_address TEXT, status TEXT);
    CREATE TABLE security_alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, alert_type TEXT NOT NULL, severity TEXT NOT NULL, title TEXT NOT NULL, details TEXT);
    CREATE TABLE invoices (id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_no TEXT NOT NULL, patient_id INTEGER NOT NULL, items TEXT NOT NULL, subtotal REAL NOT NULL, total_amount REAL NOT NULL, payment_method TEXT NOT NULL, payment_status TEXT NOT NULL);
    CREATE TABLE ipd_admissions (id INTEGER PRIMARY KEY AUTOINCREMENT, admission_no TEXT NOT NULL, patient_id INTEGER NOT NULL, admission_date INTEGER NOT NULL, status TEXT NOT NULL, ward TEXT NOT NULL, bed_no TEXT NOT NULL, attending_doctor TEXT NOT NULL);
    CREATE TABLE lab_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, report_no TEXT NOT NULL, patient_id INTEGER NOT NULL, test_name TEXT NOT NULL, category TEXT NOT NULL, sample_type TEXT NOT NULL, status TEXT NOT NULL, results TEXT NOT NULL);
    CREATE TABLE staff_users (id INTEGER PRIMARY KEY AUTOINCREMENT, login_id TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, password_hash TEXT NOT NULL, is_active INTEGER DEFAULT 1);
    CREATE TABLE pharmacy_inventory (id INTEGER PRIMARY KEY AUTOINCREMENT, medicine_name TEXT NOT NULL, brand_name TEXT, category TEXT NOT NULL, batch_no TEXT NOT NULL, expiry_date TEXT NOT NULL, quantity_in_stock INTEGER NOT NULL, purchase_cost REAL NOT NULL, mrp REAL NOT NULL, selling_price REAL NOT NULL);
    CREATE TABLE emar_records (id INTEGER PRIMARY KEY AUTOINCREMENT, admission_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, medication_name TEXT NOT NULL, dosage TEXT NOT NULL, route TEXT NOT NULL, scheduled_time INTEGER NOT NULL, status TEXT NOT NULL);
    CREATE TABLE ipd_handovers (id INTEGER PRIMARY KEY AUTOINCREMENT, admission_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, shift_type TEXT NOT NULL, handover_date TEXT NOT NULL);
  `);
  mem.prepare("INSERT INTO patients (name, age, gender, created_at) VALUES ('Legacy Patient', 40, 'Male', ?)").run(new Date(2026, 0, 15, 12, 0, 0).getTime());
  return mem;
}

describe('Versioned SQLite Schema Migrations', () => {
  it('applies ordered migrations cleanly on a legacy baseline schema and tracks user_version', () => {
    const db = createMinimalBaselineDb();
    try {
      const firstRun = runMigrations(db);
      expect(firstRun.appliedVersions).toEqual(SCHEMA_MIGRATIONS.map((m) => m.version));
      expect(firstRun.currentVersion).toBe(5);
      expect(db.pragma('user_version', { simple: true })).toBe(5);

      const tracked = db
        .prepare('SELECT version, name FROM schema_migrations ORDER BY version ASC')
        .all() as Array<{ version: number; name: string }>;
      expect(tracked.map((r) => r.version)).toEqual([1, 2, 3, 4, 5]);

      const staffCols = (db.prepare('PRAGMA table_info(staff_users)').all() as Array<{ name: string }>).map((c) => c.name);
      expect(staffCols).toEqual(expect.arrayContaining(['mfa_enabled', 'mfa_secret', 'mfa_backup_codes']));

      const patientRow = db.prepare('SELECT reg_no FROM patients WHERE id = 1').get() as { reg_no: string };
      expect(patientRow.reg_no).toBe('20260115-1');

      // Second run must be completely idempotent
      const secondRun = runMigrations(db);
      expect(secondRun.appliedVersions).toEqual([]);
      expect(secondRun.currentVersion).toBe(5);
    } finally {
      db.close();
    }
  });
});
