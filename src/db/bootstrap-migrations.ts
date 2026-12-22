import type Database from 'better-sqlite3';
import { ensureFeeMaster } from '../lib/fee-master';
import { runMigrations } from './migrations';

/** Applies additive legacy column upgrades, feature tables, and versioned migrations. */
export function ensureSchemaUpgrades(sqlite: Database.Database): void {
  // Auto-migrate newly added columns if existing DB
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN pin_hash TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN security_enabled INTEGER DEFAULT 0;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN auto_lock_minutes INTEGER DEFAULT 15;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN staff_pin_hash TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN rbac_enabled INTEGER DEFAULT 0;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE prescriptions ADD COLUMN signature_hash TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec("ALTER TABLE audit_logs ADD COLUMN actor_role TEXT DEFAULT 'DOCTOR';");
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE patients ADD COLUMN reg_no TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN mfa_enabled INTEGER DEFAULT 0;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN mfa_secret TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN mfa_backup_codes TEXT;');
  } catch {
    // Column already exists
  }
  // Server-authoritative pending TOTP enrollment state (short-lived, session-bound).
  try {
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
  } catch {
    // Table already exists / handled at bootstrap
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN pin_updated_at INTEGER;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN rotation_days INTEGER DEFAULT 90;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN min_pin_length INTEGER DEFAULT 4;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN enforce_complexity INTEGER DEFAULT 0;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN session_secret TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN lockdown_active INTEGER DEFAULT 0;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN lockdown_reason TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN lockdown_triggered_at INTEGER;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN deception_mode_active INTEGER DEFAULT 0;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN session_revoked_before INTEGER;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE emar_records ADD COLUMN prescribed_by TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN defcon_level INTEGER DEFAULT 5;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN military_mode_enabled INTEGER DEFAULT 1;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN ip_quarantine_enabled INTEGER DEFAULT 1;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN last_integrity_sweep_at INTEGER;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN last_integrity_status TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE lab_reports ADD COLUMN digital_seal_hash TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE emar_records ADD COLUMN digital_seal_hash TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE ipd_handovers ADD COLUMN digital_seal_hash TEXT;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE invoices ADD COLUMN admission_id INTEGER REFERENCES ipd_admissions(id);');
    sqlite.exec('CREATE INDEX IF NOT EXISTS idx_invoices_admission ON invoices(admission_id);');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE staff_users ADD COLUMN password_updated_at INTEGER;');
  } catch {
    // Column already exists
  }
  try {
    sqlite.exec('ALTER TABLE medical_certificates ADD COLUMN digital_seal_hash TEXT;');
  } catch {
    // Column already exists
  }
  const medicalCertColumns = [
    'treatment_details TEXT',
    'identification_marks TEXT',
    'purpose TEXT',
    'fitness_status TEXT',
    'vaccine_details TEXT',
    'disability_percentage INTEGER',
    'cause_of_death_primary TEXT',
    'cause_of_death_secondary TEXT',
    'date_time_of_event TEXT',
    'extra_data TEXT',
  ];
  for (const col of medicalCertColumns) {
    try {
      sqlite.exec(`ALTER TABLE medical_certificates ADD COLUMN ${col};`);
    } catch {
      // Column already exists
    }
  }
  try {
    sqlite.exec('ALTER TABLE staff_users ADD COLUMN sessions_revoked_before INTEGER;');
  } catch {
    // Column already exists
  }
  for (const mfaCol of [
    'mfa_enabled INTEGER DEFAULT 0',
    'mfa_secret TEXT',
    'mfa_backup_codes TEXT',
  ]) {
    try {
      sqlite.exec(`ALTER TABLE staff_users ADD COLUMN ${mfaCol};`);
    } catch {
      // Column already exists
    }
  }

  try {
    const citadelCols = sqlite.prepare('PRAGMA table_info(clinic_settings)').all() as Array<{ name: string }>;
    if (!citadelCols.some((column) => column.name === 'citadel_active')) {
      sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN citadel_active INTEGER DEFAULT 0');
    }
    if (!citadelCols.some((column) => column.name === 'citadel_reason')) {
      sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN citadel_reason TEXT');
    }
  } catch {}

  try {
    const settingsCols = sqlite.prepare('PRAGMA table_info(clinic_settings)').all() as Array<{ name: string }>;
    if (!settingsCols.some((column) => column.name === 'deception_expires_at')) {
      sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN deception_expires_at INTEGER');
    }
  } catch {}

  // Approved, versioned fee master for clinical billing (replaces simulated price lookup)
  try {
    ensureFeeMaster(sqlite);
  } catch (error) {
    console.error('Failed to initialise approved fee master:', error);
  }

  // Alert deduplication key: distinct incidents sharing a title must not be suppressed
  try {
    const alertColumns = sqlite.prepare('PRAGMA table_info(security_alerts)').all() as Array<{ name: string }>;
    if (!alertColumns.some((column) => column.name === 'dedup_key')) {
      sqlite.exec('ALTER TABLE security_alerts ADD COLUMN dedup_key TEXT');
    }
  } catch {}


  // Auto-backfill reg_no for any existing patients without one (YYYYMMDD-1, YYYYMMDD-2...)
  try {
    const unassigned = sqlite
      .prepare("SELECT id, created_at FROM patients WHERE reg_no IS NULL OR reg_no = '' ORDER BY id ASC")
      .all() as { id: number; created_at?: number | string | null }[];

    if (Array.isArray(unassigned) && unassigned.length > 0) {
      const dailyCounters: Record<string, number> = {};
      for (const p of unassigned) {
        const d = p.created_at ? new Date(p.created_at) : new Date();
        const yyyymmdd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
        if (dailyCounters[yyyymmdd] === undefined) {
          const existing = sqlite
            .prepare("SELECT reg_no FROM patients WHERE reg_no LIKE ?")
            .all(`${yyyymmdd}%`) as { reg_no?: string | null }[];
          let max = 0;
          if (Array.isArray(existing)) {
            for (const row of existing) {
              const m = row.reg_no?.match(/^(\d{8})[-]?(\d+)$/);
              if (m && m[1] === yyyymmdd) {
                const seq = parseInt(m[2], 10);
                if (!isNaN(seq) && seq > max) max = seq;
              }
            }
          }
          dailyCounters[yyyymmdd] = max;
        }
        dailyCounters[yyyymmdd] += 1;
        const assignedRegNo = `${yyyymmdd}-${dailyCounters[yyyymmdd]}`;
        sqlite.prepare("UPDATE patients SET reg_no = ? WHERE id = ?").run(assignedRegNo, p.id);
      }
    }
  } catch {
    // Ignore migration errors
  }

  // Auto-migrate newly added columns on patients, clinic_settings, and prescriptions
  try {
    const patientColumns = sqlite.prepare("PRAGMA table_info(patients)").all() as { name: string }[];
    const pCols = new Set(patientColumns.map((c) => c.name));
    if (!pCols.has("abha_address")) sqlite.prepare("ALTER TABLE patients ADD COLUMN abha_address TEXT").run();
    if (!pCols.has("allergies")) sqlite.prepare("ALTER TABLE patients ADD COLUMN allergies TEXT").run();
    if (!pCols.has("blood_group")) sqlite.prepare("ALTER TABLE patients ADD COLUMN blood_group TEXT").run();

    const settingsColumns = sqlite.prepare("PRAGMA table_info(clinic_settings)").all() as { name: string }[];
    const sCols = new Set(settingsColumns.map((c) => c.name));
    if (!sCols.has("gdrive_backup_enabled")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_backup_enabled INTEGER DEFAULT 0").run();
    if (!sCols.has("gdrive_folder_id")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_folder_id TEXT").run();
    if (!sCols.has("gdrive_client_email")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_client_email TEXT").run();
    if (!sCols.has("gdrive_private_key")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_private_key TEXT").run();
    if (!sCols.has("gdrive_encryption_key")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_encryption_key TEXT").run();
    if (!sCols.has("gdrive_last_backup_at")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_last_backup_at INTEGER").run();
    if (!sCols.has("gdrive_last_backup_status")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_last_backup_status TEXT").run();
    if (!sCols.has("gdrive_last_backup_file_id")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_last_backup_file_id TEXT").run();
    if (!sCols.has("gdrive_last_backup_file_name")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_last_backup_file_name TEXT").run();
    if (!sCols.has("gdrive_auto_backup_interval")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gdrive_auto_backup_interval TEXT DEFAULT 'DAILY'").run();
    if (!sCols.has("upi_id")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN upi_id TEXT").run();
    if (!sCols.has("gst_number")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN gst_number TEXT").run();
    if (!sCols.has("whatsapp_cloud_token")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN whatsapp_cloud_token TEXT").run();
    if (!sCols.has("whatsapp_phone_number_id")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN whatsapp_phone_number_id TEXT").run();
    if (!sCols.has("cloud_sync_provider")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN cloud_sync_provider TEXT DEFAULT 'disabled'").run();
    if (!sCols.has("cloud_sync_endpoint")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN cloud_sync_endpoint TEXT").run();
    if (!sCols.has("cloud_sync_api_key")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN cloud_sync_api_key TEXT").run();
    if (!sCols.has("lan_mirror_role")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN lan_mirror_role TEXT DEFAULT 'STANDALONE'").run();
    if (!sCols.has("lan_mirror_peer_url")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN lan_mirror_peer_url TEXT").run();
    if (!sCols.has("lan_mirror_cluster_secret")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN lan_mirror_cluster_secret TEXT").run();
    if (!sCols.has("lan_mirror_node_name")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN lan_mirror_node_name TEXT DEFAULT 'Doctor Desk (Primary)'").run();
    if (!sCols.has("lan_mirror_auto_failover")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN lan_mirror_auto_failover INTEGER DEFAULT 0").run();
    if (!sCols.has("lan_mirror_last_sync_at")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN lan_mirror_last_sync_at INTEGER").run();
    if (!sCols.has("lan_mirror_last_sync_status")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN lan_mirror_last_sync_status TEXT DEFAULT 'IDLE'").run();
    if (!sCols.has("lan_mirror_last_sync_hash")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN lan_mirror_last_sync_hash TEXT").run();
    if (!sCols.has("lan_mirror_heartbeat_interval_sec")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN lan_mirror_heartbeat_interval_sec INTEGER DEFAULT 15").run();
    if (!sCols.has("cctv_storage_path")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN cctv_storage_path TEXT DEFAULT 'cctv_recordings'").run();
    if (!sCols.has("cctv_retention_days")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN cctv_retention_days INTEGER DEFAULT 30").run();
    if (!sCols.has("cctv_max_storage_gb")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN cctv_max_storage_gb INTEGER DEFAULT 50").run();
    if (!sCols.has("cctv_auto_purge_enabled")) sqlite.prepare("ALTER TABLE clinic_settings ADD COLUMN cctv_auto_purge_enabled INTEGER DEFAULT 1").run();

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
    `);

    const invoiceColumns = sqlite.prepare("PRAGMA table_info(invoices)").all() as { name: string }[];
    const invCols = new Set(invoiceColumns.map((c) => c.name));
    if (!invCols.has("cgst")) sqlite.prepare("ALTER TABLE invoices ADD COLUMN cgst REAL DEFAULT 0").run();
    if (!invCols.has("sgst")) sqlite.prepare("ALTER TABLE invoices ADD COLUMN sgst REAL DEFAULT 0").run();

    const rxColumns = sqlite.prepare("PRAGMA table_info(prescriptions)").all() as { name: string }[];
    const rxCols = new Set(rxColumns.map((c) => c.name));
    if (!rxCols.has("doctor_id")) sqlite.prepare("ALTER TABLE prescriptions ADD COLUMN doctor_id INTEGER").run();
    if (!rxCols.has("doctor_name")) sqlite.prepare("ALTER TABLE prescriptions ADD COLUMN doctor_name TEXT").run();
    if (!rxCols.has("height")) sqlite.prepare("ALTER TABLE prescriptions ADD COLUMN height TEXT").run();
    if (!rxCols.has("bmi")) sqlite.prepare("ALTER TABLE prescriptions ADD COLUMN bmi TEXT").run();
    if (!rxCols.has("rbs")) sqlite.prepare("ALTER TABLE prescriptions ADD COLUMN rbs TEXT").run();
    if (!rxCols.has("respiratory_rate")) sqlite.prepare("ALTER TABLE prescriptions ADD COLUMN respiratory_rate TEXT").run();

    try {
      const pColumns = sqlite.prepare("PRAGMA table_info(pharmacy_inventory)").all() as { name: string }[];
      const pCols = new Set(pColumns.map((c) => c.name));
      if (!pCols.has("generic_name")) sqlite.prepare("ALTER TABLE pharmacy_inventory ADD COLUMN generic_name TEXT").run();
      if (!pCols.has("barcode")) sqlite.prepare("ALTER TABLE pharmacy_inventory ADD COLUMN barcode TEXT").run();
      if (!pCols.has("hsn_code")) sqlite.prepare("ALTER TABLE pharmacy_inventory ADD COLUMN hsn_code TEXT DEFAULT '3004'").run();
      if (!pCols.has("schedule_type")) sqlite.prepare("ALTER TABLE pharmacy_inventory ADD COLUMN schedule_type TEXT DEFAULT 'OTC'").run();
      if (!pCols.has("dual_approved_by")) sqlite.prepare("ALTER TABLE pharmacy_inventory ADD COLUMN dual_approved_by TEXT").run();
      if (!pCols.has("dual_approved_at")) sqlite.prepare("ALTER TABLE pharmacy_inventory ADD COLUMN dual_approved_at INTEGER").run();
      if (!pCols.has("approval_status")) sqlite.prepare("ALTER TABLE pharmacy_inventory ADD COLUMN approval_status TEXT DEFAULT 'APPROVED'").run();
      sqlite.prepare("CREATE INDEX IF NOT EXISTS idx_pharmacy_brand ON pharmacy_inventory(brand_name)").run();
      sqlite.prepare("CREATE INDEX IF NOT EXISTS idx_pharmacy_generic ON pharmacy_inventory(generic_name)").run();
      sqlite.prepare("CREATE INDEX IF NOT EXISTS idx_pharmacy_barcode ON pharmacy_inventory(barcode)").run();
    } catch {}

    try {
      const emarColumns = sqlite.prepare("PRAGMA table_info(emar_records)").all() as { name: string }[];
      const emarCols = new Set(emarColumns.map((c) => c.name));
      if (!emarCols.has("co_signer_nurse_id")) sqlite.prepare("ALTER TABLE emar_records ADD COLUMN co_signer_nurse_id INTEGER").run();
      if (!emarCols.has("co_signer_nurse_name")) sqlite.prepare("ALTER TABLE emar_records ADD COLUMN co_signer_nurse_name TEXT").run();
      if (!emarCols.has("wasted_quantity")) sqlite.prepare("ALTER TABLE emar_records ADD COLUMN wasted_quantity REAL DEFAULT 0").run();
      if (!emarCols.has("waste_witness_nurse_id")) sqlite.prepare("ALTER TABLE emar_records ADD COLUMN waste_witness_nurse_id INTEGER").run();
      if (!emarCols.has("waste_witness_nurse_name")) sqlite.prepare("ALTER TABLE emar_records ADD COLUMN waste_witness_nurse_name TEXT").run();
      if (!emarCols.has("is_controlled_substance")) sqlite.prepare("ALTER TABLE emar_records ADD COLUMN is_controlled_substance INTEGER DEFAULT 0").run();
      if (!emarCols.has("dual_witness_verified_at")) sqlite.prepare("ALTER TABLE emar_records ADD COLUMN dual_witness_verified_at INTEGER").run();
    } catch {}

    // Create new clinical feature tables
    sqlite.exec(`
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

    // Versioned migrations must run after the base tables above exist; several
    // of them add columns to tables created in this schema block.
    runMigrations(sqlite);

    // Seed default prescription templates if empty
    const tmplCount = sqlite.prepare('SELECT COUNT(*) as count FROM prescription_templates').get() as { count: number } | undefined;
    if (!tmplCount || tmplCount.count === 0) {
      const insertTmpl = sqlite.prepare(`
        INSERT INTO prescription_templates (name, category, description, chief_complaints, diagnosis, medications, advice, lab_tests, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      insertTmpl.run(
        'Acute Upper Respiratory Infection (URI / Common Cold)',
        'General Medicine',
        'Standard 5-day protocol for fever, rhinorrhea, sore throat',
        'Fever, running nose, sore throat, dry cough x 2 days',
        'Acute Upper Respiratory Tract Infection (J06.9)',
        JSON.stringify([
          { prefix: 'Tab.', name: 'Dolo 650', genericName: 'Paracetamol', strength: '650mg', dosage: '1-0-1', timing: 'After food', duration: '3 days', instruction: 'Take for fever / body ache SOS' },
          { prefix: 'Tab.', name: 'Cetzine', genericName: 'Cetirizine', strength: '10mg', dosage: '0-0-1', timing: 'At bedtime', duration: '5 days', instruction: 'May cause mild drowsiness' },
          { prefix: 'Syr.', name: 'Ascoril-D', genericName: 'Dextromethorphan + Chlorpheniramine', strength: '100ml', dosage: '10ml TDS', timing: 'After food', duration: '5 days', instruction: 'Take with warm water' },
          { prefix: 'Cap.', name: 'Pan-40', genericName: 'Pantoprazole', strength: '40mg', dosage: '1-0-0', timing: 'Before breakfast', duration: '5 days', instruction: 'Empty stomach' }
        ]),
        'Steam inhalation twice daily. Warm saline gargles 3-4 times daily. Drink plenty of warm water. Rest well.',
        'CBC (if fever persists > 3 days)',
        'System Protocol',
        Date.now()
      );

      insertTmpl.run(
        'Acute Gastroenteritis (AGE) & Diarrhea',
        'Gastroenterology',
        'Rehydration & anti-emetic protocol for acute diarrhea/vomiting',
        'Loose watery stools (4-5 episodes), nausea, abdominal cramps',
        'Acute Gastroenteritis (A09)',
        JSON.stringify([
          { prefix: 'Cap.', name: 'Econorm', genericName: 'Saccharomyces boulardii', strength: '250mg', dosage: '1-0-1', timing: 'Before food', duration: '5 days', instruction: 'Probiotic support' },
          { prefix: 'Tab.', name: 'Emeset 4', genericName: 'Ondansetron', strength: '4mg', dosage: '1-0-1', timing: 'Before food SOS', duration: '3 days', instruction: 'Take if vomiting / nausea' },
          { prefix: 'Tab.', name: 'Cyclopam', genericName: 'Dicyclomine + Paracetamol', strength: '20mg/500mg', dosage: '1-0-1', timing: 'After food SOS', duration: '3 days', instruction: 'Only if severe abdominal pain' },
          { prefix: 'Sachet', name: 'Electral ORS', genericName: 'WHO Oral Rehydration Salts', strength: '21.8g', dosage: '1-1-1', timing: 'Throughout day', duration: '3 days', instruction: 'Dissolve 1 sachet in 1 liter clean drinking water' }
        ]),
        'Strict bland diet (Khichdi, curd, banana, coconut water). Avoid oily, spicy, raw street food. Hydrate frequently.',
        'Stool Routine & Microscopy, Serum Electrolytes',
        'System Protocol',
        Date.now()
      );

      insertTmpl.run(
        'Essential Hypertension (First Line Starter)',
        'Cardiology',
        'Angiotensin receptor blocker starter for newly diagnosed mild-to-moderate hypertension',
        'Routine medical checkup, elevated blood pressure readings',
        'Essential (Primary) Hypertension (I10)',
        JSON.stringify([
          { prefix: 'Tab.', name: 'Telma 40', genericName: 'Telmisartan', strength: '40mg', dosage: '1-0-0', timing: 'Morning after breakfast', duration: '30 days', instruction: 'Take consistently at the same time each morning' }
        ]),
        'Maintain low-sodium DASH diet (salt < 5g/day). Brisk walking 30 min daily. Maintain daily morning home BP log. Avoid NSAID painkillers.',
        'Lipid Profile, Serum Creatinine, Serum Electrolytes, ECG (12-Lead)',
        'System Protocol',
        Date.now()
      );

      insertTmpl.run(
        'Type 2 Diabetes Mellitus (Starter)',
        'Endocrinology',
        'First-line Metformin monotherapy for newly diagnosed T2DM',
        'Increased thirst, frequent urination, fatigue, elevated HbA1c',
        'Type 2 Diabetes Mellitus without complications (E11.9)',
        JSON.stringify([
          { prefix: 'Tab.', name: 'Glycomet-SR 500', genericName: 'Metformin Hydrochloride SR', strength: '500mg', dosage: '1-0-0', timing: 'With dinner / after food', duration: '30 days', instruction: 'Take with evening meal to minimize GI upset' }
        ]),
        'Strict diabetic diet (cut refined sugar, white rice, sweets). Regular 45 min physical exercise. Monitor Fasting & Post-prandial blood glucose weekly.',
        'HbA1c, Fasting Blood Sugar (FBS), Post-Prandial Blood Sugar (PPBS), Urine Microalbumin, Lipid Profile',
        'System Protocol',
        Date.now()
      );
    }
  } catch {
    // Ignore migration column addition errors if already present
  }
}
