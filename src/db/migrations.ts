/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Versioned Idempotent SQLite Schema Migrations
 *
 * Replaces ad-hoc `try { ALTER TABLE ... } catch {}` startup blocks with
 * tracked, transactional migrations recorded in `schema_migrations` + `PRAGMA user_version`.
 */
import crypto from 'crypto';
import type Database from 'better-sqlite3';

export interface SchemaMigration {
  version: number;
  name: string;
  up: (sqlite: Database.Database) => void;
}

/**
 * Adds a column only when absent in `PRAGMA table_info(table)`.
 * Never swallows unexpected SQLite errors (lock, corruption, constraint violations).
 */
export function ensureColumn(
  sqlite: Database.Database,
  table: string,
  columnName: string,
  columnDefinition: string
): boolean {
  const columns = sqlite.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (columns.some((col) => col.name === columnName)) {
    return false;
  }
  sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${columnName} ${columnDefinition};`);
  return true;
}

export const SCHEMA_MIGRATIONS: SchemaMigration[] = [
  {
    version: 1,
    name: '001_core_security_and_prescription_columns',
    up: (sqlite) => {
      const clinicColumns: Array<[string, string]> = [
        ['pin_hash', 'TEXT'],
        ['security_enabled', 'INTEGER DEFAULT 0'],
        ['auto_lock_minutes', 'INTEGER DEFAULT 15'],
        ['staff_pin_hash', 'TEXT'],
        ['rbac_enabled', 'INTEGER DEFAULT 0'],
        ['mfa_enabled', 'INTEGER DEFAULT 0'],
        ['mfa_secret', 'TEXT'],
        ['mfa_backup_codes', 'TEXT'],
        ['pin_updated_at', 'INTEGER'],
        ['rotation_days', 'INTEGER DEFAULT 90'],
        ['min_pin_length', 'INTEGER DEFAULT 4'],
        ['enforce_complexity', 'INTEGER DEFAULT 0'],
        ['session_secret', 'TEXT'],
        ['lockdown_active', 'INTEGER DEFAULT 0'],
        ['lockdown_reason', 'TEXT'],
        ['lockdown_triggered_at', 'INTEGER'],
        ['deception_mode_active', 'INTEGER DEFAULT 0'],
        ['deception_expires_at', 'INTEGER'],
        ['session_revoked_before', 'INTEGER'],
        ['defcon_level', 'INTEGER DEFAULT 5'],
        ['military_mode_enabled', 'INTEGER DEFAULT 1'],
        ['ip_quarantine_enabled', 'INTEGER DEFAULT 1'],
        ['last_integrity_sweep_at', 'INTEGER'],
        ['last_integrity_status', 'TEXT'],
        ['citadel_active', 'INTEGER DEFAULT 0'],
        ['citadel_reason', 'TEXT'],
      ];
      for (const [col, def] of clinicColumns) {
        ensureColumn(sqlite, 'clinic_settings', col, def);
      }

      const rxColumns: Array<[string, string]> = [
        ['signature_hash', 'TEXT'],
        ['doctor_id', 'INTEGER'],
        ['doctor_name', 'TEXT'],
        ['height', 'TEXT'],
        ['bmi', 'TEXT'],
        ['rbs', 'TEXT'],
        ['respiratory_rate', 'TEXT'],
      ];
      for (const [col, def] of rxColumns) {
        ensureColumn(sqlite, 'prescriptions', col, def);
      }

      const patientColumns: Array<[string, string]> = [
        ['reg_no', 'TEXT'],
        ['abha_address', 'TEXT'],
        ['allergies', 'TEXT'],
        ['blood_group', 'TEXT'],
      ];
      for (const [col, def] of patientColumns) {
        ensureColumn(sqlite, 'patients', col, def);
      }

      ensureColumn(sqlite, 'audit_logs', 'actor_role', "TEXT DEFAULT 'DOCTOR'");
      ensureColumn(sqlite, 'security_alerts', 'dedup_key', 'TEXT');

      sqlite.exec(`
        CREATE TABLE IF NOT EXISTS mfa_enrollments (
          token_hash TEXT PRIMARY KEY,
          owner_key TEXT NOT NULL,
          session_hash TEXT NOT NULL,
          secret TEXT NOT NULL,
          backup_codes TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          locked_until INTEGER NOT NULL DEFAULT 0
        );
      `);
    },
  },
  {
    version: 2,
    name: '002_clinical_seals_pharmacy_and_staff_mfa',
    up: (sqlite) => {
      const emarColumns: Array<[string, string]> = [
        ['prescribed_by', 'TEXT'],
        ['digital_seal_hash', 'TEXT'],
        ['co_signer_nurse_id', 'INTEGER'],
        ['co_signer_nurse_name', 'TEXT'],
        ['wasted_quantity', 'REAL DEFAULT 0'],
        ['waste_witness_nurse_id', 'INTEGER'],
        ['waste_witness_nurse_name', 'TEXT'],
        ['is_controlled_substance', 'INTEGER DEFAULT 0'],
        ['dual_witness_verified_at', 'INTEGER'],
      ];
      for (const [col, def] of emarColumns) {
        ensureColumn(sqlite, 'emar_records', col, def);
      }

      ensureColumn(sqlite, 'lab_reports', 'digital_seal_hash', 'TEXT');
      ensureColumn(sqlite, 'ipd_handovers', 'digital_seal_hash', 'TEXT');

      const addedAdmissionId = ensureColumn(
        sqlite,
        'invoices',
        'admission_id',
        'INTEGER REFERENCES ipd_admissions(id)'
      );
      if (addedAdmissionId || true) {
        sqlite.exec('CREATE INDEX IF NOT EXISTS idx_invoices_admission ON invoices(admission_id);');
      }
      ensureColumn(sqlite, 'invoices', 'cgst', 'REAL DEFAULT 0');
      ensureColumn(sqlite, 'invoices', 'sgst', 'REAL DEFAULT 0');

      const staffColumns: Array<[string, string]> = [
        ['password_updated_at', 'INTEGER'],
        ['sessions_revoked_before', 'INTEGER'],
        ['mfa_enabled', 'INTEGER DEFAULT 0'],
        ['mfa_secret', 'TEXT'],
        ['mfa_backup_codes', 'TEXT'],
      ];
      for (const [col, def] of staffColumns) {
        ensureColumn(sqlite, 'staff_users', col, def);
      }

      const pharmacyColumns: Array<[string, string]> = [
        ['generic_name', 'TEXT'],
        ['barcode', 'TEXT'],
        ['hsn_code', "TEXT DEFAULT '3004'"],
        ['schedule_type', "TEXT DEFAULT 'OTC'"],
        ['dual_approved_by', 'TEXT'],
        ['dual_approved_at', 'INTEGER'],
        ['approval_status', "TEXT DEFAULT 'APPROVED'"],
      ];
      for (const [col, def] of pharmacyColumns) {
        ensureColumn(sqlite, 'pharmacy_inventory', col, def);
      }
      sqlite.exec(`
        CREATE INDEX IF NOT EXISTS idx_pharmacy_brand ON pharmacy_inventory(brand_name);
        CREATE INDEX IF NOT EXISTS idx_pharmacy_generic ON pharmacy_inventory(generic_name);
        CREATE INDEX IF NOT EXISTS idx_pharmacy_barcode ON pharmacy_inventory(barcode);
      `);
    },
  },
  {
    version: 3,
    name: '003_settings_integrations_and_clinical_modules',
    up: (sqlite) => {
      const settingsColumns: Array<[string, string]> = [
        ['gdrive_backup_enabled', 'INTEGER DEFAULT 0'],
        ['gdrive_folder_id', 'TEXT'],
        ['gdrive_client_email', 'TEXT'],
        ['gdrive_private_key', 'TEXT'],
        ['gdrive_encryption_key', 'TEXT'],
        ['gdrive_last_backup_at', 'INTEGER'],
        ['gdrive_last_backup_status', 'TEXT'],
        ['gdrive_last_backup_file_id', 'TEXT'],
        ['gdrive_last_backup_file_name', 'TEXT'],
        ['gdrive_auto_backup_interval', "TEXT DEFAULT 'DAILY'"],
        ['upi_id', 'TEXT'],
        ['gst_number', 'TEXT'],
        ['whatsapp_cloud_token', 'TEXT'],
        ['whatsapp_phone_number_id', 'TEXT'],
        ['cloud_sync_provider', "TEXT DEFAULT 'disabled'"],
        ['cloud_sync_endpoint', 'TEXT'],
        ['cloud_sync_api_key', 'TEXT'],
        ['lan_mirror_role', "TEXT DEFAULT 'STANDALONE'"],
        ['lan_mirror_peer_url', 'TEXT'],
        ['lan_mirror_cluster_secret', 'TEXT'],
        ['lan_mirror_node_name', "TEXT DEFAULT 'Doctor Desk (Primary)'"],
        ['lan_mirror_auto_failover', 'INTEGER DEFAULT 0'],
        ['lan_mirror_last_sync_at', 'INTEGER'],
        ['lan_mirror_last_sync_status', "TEXT DEFAULT 'IDLE'"],
        ['lan_mirror_last_sync_hash', 'TEXT'],
        ['lan_mirror_heartbeat_interval_sec', 'INTEGER DEFAULT 15'],
        ['cctv_storage_path', "TEXT DEFAULT 'cctv_recordings'"],
        ['cctv_retention_days', 'INTEGER DEFAULT 30'],
        ['cctv_max_storage_gb', 'INTEGER DEFAULT 50'],
        ['cctv_auto_purge_enabled', 'INTEGER DEFAULT 1'],
      ];
      for (const [col, def] of settingsColumns) {
        ensureColumn(sqlite, 'clinic_settings', col, def);
      }

      sqlite.exec(`
        CREATE TABLE IF NOT EXISTS lan_mirror_audit (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          timestamp INTEGER,
          event_type TEXT NOT NULL,
          peer_url TEXT,
          direction TEXT,
          status TEXT NOT NULL,
          bytes_transferred INTEGER DEFAULT 0,
          checksum TEXT,
          error_message TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_lan_mirror_timestamp ON lan_mirror_audit(timestamp);

        CREATE TABLE IF NOT EXISTS prescription_templates (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'General',
          description TEXT,
          chief_complaints TEXT,
          diagnosis TEXT,
          medications TEXT NOT NULL,
          advice TEXT,
          lab_tests TEXT,
          created_by TEXT,
          created_at INTEGER
        );

        CREATE TABLE IF NOT EXISTS patient_documents (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          patient_id INTEGER NOT NULL REFERENCES patients(id),
          prescription_id INTEGER REFERENCES prescriptions(id),
          title TEXT NOT NULL,
          document_type TEXT NOT NULL DEFAULT 'LAB_REPORT',
          file_data TEXT NOT NULL,
          file_name TEXT,
          file_size_kb INTEGER,
          mime_type TEXT,
          notes TEXT,
          uploaded_by TEXT,
          uploaded_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_patient_documents_patient ON patient_documents(patient_id);

        CREATE TABLE IF NOT EXISTS medical_certificates (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          certificate_no TEXT NOT NULL UNIQUE,
          patient_id INTEGER NOT NULL REFERENCES patients(id),
          doctor_id INTEGER,
          doctor_name TEXT NOT NULL,
          doctor_reg_no TEXT,
          type TEXT NOT NULL DEFAULT 'UNDER_TREATMENT',
          diagnosis TEXT,
          start_date TEXT,
          end_date TEXT,
          rest_days INTEGER,
          referral_hospital TEXT,
          referral_specialist TEXT,
          treatment_details TEXT,
          identification_marks TEXT,
          purpose TEXT,
          fitness_status TEXT,
          vaccine_details TEXT,
          disability_percentage INTEGER,
          cause_of_death_primary TEXT,
          cause_of_death_secondary TEXT,
          date_time_of_event TEXT,
          remarks TEXT,
          extra_data TEXT,
          digital_seal_hash TEXT,
          issued_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_medical_certificates_patient ON medical_certificates(patient_id);

        CREATE TABLE IF NOT EXISTS ipd_discharges (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          admission_id INTEGER NOT NULL UNIQUE REFERENCES ipd_admissions(id),
          patient_id INTEGER NOT NULL REFERENCES patients(id),
          discharge_date TEXT NOT NULL,
          discharge_time TEXT,
          discharge_condition TEXT NOT NULL DEFAULT 'Recovered',
          admission_diagnosis TEXT,
          final_diagnosis TEXT NOT NULL,
          clinical_summary TEXT NOT NULL,
          investigation_summary TEXT,
          procedures_performed TEXT,
          discharge_vitals TEXT,
          discharge_medications TEXT NOT NULL DEFAULT '[]',
          diet_advice TEXT,
          activity_restrictions TEXT,
          follow_up_date TEXT,
          follow_up_instructions TEXT,
          urgent_warning_signs TEXT,
          consultant_doctor_name TEXT NOT NULL,
          doctor_reg_no TEXT,
          digital_seal_hash TEXT,
          created_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_ipd_discharges_admission ON ipd_discharges(admission_id);
        CREATE INDEX IF NOT EXISTS idx_ipd_discharges_patient ON ipd_discharges(patient_id);

        CREATE TABLE IF NOT EXISTS ipd_nursing_notes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id),
          patient_id INTEGER NOT NULL REFERENCES patients(id),
          shift TEXT NOT NULL DEFAULT 'Morning',
          shift_date TEXT NOT NULL,
          nurse_name TEXT NOT NULL,
          observations TEXT NOT NULL,
          vitals_summary TEXT,
          handover_notes TEXT,
          created_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_ipd_nursing_notes_admission ON ipd_nursing_notes(admission_id);

        CREATE TABLE IF NOT EXISTS system_components (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          package_name TEXT NOT NULL,
          category TEXT NOT NULL,
          installed_version TEXT NOT NULL,
          available_version TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'UP_TO_DATE',
          description TEXT NOT NULL,
          changelog TEXT,
          maintainer TEXT NOT NULL,
          size_bytes INTEGER NOT NULL DEFAULT 0,
          last_checked_at INTEGER NOT NULL,
          last_upgraded_at INTEGER,
          integrity_hash TEXT NOT NULL,
          requires_restart INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS system_upgrade_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          timestamp INTEGER NOT NULL,
          component_id TEXT NOT NULL,
          from_version TEXT NOT NULL,
          to_version TEXT NOT NULL,
          performed_by TEXT NOT NULL,
          backup_path TEXT,
          status TEXT NOT NULL,
          log_output TEXT
        );
      `);

      const medicalCertColumns: Array<[string, string]> = [
        ['digital_seal_hash', 'TEXT'],
        ['treatment_details', 'TEXT'],
        ['identification_marks', 'TEXT'],
        ['purpose', 'TEXT'],
        ['fitness_status', 'TEXT'],
        ['vaccine_details', 'TEXT'],
        ['disability_percentage', 'INTEGER'],
        ['cause_of_death_primary', 'TEXT'],
        ['cause_of_death_secondary', 'TEXT'],
        ['date_time_of_event', 'TEXT'],
        ['extra_data', 'TEXT'],
      ];
      for (const [col, def] of medicalCertColumns) {
        ensureColumn(sqlite, 'medical_certificates', col, def);
      }
    },
  },
  {
    version: 4,
    name: '004_backfill_patient_registration_numbers',
    up: (sqlite) => {
      const unassigned = sqlite
        .prepare("SELECT id, created_at FROM patients WHERE reg_no IS NULL OR reg_no = '' ORDER BY id ASC")
        .all() as { id: number; created_at?: number | string | null }[];

      if (!Array.isArray(unassigned) || unassigned.length === 0) return;

      const dailyCounters: Record<string, number> = {};
      for (const p of unassigned) {
        const d = p.created_at ? new Date(p.created_at) : new Date();
        const yyyymmdd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
        if (dailyCounters[yyyymmdd] === undefined) {
          const existing = sqlite
            .prepare('SELECT reg_no FROM patients WHERE reg_no LIKE ?')
            .all(`${yyyymmdd}%`) as { reg_no?: string | null }[];
          let max = 0;
          for (const row of existing) {
            const match = row.reg_no?.match(/^(\d{8})[-]?(\d+)$/);
            if (match && match[1] === yyyymmdd) {
              const seq = parseInt(match[2], 10);
              if (!isNaN(seq) && seq > max) max = seq;
            }
          }
          dailyCounters[yyyymmdd] = max;
        }
        dailyCounters[yyyymmdd] += 1;
        const assignedRegNo = `${yyyymmdd}-${dailyCounters[yyyymmdd]}`;
        sqlite.prepare('UPDATE patients SET reg_no = ? WHERE id = ?').run(assignedRegNo, p.id);
      }
    },
  },
  {
    version: 5,
    name: '005_sessions_table_for_per_token_revocation',
    up: (sqlite) => {
      sqlite.exec(`
        CREATE TABLE IF NOT EXISTS sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          token_hash TEXT NOT NULL UNIQUE,
          user_id INTEGER,
          user_role TEXT NOT NULL,
          ip_address TEXT,
          created_at INTEGER,
          expires_at INTEGER NOT NULL,
          revoked_at INTEGER,
          last_used_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
        CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
      `);
    },
  },
];

function migrationChecksum(migration: SchemaMigration): string {
  return crypto
    .createHash('sha256')
    .update(`${migration.version}:${migration.name}:${migration.up.toString()}`)
    .digest('hex')
    .slice(0, 16);
}

/**
 * Applies all pending ordered migrations inside SQLite transactions and updates
 * `schema_migrations` + `PRAGMA user_version`.
 */
export function runMigrations(
  sqlite: Database.Database,
  migrations: SchemaMigration[] = SCHEMA_MIGRATIONS
): { appliedVersions: number[]; currentVersion: number } {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    );
  `);

  const appliedRows = sqlite
    .prepare('SELECT version FROM schema_migrations ORDER BY version ASC')
    .all() as Array<{ version: number }>;
  const applied = new Set(appliedRows.map((row) => row.version));
  const appliedVersions: number[] = [];

  const insertRecord = sqlite.prepare(
    'INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)'
  );

  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    const applyOne = sqlite.transaction(() => {
      migration.up(sqlite);
      insertRecord.run(
        migration.version,
        migration.name,
        migrationChecksum(migration),
        Date.now()
      );
      sqlite.pragma(`user_version = ${migration.version}`);
    });
    applyOne.immediate();
    appliedVersions.push(migration.version);
  }

  const latestVersion = migrations.reduce(
    (max, item) => Math.max(max, item.version),
    0
  );
  if (appliedVersions.length === 0 && latestVersion > 0) {
    const existingVersion = Number(sqlite.pragma('user_version', { simple: true }) || 0);
    if (existingVersion < latestVersion) {
      sqlite.pragma(`user_version = ${latestVersion}`);
    }
  }

  return {
    appliedVersions,
    currentVersion: latestVersion,
  };
}
