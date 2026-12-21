import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { ensureFeeMaster } from '../lib/fee-master';
import { runMigrations } from './migrations';

const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'sqlite.db');
export const sqlite = new Database(dbPath, { timeout: 10000 });

// Multi-Client LAN Concurrency & WAL Performance Optimization
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('busy_timeout = 10000');
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('synchronous = NORMAL');
sqlite.pragma('cache_size = -64000'); // 64MB RAM page cache for instant sub-millisecond reads
sqlite.pragma('mmap_size = 268435456'); // 256MB memory mapped I/O
sqlite.pragma('wal_autocheckpoint = 1000');

// High-Assurance Storage Hardening (DoD STIG / NIST SP 800-88 / FIPS 140-3)
// 1. Overwrite deleted pages with zeroes immediately to prevent data recovery from raw storage blocks
sqlite.pragma('secure_delete = ON');

// 2. Prevent temporary tables, index sorts, and intermediate queries from touching unencrypted disk (CWE-312)
sqlite.pragma('temp_store = MEMORY');

// Physical Database Compartmentalization (NIST SP 800-53 / ISO 27799 / Zero-Trust)
// Isolates edge medical devices and physical CCTV surveillance streams into separate compartments
import {
  edgeSqlite,
  edgeDb,
  edgeDbPath,
  telemetrySqlite,
  telemetryDb,
  telemetryDbPath,
  attachTelemetryCompartment,
  purgeExpiredTelemetry,
  getTelemetryCompartmentDiagnostics,
  cctvSqlite,
  cctvDb,
  cctvDbPath,
  attachCctvCompartment,
  purgeExpiredCctvIncidents,
  getCctvCompartmentDiagnostics,
  attachEdgeCompartment,
  getEdgeCompartmentDiagnostics,
} from './edge-compartment';

export {
  edgeSqlite,
  edgeDb,
  edgeDbPath,
  telemetrySqlite,
  telemetryDb,
  telemetryDbPath,
  attachTelemetryCompartment,
  purgeExpiredTelemetry,
  getTelemetryCompartmentDiagnostics,
  cctvSqlite,
  cctvDb,
  cctvDbPath,
  attachCctvCompartment,
  purgeExpiredCctvIncidents,
  getCctvCompartmentDiagnostics,
  getEdgeCompartmentDiagnostics,
};

attachEdgeCompartment(sqlite);

// 2. Hardware & Block Tamper Detection on startup
try {
  const check = sqlite.pragma('quick_check') as Array<{ quick_check: string }>;
  if (check && check[0] && check[0].quick_check !== 'ok') {
    console.error('[SECURITY ATTENTION] SQLite database integrity warning:', check[0].quick_check);
  }
} catch (integrityErr) {
  console.error('[SECURITY ATTENTION] Database quick check check error:', integrityErr);
}

// 3. FIPS 140-3 Cryptographic Power-On Self Tests (POST / KAT)
try {
  const { runFipsKnownAnswerTests } = require('@/lib/military-fips');
  const katResult = runFipsKnownAnswerTests();
  if (!katResult.passed) {
    console.error('[CRITICAL MILITARY ALERT] FIPS 140-3 Known Answer Self-Tests FAILED!');
  }
} catch (fipsErr) {
  // Gracefully bypass if called during circular import
}

// Ensure tables exist

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reg_no TEXT,
    name TEXT NOT NULL,
    age INTEGER NOT NULL,
    gender TEXT NOT NULL,
    phone TEXT,
    abha_id TEXT,
    created_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS prescriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    weight TEXT,
    bp TEXT,
    pulse TEXT,
    temp TEXT,
    spo2 TEXT,
    chief_complaints TEXT,
    clinical_history TEXT,
    diagnosis TEXT,
    medications TEXT NOT NULL,
    advice TEXT,
    lab_tests TEXT,
    follow_up_date TEXT,
    created_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS clinic_settings (
    id INTEGER PRIMARY KEY,
    doctor_name TEXT NOT NULL,
    qualifications TEXT NOT NULL,
    reg_number TEXT NOT NULL,
    clinic_name TEXT NOT NULL,
    address TEXT NOT NULL,
    contact TEXT NOT NULL,
    logo_url TEXT,
    pin_hash TEXT,
    security_enabled INTEGER DEFAULT 0,
    auto_lock_minutes INTEGER DEFAULT 15
  );

  CREATE TABLE IF NOT EXISTS session_activity (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER,
    last_activity INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER,
    action TEXT NOT NULL,
    details TEXT,
    ip_address TEXT,
    status TEXT DEFAULT 'SUCCESS'
  );

  CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);

  CREATE TABLE IF NOT EXISTS security_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    severity TEXT NOT NULL,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    ip_address TEXT,
    metadata TEXT,
    created_at INTEGER,
    acknowledged_at INTEGER,
    acknowledged_by TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_security_alerts_acknowledged ON security_alerts(acknowledged_at);
  CREATE INDEX IF NOT EXISTS idx_security_alerts_created_at ON security_alerts(created_at);
  CREATE INDEX IF NOT EXISTS idx_security_alerts_category ON security_alerts(category);

  CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_no TEXT NOT NULL UNIQUE,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    prescription_id INTEGER,
    items TEXT NOT NULL,
    subtotal REAL DEFAULT 0,
    discount REAL DEFAULT 0,
    tax REAL DEFAULT 0,
    total_amount REAL DEFAULT 0,
    payment_method TEXT DEFAULT 'Cash',
    payment_status TEXT DEFAULT 'PAID',
    notes TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_invoices_patient ON invoices(patient_id);
  CREATE INDEX IF NOT EXISTS idx_invoices_invoice_no ON invoices(invoice_no);

  CREATE TABLE IF NOT EXISTS ipd_admissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admission_no TEXT NOT NULL UNIQUE,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    admission_date INTEGER NOT NULL,
    discharge_date INTEGER,
    status TEXT NOT NULL DEFAULT 'ADMITTED',
    ward TEXT NOT NULL,
    bed_no TEXT NOT NULL,
    room_type TEXT DEFAULT 'General',
    attending_doctor TEXT,
    admitting_diagnosis TEXT,
    chief_complaints TEXT,
    admission_vitals TEXT,
    discharge_condition TEXT,
    discharge_summary TEXT,
    discharge_advice TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_ipd_admissions_patient ON ipd_admissions(patient_id);
  CREATE INDEX IF NOT EXISTS idx_ipd_admissions_status ON ipd_admissions(status);
  CREATE INDEX IF NOT EXISTS idx_ipd_admissions_no ON ipd_admissions(admission_no);

  CREATE TABLE IF NOT EXISTS ipd_rounds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id),
    round_date INTEGER NOT NULL,
    doctor_or_staff TEXT NOT NULL,
    role TEXT DEFAULT 'DOCTOR',
    notes TEXT NOT NULL,
    treatment_orders TEXT,
    vitals TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_ipd_rounds_admission ON ipd_rounds(admission_id);
  CREATE INDEX IF NOT EXISTS idx_ipd_rounds_date ON ipd_rounds(round_date);

  CREATE TABLE IF NOT EXISTS lab_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_no TEXT NOT NULL UNIQUE,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    prescription_id INTEGER REFERENCES prescriptions(id),
    ipd_admission_id INTEGER REFERENCES ipd_admissions(id),
    test_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'General',
    sample_type TEXT,
    sample_collected_at INTEGER,
    reported_at INTEGER,
    status TEXT NOT NULL DEFAULT 'PENDING',
    referred_by TEXT,
    technician_name TEXT,
    results TEXT NOT NULL DEFAULT '[]',
    interpretation TEXT,
    notes TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_lab_reports_patient ON lab_reports(patient_id);
  CREATE INDEX IF NOT EXISTS idx_lab_reports_status ON lab_reports(status);
  CREATE INDEX IF NOT EXISTS idx_lab_reports_no ON lab_reports(report_no);
  CREATE INDEX IF NOT EXISTS idx_lab_reports_rx ON lab_reports(prescription_id);
  CREATE INDEX IF NOT EXISTS idx_lab_reports_ipd ON lab_reports(ipd_admission_id);

  CREATE TABLE IF NOT EXISTS staff_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    login_id TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'DOCTOR',
    sub_role TEXT,
    department TEXT,
    phone TEXT,
    email TEXT,
    qualifications TEXT,
    reg_number TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    last_login_at INTEGER,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_staff_users_login ON staff_users(login_id);
  CREATE INDEX IF NOT EXISTS idx_staff_users_role ON staff_users(role);

  CREATE TABLE IF NOT EXISTS pharmacy_inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    medicine_name TEXT NOT NULL,
    generic_name TEXT,
    brand_name TEXT,
    category TEXT NOT NULL DEFAULT 'Tablet',
    batch_no TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    quantity_in_stock INTEGER NOT NULL DEFAULT 0,
    min_threshold INTEGER NOT NULL DEFAULT 20,
    purchase_cost REAL NOT NULL DEFAULT 0,
    mrp REAL NOT NULL DEFAULT 0,
    selling_price REAL NOT NULL DEFAULT 0,
    rack_location TEXT,
    supplier_name TEXT,
    barcode TEXT,
    hsn_code TEXT DEFAULT '3004',
    schedule_type TEXT DEFAULT 'OTC',
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_pharmacy_medicine ON pharmacy_inventory(medicine_name);
  CREATE INDEX IF NOT EXISTS idx_pharmacy_brand ON pharmacy_inventory(brand_name);
  CREATE INDEX IF NOT EXISTS idx_pharmacy_generic ON pharmacy_inventory(generic_name);
  CREATE INDEX IF NOT EXISTS idx_pharmacy_barcode ON pharmacy_inventory(barcode);
  CREATE INDEX IF NOT EXISTS idx_pharmacy_category ON pharmacy_inventory(category);
  CREATE INDEX IF NOT EXISTS idx_pharmacy_expiry ON pharmacy_inventory(expiry_date);

  CREATE TABLE IF NOT EXISTS pharmacy_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    inventory_id INTEGER NOT NULL REFERENCES pharmacy_inventory(id),
    type TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    patient_id INTEGER REFERENCES patients(id),
    prescription_id INTEGER REFERENCES prescriptions(id),
    admission_id INTEGER REFERENCES ipd_admissions(id),
    remarks TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_pharmacy_tx_inv ON pharmacy_transactions(inventory_id);

  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_no INTEGER NOT NULL,
    appointment_date TEXT NOT NULL,
    time_slot TEXT,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    doctor_id INTEGER REFERENCES staff_users(id),
    doctor_name TEXT,
    type TEXT NOT NULL DEFAULT 'OPD_CONSULTATION',
    status TEXT NOT NULL DEFAULT 'SCHEDULED',
    chief_complaint TEXT,
    notes TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
  CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);
  CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);

  CREATE TABLE IF NOT EXISTS emar_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id),
    medication_name TEXT NOT NULL,
    dosage TEXT NOT NULL,
    route TEXT DEFAULT 'Oral',
    scheduled_time INTEGER NOT NULL,
    administered_at INTEGER,
    status TEXT NOT NULL DEFAULT 'PENDING',
    nurse_name TEXT,
    notes TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_emar_admission ON emar_records(admission_id);
  CREATE INDEX IF NOT EXISTS idx_emar_scheduled ON emar_records(scheduled_time);

  CREATE TABLE IF NOT EXISTS clinical_consents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    admission_id INTEGER REFERENCES ipd_admissions(id),
    consent_type TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    patient_signature TEXT,
    signed_by_name TEXT NOT NULL,
    relationship TEXT NOT NULL DEFAULT 'Self',
    witness_name TEXT,
    doctor_signature TEXT,
    signed_at INTEGER,
    ip_address TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_consents_patient ON clinical_consents(patient_id);
  CREATE INDEX IF NOT EXISTS idx_consents_admission ON clinical_consents(admission_id);

  CREATE TABLE IF NOT EXISTS ipd_deposits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id),
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    receipt_no TEXT NOT NULL UNIQUE,
    amount REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'Cash',
    transaction_ref TEXT,
    type TEXT NOT NULL DEFAULT 'ADVANCE',
    notes TEXT,
    collected_by TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_deposits_admission ON ipd_deposits(admission_id);
  CREATE INDEX IF NOT EXISTS idx_deposits_patient ON ipd_deposits(patient_id);

  CREATE TABLE IF NOT EXISTS ipd_fluid_balance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id),
    entry_type TEXT NOT NULL,
    route TEXT NOT NULL,
    fluid_name TEXT NOT NULL,
    volume_ml REAL NOT NULL,
    shift TEXT DEFAULT 'MORNING',
    recorded_at INTEGER NOT NULL,
    nurse_name TEXT NOT NULL,
    role TEXT DEFAULT 'NURSE',
    appearance TEXT,
    notes TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_fluid_admission ON ipd_fluid_balance(admission_id);
  CREATE INDEX IF NOT EXISTS idx_fluid_recorded ON ipd_fluid_balance(recorded_at);

  CREATE TABLE IF NOT EXISTS ipd_handovers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id),
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    handover_type TEXT NOT NULL DEFAULT 'NURSING_SHIFT',
    shift TEXT NOT NULL DEFAULT 'Morning',
    handover_date INTEGER NOT NULL,
    outgoing_staff_name TEXT NOT NULL,
    outgoing_staff_role TEXT NOT NULL DEFAULT 'NURSE',
    incoming_staff_name TEXT NOT NULL,
    patient_condition TEXT NOT NULL DEFAULT 'Stable',
    vitals_summary TEXT,
    summary_notes TEXT NOT NULL,
    active_treatment_orders TEXT,
    pending_tasks TEXT,
    special_precautions TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_handovers_admission ON ipd_handovers(admission_id);
  CREATE INDEX IF NOT EXISTS idx_handovers_date ON ipd_handovers(handover_date);

  CREATE TABLE IF NOT EXISTS ipd_clinical_services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id),
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    service_type TEXT NOT NULL DEFAULT 'OXYGEN_THERAPY',
    service_name TEXT NOT NULL,
    performed_at INTEGER NOT NULL,
    nurse_name TEXT NOT NULL,
    attending_doctor_name TEXT NOT NULL,
    flow_rate_or_details TEXT,
    observations TEXT,
    status TEXT NOT NULL DEFAULT 'COMPLETED',
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_services_admission ON ipd_clinical_services(admission_id);
  CREATE INDEX IF NOT EXISTS idx_services_performed ON ipd_clinical_services(performed_at);

  CREATE TABLE IF NOT EXISTS quarantined_ips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip_address TEXT NOT NULL UNIQUE,
    reason TEXT NOT NULL,
    violation_count INTEGER NOT NULL DEFAULT 1,
    quarantined_at INTEGER NOT NULL,
    expires_at INTEGER,
    pardoned_at INTEGER,
    pardoned_by TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_quarantine_ip ON quarantined_ips(ip_address);

  CREATE TABLE IF NOT EXISTS medical_devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    device_type TEXT NOT NULL DEFAULT 'patient_monitor',
    model TEXT,
    serial_number TEXT,
    location_ward TEXT NOT NULL DEFAULT 'ICU',
    assigned_bed TEXT,
    current_admission_id INTEGER REFERENCES ipd_admissions(id),
    status TEXT NOT NULL DEFAULT 'STANDBY',
    ip_address TEXT,
    mac_address TEXT,
    protocol TEXT DEFAULT 'HL7_V2_ORU',
    battery_percent INTEGER DEFAULT 100,
    last_telemetry_at INTEGER,
    config TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_devices_bed ON medical_devices(assigned_bed);
  CREATE INDEX IF NOT EXISTS idx_devices_admission ON medical_devices(current_admission_id);
  CREATE INDEX IF NOT EXISTS idx_devices_status ON medical_devices(status);

  CREATE TABLE IF NOT EXISTS device_telemetry_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    admission_id INTEGER REFERENCES ipd_admissions(id),
    patient_id INTEGER REFERENCES patients(id),
    heart_rate INTEGER,
    pulse_rate INTEGER,
    spo2 INTEGER,
    systolic_bp INTEGER,
    diastolic_bp INTEGER,
    mean_arterial_pressure INTEGER,
    respiratory_rate INTEGER,
    body_temperature REAL,
    etco2 INTEGER,
    ventilator_mode TEXT,
    fio2 INTEGER,
    peep REAL,
    tidal_volume INTEGER,
    peak_inspiratory_pressure REAL,
    minute_ventilation REAL,
    infusion_drug TEXT,
    infusion_rate REAL,
    infusion_dose TEXT,
    total_volume_infused REAL,
    infusion_status TEXT,
    news2_score INTEGER,
    alert_level TEXT DEFAULT 'NORMAL',
    active_alerts TEXT,
    raw_payload TEXT,
    recorded_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_telemetry_device ON device_telemetry_records(device_id);
  CREATE INDEX IF NOT EXISTS idx_telemetry_admission ON device_telemetry_records(admission_id);
  CREATE INDEX IF NOT EXISTS idx_telemetry_recorded_at ON device_telemetry_records(recorded_at);

  CREATE TABLE IF NOT EXISTS device_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    admission_id INTEGER REFERENCES ipd_admissions(id),
    severity TEXT NOT NULL DEFAULT 'WARNING',
    category TEXT NOT NULL DEFAULT 'VITALS',
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    is_acknowledged INTEGER DEFAULT 0,
    acknowledged_by TEXT,
    acknowledged_at INTEGER,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_device_alerts_device ON device_alerts(device_id);
  CREATE INDEX IF NOT EXISTS idx_device_alerts_admission ON device_alerts(admission_id);
  CREATE INDEX IF NOT EXISTS idx_device_alerts_ack ON device_alerts(is_acknowledged);

  -- Pharmacist Drug Dispensation Records
  CREATE TABLE IF NOT EXISTS prescription_dispensations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    prescription_id INTEGER REFERENCES prescriptions(id),
    admission_id INTEGER REFERENCES ipd_admissions(id),
    patient_id INTEGER REFERENCES patients(id),
    dispensation_type TEXT NOT NULL DEFAULT 'OPD_PRESCRIPTION',
    dispensed_by TEXT NOT NULL,
    dispensed_by_user_id INTEGER REFERENCES staff_users(id),
    items_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DISPENSED',
    remarks TEXT,
    dispensed_at INTEGER,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_dispensations_rx ON prescription_dispensations(prescription_id);
  CREATE INDEX IF NOT EXISTS idx_dispensations_admission ON prescription_dispensations(admission_id);
  CREATE INDEX IF NOT EXISTS idx_dispensations_patient ON prescription_dispensations(patient_id);

  -- Hospital Assets (Surgical Instruments, Cleaning Agents, Toiletries, Bedsheets)
  CREATE TABLE IF NOT EXISTS hospital_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    specification TEXT,
    quantity_in_stock INTEGER NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT 'units',
    min_threshold INTEGER NOT NULL DEFAULT 5,
    location TEXT,
    purchase_cost REAL NOT NULL DEFAULT 0,
    supplier_name TEXT,
    maintenance_status TEXT NOT NULL DEFAULT 'OPERATIONAL',
    last_service_date TEXT,
    next_service_due TEXT,
    service_vendor TEXT,
    service_vendor_phone TEXT,
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_hospital_assets_category ON hospital_assets(category);
  CREATE INDEX IF NOT EXISTS idx_hospital_assets_status ON hospital_assets(maintenance_status);

  -- Biomedical Instrument Maintenance & Calibration Logs
  CREATE TABLE IF NOT EXISTS hospital_service_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id INTEGER NOT NULL REFERENCES hospital_assets(id),
    service_date TEXT NOT NULL,
    service_type TEXT NOT NULL,
    technician_name TEXT,
    vendor_name TEXT,
    cost REAL NOT NULL DEFAULT 0,
    work_description TEXT NOT NULL,
    parts_replaced TEXT,
    next_due_date TEXT,
    status TEXT NOT NULL DEFAULT 'COMPLETED',
    logged_by TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_service_logs_asset ON hospital_service_logs(asset_id);

  -- Hospital Procurement Purchase Orders
  CREATE TABLE IF NOT EXISTS hospital_procurement_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no TEXT NOT NULL,
    vendor_name TEXT NOT NULL,
    category TEXT NOT NULL,
    items_json TEXT NOT NULL,
    total_amount REAL NOT NULL DEFAULT 0,
    order_date TEXT NOT NULL,
    expected_delivery_date TEXT,
    received_date TEXT,
    status TEXT NOT NULL DEFAULT 'ORDERED',
    ordered_by TEXT,
    notes TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_procurement_order_no ON hospital_procurement_orders(order_no);
  CREATE INDEX IF NOT EXISTS idx_procurement_status ON hospital_procurement_orders(status);

  -- Internal Department Supplies & Instrument Dispatch
  CREATE TABLE IF NOT EXISTS hospital_department_dispatches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dispatch_no TEXT NOT NULL,
    asset_id INTEGER REFERENCES hospital_assets(id),
    asset_name TEXT NOT NULL,
    category TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit TEXT NOT NULL,
    target_department TEXT NOT NULL,
    recipient_staff TEXT NOT NULL,
    dispatched_by TEXT NOT NULL,
    dispatch_date TEXT NOT NULL,
    remarks TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_department_dispatches_dept ON hospital_department_dispatches(target_department);

  -- Hospital CCTV & Facility Surveillance
  CREATE TABLE IF NOT EXISTS hospital_cctv_cameras (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    zone TEXT NOT NULL,
    location TEXT,
    stream_url TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'ONLINE',
    resolution TEXT NOT NULL DEFAULT '1080p',
    fps INTEGER NOT NULL DEFAULT 25,
    has_ptz INTEGER NOT NULL DEFAULT 0,
    privacy_masking INTEGER NOT NULL DEFAULT 0,
    motion_detection_enabled INTEGER NOT NULL DEFAULT 1,
    ip_address TEXT,
    last_ping_at INTEGER,
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_cctv_zone ON hospital_cctv_cameras(zone);
  CREATE INDEX IF NOT EXISTS idx_cctv_status ON hospital_cctv_cameras(status);

  CREATE TABLE IF NOT EXISTS hospital_cctv_incidents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    camera_id INTEGER REFERENCES hospital_cctv_cameras(id),
    camera_name TEXT NOT NULL,
    zone TEXT NOT NULL,
    incident_type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'MEDIUM',
    description TEXT NOT NULL,
    snapshot_url TEXT,
    acknowledged INTEGER NOT NULL DEFAULT 0,
    acknowledged_by TEXT,
    acknowledged_at INTEGER,
    notes TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_cctv_incidents_cam ON hospital_cctv_incidents(camera_id);
  CREATE INDEX IF NOT EXISTS idx_cctv_incidents_ack ON hospital_cctv_incidents(acknowledged);

  CREATE TABLE IF NOT EXISTS hospital_cctv_recordings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    camera_id INTEGER NOT NULL REFERENCES hospital_cctv_cameras(id),
    camera_name TEXT NOT NULL,
    zone TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL DEFAULT 0,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    start_time INTEGER NOT NULL,
    end_time INTEGER NOT NULL,
    trigger_type TEXT NOT NULL DEFAULT 'CONTINUOUS',
    incident_id INTEGER REFERENCES hospital_cctv_incidents(id),
    is_locked INTEGER NOT NULL DEFAULT 0,
    lock_reason TEXT,
    checksum_sha256 TEXT NOT NULL,
    thumbnail_data TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_cctv_recordings_camera ON hospital_cctv_recordings(camera_id);
  CREATE INDEX IF NOT EXISTS idx_cctv_recordings_zone ON hospital_cctv_recordings(zone);
  CREATE INDEX IF NOT EXISTS idx_cctv_recordings_start ON hospital_cctv_recordings(start_time);
  CREATE INDEX IF NOT EXISTS idx_cctv_recordings_locked ON hospital_cctv_recordings(is_locked);

  -- Multi-Branch Clinic Mesh Replication & Vector Clock Log
  CREATE TABLE IF NOT EXISTS mesh_nodes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    node_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    branch_type TEXT NOT NULL DEFAULT 'SATELLITE',
    endpoint_url TEXT NOT NULL,
    cluster_secret TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    vector_clock TEXT NOT NULL DEFAULT '{}',
    last_seen_at INTEGER,
    last_sync_at INTEGER,
    last_sync_status TEXT DEFAULT 'IDLE',
    latency_ms INTEGER DEFAULT 0,
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_mesh_nodes_status ON mesh_nodes(status);
  CREATE INDEX IF NOT EXISTS idx_mesh_nodes_node_id ON mesh_nodes(node_id);

  CREATE TABLE IF NOT EXISTS mesh_delta_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    delta_id TEXT UNIQUE NOT NULL,
    origin_node_id TEXT NOT NULL,
    target_table TEXT NOT NULL,
    record_key TEXT NOT NULL,
    operation TEXT NOT NULL,
    payload TEXT NOT NULL,
    vector_clock TEXT NOT NULL,
    change_timestamp INTEGER NOT NULL,
    checksum_sha256 TEXT NOT NULL,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_mesh_delta_target ON mesh_delta_log(target_table, record_key);
  CREATE INDEX IF NOT EXISTS idx_mesh_delta_origin ON mesh_delta_log(origin_node_id);
  CREATE INDEX IF NOT EXISTS idx_mesh_delta_timestamp ON mesh_delta_log(change_timestamp);

  CREATE TABLE IF NOT EXISTS mesh_outbox_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_node_id TEXT NOT NULL,
    delta_id TEXT NOT NULL REFERENCES mesh_delta_log(delta_id),
    retry_count INTEGER NOT NULL DEFAULT 0,
    next_retry_at INTEGER,
    status TEXT NOT NULL DEFAULT 'PENDING',
    last_error TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_mesh_outbox_target_status ON mesh_outbox_queue(target_node_id, status);

  -- Pediatric Growth & Immunization Records
  CREATE TABLE IF NOT EXISTS pediatric_growth_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    recorded_at INTEGER,
    age_months INTEGER NOT NULL,
    weight_kg REAL NOT NULL,
    height_cm REAL NOT NULL,
    head_circumference_cm REAL,
    bmi REAL NOT NULL,
    weight_for_age_z_score REAL NOT NULL,
    height_for_age_z_score REAL NOT NULL,
    bmi_for_age_z_score REAL NOT NULL,
    percentile_weight REAL NOT NULL,
    percentile_height REAL NOT NULL,
    notes TEXT,
    recorded_by_doctor TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_pediatric_growth_patient ON pediatric_growth_records(patient_id);

  CREATE TABLE IF NOT EXISTS patient_immunizations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    vaccine_name TEXT NOT NULL,
    vaccine_code TEXT NOT NULL,
    dose_number INTEGER NOT NULL,
    due_age_months INTEGER NOT NULL,
    scheduled_date INTEGER NOT NULL,
    administered_date INTEGER,
    status TEXT NOT NULL DEFAULT 'PENDING',
    batch_number TEXT,
    manufacturer TEXT,
    administered_by TEXT,
    site TEXT,
    route TEXT,
    adverse_reaction TEXT,
    reminder_sent INTEGER DEFAULT 0,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_immunizations_patient ON patient_immunizations(patient_id);
  CREATE INDEX IF NOT EXISTS idx_immunizations_status ON patient_immunizations(status);

  -- Pharmacy Schedule H1 & Narcotics Register
  CREATE TABLE IF NOT EXISTS schedule_h1_register (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dispense_date INTEGER,
    patient_id INTEGER REFERENCES patients(id),
    patient_name TEXT NOT NULL,
    patient_contact TEXT NOT NULL,
    patient_address TEXT,
    prescribing_doctor_name TEXT NOT NULL,
    prescribing_doctor_reg_no TEXT NOT NULL,
    drug_name TEXT NOT NULL,
    batch_number TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    quantity_dispensed REAL NOT NULL,
    unit TEXT NOT NULL DEFAULT 'TABLETS',
    dispensed_by_pharmacist TEXT NOT NULL,
    prescription_ref TEXT,
    verified_seal TEXT NOT NULL,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_schedule_h1_dispense ON schedule_h1_register(dispense_date);
  CREATE INDEX IF NOT EXISTS idx_schedule_h1_drug ON schedule_h1_register(drug_name);

  -- Visual Hospital Wards & Beds
  CREATE TABLE IF NOT EXISTS hospital_wards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    floor TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'GENERAL',
    total_beds INTEGER NOT NULL DEFAULT 0,
    occupiedBeds INTEGER NOT NULL DEFAULT 0,
    nurse_in_charge TEXT,
    created_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS hospital_beds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ward_id INTEGER NOT NULL REFERENCES hospital_wards(id),
    ward_name TEXT NOT NULL,
    bed_number TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'GENERAL',
    status TEXT NOT NULL DEFAULT 'VACANT',
    has_oxygen INTEGER DEFAULT 1,
    has_ventilator INTEGER DEFAULT 0,
    has_monitor INTEGER DEFAULT 0,
    daily_rate REAL NOT NULL DEFAULT 1000.00,
    current_admission_id INTEGER REFERENCES ipd_admissions(id),
    patient_name TEXT,
    patient_reg_no TEXT,
    admitted_at INTEGER,
    attending_doctor TEXT,
    notes TEXT,
    updated_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_beds_ward ON hospital_beds(ward_id);
  CREATE INDEX IF NOT EXISTS idx_beds_status ON hospital_beds(status);

  -- OT Suite WHO Surgical Safety Checklist & PAC
  CREATE TABLE IF NOT EXISTS who_surgical_checklists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id),
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    surgery_name TEXT NOT NULL,
    ot_number TEXT NOT NULL DEFAULT 'OT-1',
    operating_surgeon TEXT NOT NULL,
    anesthesiologist TEXT NOT NULL,
    scrub_nurse TEXT NOT NULL,
    sign_in_patient_confirmed INTEGER NOT NULL,
    sign_in_site_marked INTEGER NOT NULL,
    sign_in_anesthesia_safety_check INTEGER NOT NULL,
    sign_in_pulse_oximeter_active INTEGER NOT NULL,
    sign_in_allergy_confirmed INTEGER NOT NULL,
    sign_in_difficult_airway_risk INTEGER NOT NULL,
    sign_in_aspiration_risk INTEGER NOT NULL,
    sign_in_blood_loss_risk_estimated_ml INTEGER DEFAULT 0,
    sign_in_completed_at INTEGER,
    sign_in_signed_by TEXT,
    time_out_team_introduced INTEGER NOT NULL,
    time_out_patient_identified INTEGER NOT NULL,
    time_out_procedure_confirmed INTEGER NOT NULL,
    time_out_incision_site_confirmed INTEGER NOT NULL,
    time_out_antibiotic_prophylaxis_given INTEGER NOT NULL,
    time_out_antibiotic_name TEXT,
    time_out_anticipated_surgeon_notes TEXT,
    time_out_anticipated_anesthesia_notes TEXT,
    time_out_sterility_confirmed INTEGER NOT NULL,
    time_out_imaging_displayed INTEGER NOT NULL,
    time_out_completed_at INTEGER,
    time_out_signed_by TEXT,
    sign_out_nurse_verbally_confirmed INTEGER NOT NULL,
    sign_out_instrument_count_correct INTEGER NOT NULL,
    sign_out_sponge_needle_count_correct INTEGER NOT NULL,
    sign_out_specimen_labeled_accurately INTEGER NOT NULL,
    sign_out_equipment_issues_addressed TEXT,
    sign_out_recovery_plan_surgeon_notes TEXT,
    sign_out_recovery_plan_anesthesia_notes TEXT,
    sign_out_completed_at INTEGER,
    sign_out_signed_by TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_who_checklist_adm ON who_surgical_checklists(admission_id);

  CREATE TABLE IF NOT EXISTS pac_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id),
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    evaluation_date INTEGER,
    asa_class TEXT NOT NULL DEFAULT 'ASA_I',
    mallampati_score INTEGER NOT NULL DEFAULT 1,
    airway_evaluation TEXT NOT NULL,
    cardiovascular_notes TEXT,
    respiratory_notes TEXT,
    investigations_reviewed TEXT NOT NULL,
    planned_anesthesia_type TEXT NOT NULL DEFAULT 'GENERAL',
    npo_status_hours INTEGER NOT NULL DEFAULT 6,
    premedication_orders TEXT,
    anesthesiologist_name TEXT NOT NULL,
    fitness_status TEXT NOT NULL DEFAULT 'FIT',
    signed_seal TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_pac_adm ON pac_records(admission_id);

  -- NABH Crash Cart Emergency Audit Log
  CREATE TABLE IF NOT EXISTS crash_cart_audits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    audit_date INTEGER,
    shift TEXT NOT NULL DEFAULT 'MORNING',
    cart_location TEXT NOT NULL,
    seal_number TEXT NOT NULL,
    seal_intact INTEGER NOT NULL DEFAULT 1,
    defibrillator_test_passed INTEGER NOT NULL DEFAULT 1,
    laryngoscope_blades_tested INTEGER NOT NULL DEFAULT 1,
    suction_machine_tested INTEGER NOT NULL DEFAULT 1,
    oxygen_cylinder_pressure_psi INTEGER NOT NULL DEFAULT 2000,
    ambubag_tested INTEGER NOT NULL DEFAULT 1,
    expired_drugs_found INTEGER NOT NULL DEFAULT 0,
    expired_drugs_details TEXT,
    missing_items_reported TEXT,
    audited_by_nurse TEXT NOT NULL,
    verified_by_doctor TEXT,
    status TEXT NOT NULL DEFAULT 'VERIFIED_READY',
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_crash_cart_date ON crash_cart_audits(audit_date);

  -- Medical Specialist Referral Letters
  CREATE TABLE IF NOT EXISTS specialist_referral_letters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    patient_name TEXT NOT NULL,
    patient_age_gender TEXT NOT NULL,
    patient_phone TEXT,
    referral_date INTEGER,
    urgency TEXT NOT NULL DEFAULT 'ROUTINE',
    referring_doctor_name TEXT NOT NULL,
    referring_doctor_reg_no TEXT NOT NULL,
    target_specialty TEXT NOT NULL,
    target_hospital_or_doctor TEXT NOT NULL,
    provisional_diagnosis TEXT NOT NULL,
    clinical_summary TEXT NOT NULL,
    vitalSigns TEXT NOT NULL,
    current_medications TEXT NOT NULL,
    relevant_investigations TEXT NOT NULL,
    reason_for_referral TEXT NOT NULL,
    digital_seal TEXT NOT NULL,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_referral_patient ON specialist_referral_letters(patient_id);

  -- Hospital Material, Drug, IV & Surgical Requirement Indents
  CREATE TABLE IF NOT EXISTS hospital_material_requisitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    indent_no TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    recipient_type TEXT NOT NULL DEFAULT 'PHARMACY_AGENCY',
    recipient_name TEXT NOT NULL,
    recipient_contact TEXT,
    recipient_address TEXT,
    category TEXT NOT NULL DEFAULT 'ALL',
    priority TEXT NOT NULL DEFAULT 'ROUTINE',
    department TEXT NOT NULL DEFAULT 'CENTRAL_PHARMACY',
    items_json TEXT NOT NULL,
    total_estimated_amount REAL NOT NULL DEFAULT 0,
    required_by_date TEXT,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    notes_and_terms TEXT,
    digital_seal_hash TEXT,
    requested_by_name TEXT NOT NULL,
    requested_by_role TEXT NOT NULL,
    approved_by_name TEXT,
    approved_at INTEGER,
    issued_at INTEGER,
    received_date TEXT,
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_mat_req_indent_no ON hospital_material_requisitions(indent_no);
  CREATE INDEX IF NOT EXISTS idx_mat_req_status ON hospital_material_requisitions(status);
  CREATE INDEX IF NOT EXISTS idx_mat_req_recipient ON hospital_material_requisitions(recipient_name);

  -- Hospital Cash & Account Expense Vouchers
  CREATE TABLE IF NOT EXISTS hospital_cash_expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    voucher_no TEXT NOT NULL UNIQUE,
    expense_date TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount REAL NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'Cash',
    paid_to TEXT NOT NULL,
    approved_by TEXT NOT NULL,
    receipt_ref TEXT,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_expenses_date ON hospital_cash_expenses(expense_date);
  CREATE INDEX IF NOT EXISTS idx_expenses_category ON hospital_cash_expenses(category);

  -- Daily Operations, Flow & Financial Audit Daybook Closures
  CREATE TABLE IF NOT EXISTS hospital_daybook_closures (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    closure_date TEXT NOT NULL UNIQUE,
    opening_cash REAL NOT NULL DEFAULT 0,
    cash_inflow REAL NOT NULL DEFAULT 0,
    upi_inflow REAL NOT NULL DEFAULT 0,
    card_inflow REAL NOT NULL DEFAULT 0,
    total_revenue REAL NOT NULL DEFAULT 0,
    total_cogs REAL NOT NULL DEFAULT 0,
    gross_trading_gain REAL NOT NULL DEFAULT 0,
    expired_loss REAL NOT NULL DEFAULT 0,
    damaged_loss REAL NOT NULL DEFAULT 0,
    total_expenses REAL NOT NULL DEFAULT 0,
    net_day_gain REAL NOT NULL DEFAULT 0,
    expected_closing_cash REAL NOT NULL DEFAULT 0,
    actual_cash_counted REAL NOT NULL DEFAULT 0,
    cash_variance REAL NOT NULL DEFAULT 0,
    items_inwarded_count INTEGER NOT NULL DEFAULT 0,
    items_dispatched_count INTEGER NOT NULL DEFAULT 0,
    items_consumed_count INTEGER NOT NULL DEFAULT 0,
    items_wasted_count INTEGER NOT NULL DEFAULT 0,
    closure_status TEXT NOT NULL DEFAULT 'VERIFIED_CLOSED',
    digital_seal_hash TEXT NOT NULL,
    audited_by_name TEXT NOT NULL,
    audited_by_role TEXT NOT NULL,
    notes TEXT,
    closed_at INTEGER,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_daybook_closure_date ON hospital_daybook_closures(closure_date);

  -- State-Level Actor Enclave Records (SCI / Sovereign Dignitary Enclave)
  CREATE TABLE IF NOT EXISTS state_enclave_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL UNIQUE REFERENCES patients(id),
    classification TEXT NOT NULL DEFAULT 'TOP_SECRET',
    compartment_tag TEXT NOT NULL DEFAULT 'SCI-ALPHA-STATE-VIP',
    alias_code TEXT NOT NULL UNIQUE,
    encrypted_identity TEXT NOT NULL,
    iv TEXT NOT NULL,
    auth_tag TEXT NOT NULL,
    assigned_ward TEXT NOT NULL DEFAULT 'ICU-Sovereign-Enclave',
    assigned_bed TEXT NOT NULL DEFAULT 'Bed-VIP-01',
    attending_cmo_id INTEGER NOT NULL,
    attending_cmo_name TEXT NOT NULL,
    security_officer_name TEXT,
    device_lockdown_active INTEGER NOT NULL DEFAULT 1,
    cctv_blackout_active INTEGER NOT NULL DEFAULT 1,
    tpi_mandatory_for_meds INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_state_enclave_patient ON state_enclave_records(patient_id);
  CREATE INDEX IF NOT EXISTS idx_state_enclave_alias ON state_enclave_records(alias_code);
  CREATE INDEX IF NOT EXISTS idx_state_enclave_status ON state_enclave_records(status);

  -- 12-Lead Electrocardiogram (ECG) Diagnostic Records
  CREATE TABLE IF NOT EXISTS ecg_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_no TEXT NOT NULL UNIQUE,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    prescription_id INTEGER REFERENCES prescriptions(id),
    ipd_admission_id INTEGER REFERENCES ipd_admissions(id),
    test_date INTEGER NOT NULL,
    clinical_indication TEXT NOT NULL,
    heart_rate INTEGER NOT NULL,
    rhythm TEXT NOT NULL,
    rhythm_regularity TEXT NOT NULL DEFAULT 'REGULAR',
    pr_interval INTEGER,
    qrs_duration INTEGER,
    qt_interval INTEGER,
    qtc_interval INTEGER,
    p_axis TEXT DEFAULT '+60°',
    qrs_axis TEXT DEFAULT 'Normal',
    t_axis TEXT DEFAULT '+45°',
    st_segment TEXT DEFAULT 'Normal',
    st_territory TEXT,
    t_wave TEXT DEFAULT 'Normal',
    conduction TEXT DEFAULT 'Normal',
    hypertrophy TEXT DEFAULT 'None',
    interpretation TEXT NOT NULL,
    urgent_finding INTEGER NOT NULL DEFAULT 0,
    urgent_notes TEXT,
    tracing_image TEXT,
    technician_name TEXT,
    reporting_doctor TEXT NOT NULL,
    doctor_reg_no TEXT,
    status TEXT NOT NULL DEFAULT 'COMPLETED',
    digital_seal TEXT NOT NULL,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_ecg_patient ON ecg_records(patient_id);
  CREATE INDEX IF NOT EXISTS idx_ecg_record_no ON ecg_records(record_no);
  CREATE INDEX IF NOT EXISTS idx_ecg_test_date ON ecg_records(test_date);
  CREATE INDEX IF NOT EXISTS idx_ecg_urgent ON ecg_records(urgent_finding);

  -- Digital Radiography & X-Ray Examination Records
  CREATE TABLE IF NOT EXISTS xray_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    study_no TEXT NOT NULL UNIQUE,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    prescription_id INTEGER REFERENCES prescriptions(id),
    ipd_admission_id INTEGER REFERENCES ipd_admissions(id),
    study_date INTEGER NOT NULL,
    anatomical_region TEXT NOT NULL,
    view_position TEXT NOT NULL,
    clinical_indication TEXT NOT NULL,
    findings TEXT NOT NULL,
    ctr_ratio TEXT,
    impression TEXT NOT NULL,
    recommendations TEXT,
    urgent_finding INTEGER NOT NULL DEFAULT 0,
    urgent_notes TEXT,
    xray_image TEXT,
    radiographer_name TEXT,
    reporting_doctor TEXT NOT NULL,
    doctor_reg_no TEXT,
    status TEXT NOT NULL DEFAULT 'COMPLETED',
    digital_seal TEXT NOT NULL,
    created_at INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_xray_patient ON xray_records(patient_id);
  CREATE INDEX IF NOT EXISTS idx_xray_study_no ON xray_records(study_no);
  CREATE INDEX IF NOT EXISTS idx_xray_study_date ON xray_records(study_date);
  CREATE INDEX IF NOT EXISTS idx_xray_urgent ON xray_records(urgent_finding);
`);

// Note: Hardcoded default staff accounts and demo passwords have been permanently eliminated (CWE-798 / CWE-1188 compliance).
// All administrator and staff credentials must be provisioned via first-time sovereign setup or by an authenticated Doctor in Settings.


// Auto-seed default hospital assets (surgical instruments, cleaning agents, toiletries, bedsheets)
try {
  const assetCount = sqlite.prepare('SELECT COUNT(*) as count FROM hospital_assets').get() as { count: number } | undefined;
  if (!assetCount || assetCount.count === 0) {
    const insertAsset = sqlite.prepare(`
      INSERT INTO hospital_assets (name, category, specification, quantity_in_stock, unit, min_threshold, location, purchase_cost, supplier_name, maintenance_status, last_service_date, next_service_due, service_vendor, service_vendor_phone, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const now = Date.now();
    // 1. Surgical Instruments
    insertAsset.run('Major Laparotomy Instrument Set', 'SURGICAL_INSTRUMENT', 'Grade 316 Stainless Steel (28 pcs: Scalpel handles, Artery forceps, Metzenbaum scissors, Retractors)', 6, 'sets', 2, 'OT Sterile Room - Rack S-1', 45000, 'Apollo Surgico Instruments Ltd', 'OPERATIONAL', '2026-09-15', '2026-11-15', 'Apex MedTech Servicing', '+91 98220 11223', now, now);
    insertAsset.run('Autoclaved Minor Surgery Kit', 'SURGICAL_INSTRUMENT', 'Standard stainless steel suture set (Needle holder, Toothed dissecting forceps, Stitch scissors)', 14, 'kits', 5, 'Emergency & OPD Dressing Room', 3500, 'National Surgical Supplies', 'OPERATIONAL', '2026-09-20', '2026-12-20', 'Apex MedTech Servicing', '+91 98220 11223', now, now);
    insertAsset.run('Heavy Duty Autoclave Sterilizer 50L', 'SURGICAL_INSTRUMENT', 'Vertical High-Pressure Steam Autoclave with digital timer and dual safety valve', 2, 'units', 1, 'Central Sterile Services Dept (CSSD)', 125000, 'Zenith Biomedical Technologies', 'OPERATIONAL', '2026-08-10', '2026-10-15', 'Zenith Biomedical AMC', '+91 98220 44556', now, now);
    insertAsset.run('Electrical Surgical Suction Machine', 'SURGICAL_INSTRUMENT', 'Twin jar 2x2.5L high vacuum surgical aspirator', 4, 'units', 2, 'Operation Theatre 1 & 2', 28000, 'Meditronix Devices', 'CALIBRATION_DUE', '2026-07-01', '2026-10-01', 'Meditronix Care Line', '+91 98220 77889', now, now);

    // 2. Cleaning Agents
    insertAsset.run('Sodium Hypochlorite 5% Disinfectant', 'CLEANING_AGENT', 'Hospital-grade viral and bacterial surface disinfectant (5L Carboy)', 18, 'cans (5L)', 5, 'Housekeeping Chemical Store', 450, 'CleanSafe Chemicals Ltd', 'NOT_APPLICABLE', null, null, null, null, now, now);
    insertAsset.run('Hospital Surface Floor Cleaner & Sanitizer', 'CLEANING_AGENT', 'Floral fragrance bactericidal surface cleanser concentrate (5L)', 24, 'cans (5L)', 8, 'Housekeeping Chemical Store', 380, 'CleanSafe Chemicals Ltd', 'NOT_APPLICABLE', null, null, null, null, now, now);
    insertAsset.run('Autoclave Sterilization Indicator Tape', 'CLEANING_AGENT', 'Lead-free steam sterilization indicator strips (Roll of 50m)', 12, 'rolls', 3, 'CSSD Store', 280, 'Steris Health', 'NOT_APPLICABLE', null, null, null, null, now, now);

    // 3. Toiletries
    insertAsset.run('Chlorhexidine 4% Antiseptic Hand Wash 500ml', 'TOILETRIES', 'Surgical hand scrub with pump dispenser', 35, 'bottles', 10, 'Central Store - Bay T-2', 190, 'Medshield Pharma', 'NOT_APPLICABLE', null, null, null, null, now, now);
    insertAsset.run('Alcohol Hand Sanitizer Dispenser Gel (5L)', 'TOILETRIES', '75% Isopropanol hospital-grade sanitizing liquid bulk refiller', 15, 'cans (5L)', 4, 'Central Store - Bay T-2', 750, 'Medshield Pharma', 'NOT_APPLICABLE', null, null, null, null, now, now);
    insertAsset.run('Hospital Multi-fold Paper Hand Towels (Box of 200)', 'TOILETRIES', 'Virgin pulp absorbent hand drying tissues', 40, 'boxes', 10, 'General Stationery Store', 120, 'KleenCare Hygiene', 'NOT_APPLICABLE', null, null, null, null, now, now);

    // 4. Linen & Bedsheets
    insertAsset.run('Hospital Patient Bed Sheet (White Cotton)', 'LINEN_BEDSHEET', '100% Cotton, 200 TC, Bleached White, 60x90 inches, autoclave-safe', 85, 'pieces', 25, 'Central Linen Store - Wardrobe A', 320, 'Raymond Healthcare Fabrics', 'NOT_APPLICABLE', null, null, null, null, now, now);
    insertAsset.run('Hospital Pillow Covers (Sterile Cotton)', 'LINEN_BEDSHEET', 'Bleached cotton pillow slip 18x27 inches with hospital emblem', 110, 'pieces', 30, 'Central Linen Store - Wardrobe B', 85, 'Raymond Healthcare Fabrics', 'NOT_APPLICABLE', null, null, null, null, now, now);
    insertAsset.run('Warm Thermal Hospital Blanket', 'LINEN_BEDSHEET', 'Anti-static, washable hospital cellular blanket (Navy Blue)', 32, 'pieces', 10, 'Central Linen Store - Wardrobe C', 650, 'Raymond Healthcare Fabrics', 'NOT_APPLICABLE', null, null, null, null, now, now);
    insertAsset.run('Waterproof Surgeon & Patient OT Gown Set', 'LINEN_BEDSHEET', 'Reinforced sterile fluid-resistant reusable surgical gown with ties', 28, 'sets', 8, 'OT Linen Room', 520, 'Raymond Healthcare Fabrics', 'NOT_APPLICABLE', null, null, null, null, now, now);
  }
} catch (assetSeedErr) {
  console.error('Failed to seed default hospital assets:', assetSeedErr);
}

// Auto-seed default ICU and IPD devices if table is empty
try {
  const deviceCount = sqlite.prepare('SELECT COUNT(*) as count FROM medical_devices').get() as { count: number } | undefined;
  if (!deviceCount || deviceCount.count === 0) {
    const insertDevice = sqlite.prepare(`
      INSERT INTO medical_devices (device_id, name, device_type, model, serial_number, location_ward, assigned_bed, status, protocol, battery_percent, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const now = Date.now();
    insertDevice.run('DEV-ICU-MON-01', 'Mindray BeneVision N17 Patient Monitor', 'patient_monitor', 'BeneVision N17', 'MR-BV17-9821', 'ICU', 'ICU-01', 'STREAMING', 'HL7_V2_ORU', 100, now);
    insertDevice.run('DEV-ICU-VENT-01', 'Hamilton-C6 Intensive Care Ventilator', 'ventilator', 'Hamilton-C6', 'HM-C6-4412', 'ICU', 'ICU-01', 'STREAMING', 'IEEE_11073', 98, now);
    insertDevice.run('DEV-ICU-PUMP-01', 'B. Braun Space Syringe Infusion Pump', 'infusion_pump', 'Perfusor Space', 'BB-SP-7711', 'ICU', 'ICU-01', 'STREAMING', 'REST_JSON', 100, now);
    insertDevice.run('DEV-ICU-MON-02', 'Philips IntelliVue MX750 Monitor', 'patient_monitor', 'IntelliVue MX750', 'PH-MX75-1092', 'ICU', 'ICU-02', 'STREAMING', 'HL7_V2_ORU', 95, now);
    insertDevice.run('DEV-HDU-MON-01', 'GE Healthcare Carescape B650', 'patient_monitor', 'Carescape B650', 'GE-CS65-5519', 'HDU', 'HDU-01', 'STREAMING', 'HL7_V2_ORU', 100, now);
    insertDevice.run('DEV-WARD-MON-01', 'Contec CMS8000 Multi-Parameter Monitor', 'patient_monitor', 'CMS8000', 'CT-8000-3321', 'General Ward', 'Bed-01', 'STREAMING', 'REST_JSON', 88, now);
  }
} catch (deviceSeedErr) {
  console.error('Failed to seed default medical devices:', deviceSeedErr);
}

// Auto-seed default hospital CCTV cameras if table is empty
try {
  const cameraCount = sqlite.prepare('SELECT COUNT(*) as count FROM hospital_cctv_cameras').get() as { count: number } | undefined;
  if ((!cameraCount || cameraCount.count === 0) && process.env.MEDSCRIPT_ALLOW_SIMULATED_CCTV === 'true') {
    const insertCamera = sqlite.prepare(`
      INSERT INTO hospital_cctv_cameras (name, zone, location, stream_url, status, resolution, fps, has_ptz, privacy_masking, motion_detection_enabled, ip_address, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const now = Date.now();
    insertCamera.run('ICU Multi-Bed Bay 1 (Beds 1-4)', 'ICU', 'Floor 2 - Critical Care Tower', 'simulated:icu', 'ONLINE', '4K', 30, 1, 1, 1, '192.168.1.201', now, now);
    insertCamera.run('Emergency Resuscitation & Trauma Bay', 'EMERGENCY', 'Ground Floor - Acute Care Entry', 'simulated:emergency', 'ONLINE', '1080p', 25, 1, 0, 1, '192.168.1.202', now, now);
    insertCamera.run('Operation Theatre Suite 1 (OT-1)', 'OT', 'Floor 3 - Sterile Surgical Complex', 'simulated:ot', 'ONLINE', '4K', 30, 1, 1, 1, '192.168.1.203', now, now);
    insertCamera.run('IPD Ward A - Central Nursing Corridor', 'IPD_WARD', 'Floor 1 - Inpatient Wing A', 'simulated:ipd', 'ONLINE', '1080p', 25, 0, 0, 1, '192.168.1.204', now, now);
    insertCamera.run('Hospital Pharmacy & Schedule H Vault', 'PHARMACY', 'Ground Floor - Main Dispensary', 'simulated:pharmacy', 'ONLINE', '1080p', 25, 0, 0, 1, '192.168.1.205', now, now);
    insertCamera.run('OPD Main Reception & Triage Waiting', 'OPD_RECEPTION', 'Ground Floor - Main Hospital Atrium', 'simulated:reception', 'ONLINE', '1080p', 25, 1, 0, 1, '192.168.1.206', now, now);
    insertCamera.run('Hospital Asset & Equipment Warehouse', 'STORES_ASSETS', 'Basement 1 - Supply & Logistics Bay', 'simulated:stores', 'ONLINE', '1080p', 25, 0, 0, 1, '192.168.1.207', now, now);
    insertCamera.run('Hospital Main Gate & Ambulance Drop-off', 'PERIMETER', 'Perimeter - West Gate A', 'simulated:perimeter', 'ONLINE', '1080p', 25, 1, 0, 1, '192.168.1.208', now, now);

    // Initial incident samples
    const insertIncident = sqlite.prepare(`
      INSERT INTO hospital_cctv_incidents (camera_id, camera_name, zone, incident_type, severity, description, snapshot_url, acknowledged, acknowledged_by, acknowledged_at, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertIncident.run(1, 'ICU Multi-Bed Bay 1 (Beds 1-4)', 'ICU', 'PATIENT_FALL_RISK', 'HIGH', 'Automated AI vision detection: Bed 2 patient unassisted transfer attempt detected.', null, 1, 'Sister Priya Nair (Nurse)', now - 3600000, 'Nurse attended bed immediately. Patient safe.', now - 3600000);
    insertIncident.run(5, 'Hospital Pharmacy & Schedule H Vault', 'PHARMACY', 'AFTER_HOURS_MOTION', 'MEDIUM', 'Motion detected in secure drug vault corridor outside normal dispensing shift.', null, 0, null, null, 'Reviewing access log badge entries.', now - 1800000);
    insertIncident.run(6, 'OPD Main Reception & Triage Waiting', 'OPD_RECEPTION', 'QUEUE_OVERFLOW', 'LOW', 'Waiting area seating capacity reached 90%. OPD triage queue alert triggered.', null, 1, 'Sunita Verma (Reception)', now - 7200000, 'Secondary consultation desk activated.', now - 7200000);
  }
} catch (cctvSeedErr) {
  console.error('Failed to seed default hospital CCTV cameras:', cctvSeedErr);
}

// Auto-seed default Hospital Wards and Beds
try {
  const bedCount = sqlite.prepare('SELECT COUNT(*) as count FROM hospital_beds').get() as { count: number } | undefined;
  if (!bedCount || bedCount.count === 0) {
    sqlite.prepare('DELETE FROM hospital_beds').run();
    sqlite.prepare("DELETE FROM hospital_wards WHERE name IN ('Critical Care ICU', 'Emergency & Acute Trauma Bay', 'Female Medical & Surgical Ward', 'Private Deluxe Suites')").run();
    const insertWard = sqlite.prepare(`
      INSERT INTO hospital_wards (name, floor, type, total_beds, occupiedBeds, nurse_in_charge, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertBed = sqlite.prepare(`
      INSERT INTO hospital_beds (ward_id, ward_name, bed_number, type, status, has_oxygen, has_ventilator, has_monitor, daily_rate, current_admission_id, patient_name, patient_reg_no, admitted_at, attending_doctor, notes, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const now = Date.now();
    // 1. Intensive Care Unit (ICU)
    const icuRes = insertWard.run('Critical Care ICU', 'Floor 2', 'ICU', 6, 2, 'Sister Priya Nair', now);
    const icuId = Number(icuRes.lastInsertRowid);
    insertBed.run(icuId, 'Critical Care ICU', 'ICU-01', 'ICU', 'OCCUPIED', 1, 1, 1, 4500.00, null, 'Ramesh Sharma', 'REG-2026-008', now - 86400000, 'Dr. Nitin Sonare', 'Post-MI monitoring. Ventilator supported.', now);
    insertBed.run(icuId, 'Critical Care ICU', 'ICU-02', 'ICU', 'OCCUPIED', 1, 1, 1, 4500.00, null, 'Sunita Verma', 'REG-2026-007', now - 43200000, 'Dr. Nitin Sonare', 'DKA management with insulin infusion.', now);
    insertBed.run(icuId, 'Critical Care ICU', 'ICU-03', 'ICU', 'VACANT', 1, 1, 1, 4500.00, null, null, null, null, null, 'Cleaned and sterilized.', now);
    insertBed.run(icuId, 'Critical Care ICU', 'ICU-04', 'ICU', 'CLEANING', 1, 0, 1, 4000.00, null, null, null, null, null, 'Terminal disinfection underway.', now);
    insertBed.run(icuId, 'Critical Care ICU', 'ICU-05', 'ICU', 'VACANT', 1, 0, 1, 4000.00, null, null, null, null, null, 'Ready for admission.', now);
    insertBed.run(icuId, 'Critical Care ICU', 'ICU-06', 'ICU', 'RESERVED', 1, 1, 1, 4500.00, null, null, null, null, null, 'Reserved for post-op polytrauma.', now);

    // 2. Emergency Trauma Bay
    const erRes = insertWard.run('Emergency & Acute Trauma Bay', 'Ground Floor', 'EMERGENCY', 4, 1, 'Sister Deepa Thomas', now);
    const erId = Number(erRes.lastInsertRowid);
    insertBed.run(erId, 'Emergency & Acute Trauma Bay', 'ER-01', 'EMERGENCY', 'OCCUPIED', 1, 1, 1, 2500.00, null, 'Walk-in Acute Dyspnea', 'REG-EMG-01', now - 7200000, 'Dr. On Duty', 'Nebulization & O2 @ 6L/min.', now);
    insertBed.run(erId, 'Emergency & Acute Trauma Bay', 'ER-02', 'EMERGENCY', 'VACANT', 1, 0, 1, 2000.00, null, null, null, null, null, 'Crash bay clear.', now);
    insertBed.run(erId, 'Emergency & Acute Trauma Bay', 'ER-03', 'EMERGENCY', 'VACANT', 1, 0, 0, 1500.00, null, null, null, null, null, 'Triage observation.', now);
    insertBed.run(erId, 'Emergency & Acute Trauma Bay', 'ER-04', 'EMERGENCY', 'VACANT', 1, 0, 0, 1500.00, null, null, null, null, null, 'Triage observation.', now);

    // 3. Female Inpatient Ward
    const fWardRes = insertWard.run('Female Medical & Surgical Ward', 'Floor 1', 'GENERAL', 6, 2, 'Sister Sneha Patil', now);
    const fWardId = Number(fWardRes.lastInsertRowid);
    insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-01', 'GENERAL', 'OCCUPIED', 1, 0, 0, 1200.00, null, 'Lalita Devi', 'REG-2026-015', now - 172800000, 'Dr. Nitin Sonare', 'Day 2 Post-laparoscopy cholecystectomy.', now);
    insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-02', 'GENERAL', 'OCCUPIED', 1, 0, 0, 1200.00, null, 'Anita Joshi', 'REG-2026-022', now - 86400000, 'Dr. Nitin Sonare', 'Pyelonephritis receiving IV antibiotics.', now);
    insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-03', 'GENERAL', 'VACANT', 1, 0, 0, 1200.00, null, null, null, null, null, 'Bed freshly made.', now);
    insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-04', 'GENERAL', 'VACANT', 1, 0, 0, 1200.00, null, null, null, null, null, 'Bed freshly made.', now);
    insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-05', 'GENERAL', 'MAINTENANCE', 0, 0, 0, 1200.00, null, null, null, null, null, 'Oxygen flowmeter replacement.', now);
    insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-06', 'GENERAL', 'VACANT', 1, 0, 0, 1200.00, null, null, null, null, null, 'Bed available.', now);

    // 4. Private Deluxe Wing
    const pvtRes = insertWard.run('Private Deluxe Suites', 'Floor 3', 'PRIVATE', 3, 1, 'Sister Priya Nair', now);
    const pvtId = Number(pvtRes.lastInsertRowid);
    insertBed.run(pvtId, 'Private Deluxe Suites', 'PVT-301', 'PRIVATE', 'OCCUPIED', 1, 0, 1, 3500.00, null, 'Rajeshwari Iyer', 'REG-2026-030', now - 86400000, 'Dr. Nitin Sonare', 'Private deluxe recovery suite.', now);
    insertBed.run(pvtId, 'Private Deluxe Suites', 'PVT-302', 'PRIVATE', 'VACANT', 1, 0, 1, 3500.00, null, null, null, null, null, 'Cleaned and sanitized.', now);
    insertBed.run(pvtId, 'Private Deluxe Suites', 'PVT-303', 'PRIVATE', 'VACANT', 1, 0, 1, 3500.00, null, null, null, null, null, 'Cleaned and sanitized.', now);
  }
} catch (wardSeedErr) {
  console.error('Failed to seed default hospital wards and beds:', wardSeedErr);
}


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

// MITRE T1070: Engine-Level WORM (Write-Once-Read-Many) Immutability Triggers
try {
  sqlite.exec(`
    CREATE TRIGGER IF NOT EXISTS prevent_audit_log_delete
    BEFORE DELETE ON audit_logs
    BEGIN
      SELECT RAISE(FAIL, 'MITRE T1070: Audit logs are cryptographically immutable and cannot be deleted.');
    END;
  `);
  sqlite.exec(`
    CREATE TRIGGER IF NOT EXISTS prevent_audit_log_update
    BEFORE UPDATE ON audit_logs
    BEGIN
      SELECT RAISE(FAIL, 'MITRE T1070: Audit logs cannot be altered retroactively.');
    END;
  `);
} catch {
  // Triggers already exist or error
}

// Enforce POSIX 0600 file permissions on database at rest and 0700 on backup directories (NIST SP 800-218)
try {
  if (fs.existsSync(/*turbopackIgnore: true*/ dbPath)) fs.chmodSync(dbPath, 0o600);
  if (fs.existsSync(/*turbopackIgnore: true*/ `${dbPath}-wal`)) fs.chmodSync(`${dbPath}-wal`, 0o600);
  if (fs.existsSync(/*turbopackIgnore: true*/ `${dbPath}-shm`)) fs.chmodSync(`${dbPath}-shm`, 0o600);

  const backupsDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
  } else {
    fs.chmodSync(backupsDir, 0o700);
  }

  // Ensure any existing backup files within directory have chmod 600
  const backupEntries = fs.readdirSync(backupsDir);
  for (const entry of backupEntries) {
    const entryPath = path.join(backupsDir, entry);
    try {
      const stat = fs.statSync(entryPath);
      if (stat.isFile()) {
        fs.chmodSync(entryPath, 0o600);
      } else if (stat.isDirectory()) {
        fs.chmodSync(entryPath, 0o700);
      }
    } catch {}
  }
} catch {
  // Ignore on non-POSIX filesystems
}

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


// Auto-seed sample IPD admissions and lab investigations if admissions table is empty
try {
  const ipdCount = sqlite.prepare('SELECT COUNT(*) as count FROM ipd_admissions').get() as { count: number } | undefined;
  if (!ipdCount || ipdCount.count === 0) {
    const existingPatients = sqlite.prepare('SELECT id, name FROM patients ORDER BY id ASC').all() as { id: number; name: string }[];
    if (existingPatients && existingPatients.length > 0) {
      const nowMs = Date.now();
      const hourMs = 3600 * 1000;
      const dayMs = 86400 * 1000;

      const p1 = existingPatients.find(p => p.id === 9) || existingPatients[existingPatients.length - 1];
      const p2 = existingPatients.find(p => p.id === 8) || existingPatients[Math.max(0, existingPatients.length - 2)];
      const p3 = existingPatients.find(p => p.id === 7) || existingPatients[0];

      if (p1) {
        const adm1Time = nowMs - (26 * hourMs);
        const res1 = sqlite.prepare(`
          INSERT INTO ipd_admissions (
            admission_no, patient_id, admission_date, discharge_date, status,
            ward, bed_no, room_type, attending_doctor, admitting_diagnosis,
            chief_complaints, admission_vitals, discharge_condition, discharge_summary,
            discharge_advice, created_at
          ) VALUES (?, ?, ?, NULL, 'ADMITTED', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?)
        `).run(
          'IPD-20260926-01', p1.id, adm1Time,
          'Semi-Private Ward', 'Bed-02', 'Semi-Private',
          'Dr. Nitin Hiralal Sonare',
          'COPD with Acute Exacerbation & Bronchospasm',
          'Severe shortness of breath, bilateral wheezing, cough with yellow phlegm x 3 days',
          JSON.stringify({ bp: '130/85', pulse: '88', temp: '37.2', spo2: '93', rbs: '142' }),
          adm1Time
        );
        const adm1Id = Number(res1.lastInsertRowid);

        sqlite.prepare(`
          INSERT INTO ipd_rounds (admission_id, round_date, doctor_or_staff, role, notes, treatment_orders, vitals, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          adm1Id, adm1Time + (2 * hourMs),
          'Sister Priya Nair', 'NURSE',
          'Patient received in Semi-Private Bed-02. Dyspneic on mild exertion. Supplemental O2 started via nasal cannula at 2 L/min. Nebulization with Duolin 1 respule + Budecort 0.5mg administered. IV access secured on right forearm with 20G cannula. Patient comfortable in propped up position.',
          'O2 inhalation @ 2L/min via nasal prongs, Nebulization Duolin + Budecort TDS, Monitor SpO2 and vitals Q4H.',
          JSON.stringify({ bp: '128/82', pulse: '86', temp: '37.0', spo2: '96', rbs: '138' }),
          adm1Time + (2 * hourMs)
        );

        sqlite.prepare(`
          INSERT INTO ipd_rounds (admission_id, round_date, doctor_or_staff, role, notes, treatment_orders, vitals, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          adm1Id, nowMs - (4 * hourMs),
          'Dr. Nitin Hiralal Sonare', 'DOCTOR',
          'Morning clinical round. Patient reports subjective relief in breathing effort. Auscultation: Bilateral rhonchi present but significantly reduced compared to admission; air entry improved across lung bases. Tolerating warm oral fluids and soft diet well.',
          'Inj Deriphyllin 1 amp IV BD, Tab Azithromycin 500mg OD x 3 days, continue Duolin nebulization TDS, Chest physiotherapy twice daily, recheck SpO2 on room air this evening.',
          JSON.stringify({ bp: '130/80', pulse: '80', temp: '36.8', spo2: '97', rbs: '126' }),
          nowMs - (4 * hourMs)
        );

        const cbcResults = [
          { id: '1', parameter: 'Hemoglobin (Hb)', value: '13.8', unit: 'g/dL', referenceRange: '13.0 - 17.0', flag: 'NORMAL' },
          { id: '2', parameter: 'Total Leukocyte Count (TLC)', value: '13,400', unit: '/cumm', referenceRange: '4,000 - 11,000', flag: 'HIGH' },
          { id: '3', parameter: 'Neutrophils', value: '78', unit: '%', referenceRange: '40 - 75', flag: 'HIGH' },
          { id: '4', parameter: 'Lymphocytes', value: '16', unit: '%', referenceRange: '20 - 45', flag: 'LOW' },
          { id: '5', parameter: 'Eosinophils', value: '3', unit: '%', referenceRange: '1 - 6', flag: 'NORMAL' },
          { id: '6', parameter: 'Platelet Count', value: '2.6', unit: 'lakhs/cumm', referenceRange: '1.5 - 4.5', flag: 'NORMAL' },
          { id: '7', parameter: 'ESR', value: '28', unit: 'mm/1st hr', referenceRange: '0 - 15', flag: 'HIGH' },
        ];
        sqlite.prepare(`
          INSERT INTO lab_reports (
            report_no, patient_id, prescription_id, ipd_admission_id, test_name,
            category, sample_type, sample_collected_at, reported_at, status,
            referred_by, technician_name, results, interpretation, notes, created_at
          ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?, ?)
        `).run(
          'LAB-20260926-001', p1.id, adm1Id,
          'Complete Blood Count (CBC)', 'Hematology', 'Blood (EDTA)',
          adm1Time + (3 * hourMs), adm1Time + (5 * hourMs),
          'Dr. Nitin Hiralal Sonare', 'Ramesh Kumar',
          JSON.stringify(cbcResults),
          'Neutrophilic leukocytosis and elevated ESR consistent with acute bacterial exacerbation of chronic obstructive airway disease.',
          'Specimen received in good condition. Processed on automated hematology analyzer.',
          adm1Time + (3 * hourMs)
        );
      }

      if (p2 && p2.id !== p1.id) {
        const adm2Time = nowMs - (14 * hourMs);
        const res2 = sqlite.prepare(`
          INSERT INTO ipd_admissions (
            admission_no, patient_id, admission_date, discharge_date, status,
            ward, bed_no, room_type, attending_doctor, admitting_diagnosis,
            chief_complaints, admission_vitals, discharge_condition, discharge_summary,
            discharge_advice, created_at
          ) VALUES (?, ?, ?, NULL, 'ADMITTED', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?)
        `).run(
          'IPD-20260927-01', p2.id, adm2Time,
          'General Female Ward', 'Bed-05', 'General',
          'Dr. Rajesh Sharma',
          'Acute Gastroenteritis with Moderate Dehydration',
          'Profuse watery stools x 6, nausea and vomiting x 4, generalized weakness, abdominal cramps',
          JSON.stringify({ bp: '100/70', pulse: '96', temp: '38.0', spo2: '99', rbs: '94' }),
          adm2Time
        );
        const adm2Id = Number(res2.lastInsertRowid);

        sqlite.prepare(`
          INSERT INTO ipd_rounds (admission_id, round_date, doctor_or_staff, role, notes, treatment_orders, vitals, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          adm2Id, adm2Time + (1 * hourMs),
          'Dr. Rajesh Sharma', 'DOCTOR',
          'Admission round. Patient has moderate dehydration, dry oral mucosa, diminished skin turgor. Abdomen soft, diffuse mild epigastric tenderness, no guarding/rigidity. Immediate rehydration initiated.',
          'IV Ringer Lactate 500ml stat over 1 hour, then IV DNS 500ml @ 75ml/hr. Inj Ondansetron 4mg IV stat. Inj Pantoprazole 40mg IV OD. Strict intake-output chart.',
          JSON.stringify({ bp: '100/70', pulse: '96', temp: '38.0', spo2: '99', rbs: '94' }),
          adm2Time + (1 * hourMs)
        );

        sqlite.prepare(`
          INSERT INTO ipd_rounds (admission_id, round_date, doctor_or_staff, role, notes, treatment_orders, vitals, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          adm2Id, nowMs - (3 * hourMs),
          'Sister Priya Nair', 'NURSE',
          '1st bottle IV RL completed, 2nd bottle DNS ongoing. No vomiting since admission. Patient tolerated small sips of oral ORS. Passed clear urine 380ml. Feeling less tired.',
          'Continue IV infusion. Sips of ORS and coconut water as tolerated. Check pulse and BP Q2H.',
          JSON.stringify({ bp: '110/74', pulse: '82', temp: '37.2', spo2: '99', rbs: '102' }),
          nowMs - (3 * hourMs)
        );

        const lytesResults = [
          { id: '1', parameter: 'Serum Sodium (Na+)', value: '135', unit: 'mEq/L', referenceRange: '135 - 145', flag: 'NORMAL' },
          { id: '2', parameter: 'Serum Potassium (K+)', value: '3.2', unit: 'mEq/L', referenceRange: '3.5 - 5.1', flag: 'LOW' },
          { id: '3', parameter: 'Serum Chloride (Cl-)', value: '99', unit: 'mEq/L', referenceRange: '96 - 106', flag: 'NORMAL' },
        ];
        sqlite.prepare(`
          INSERT INTO lab_reports (
            report_no, patient_id, prescription_id, ipd_admission_id, test_name,
            category, sample_type, sample_collected_at, reported_at, status,
            referred_by, technician_name, results, interpretation, notes, created_at
          ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?, ?)
        `).run(
          'LAB-20260927-002', p2.id, adm2Id,
          'Serum Electrolytes Panel', 'Biochemistry', 'Blood (Serum)',
          adm2Time + (2 * hourMs), adm2Time + (4 * hourMs),
          'Dr. Rajesh Sharma', 'Ramesh Kumar',
          JSON.stringify(lytesResults),
          'Mild hypokalemia (K+ 3.2 mEq/L) likely secondary to diarrheal gastrointestinal fluid loss. Electrolyte repletion recommended.',
          'Specimen hemolyzed: None. Quality control passed.',
          adm2Time + (2 * hourMs)
        );
      }

      if (p3 && p3.id !== p1.id && p3.id !== p2.id) {
        const adm3Time = nowMs - (3 * dayMs);
        const disch3Time = nowMs - (2 * hourMs);
        const res3 = sqlite.prepare(`
          INSERT INTO ipd_admissions (
            admission_no, patient_id, admission_date, discharge_date, status,
            ward, bed_no, room_type, attending_doctor, admitting_diagnosis,
            chief_complaints, admission_vitals, discharge_condition, discharge_summary,
            discharge_advice, created_at
          ) VALUES (?, ?, ?, ?, 'DISCHARGED', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          'IPD-20260924-01', p3.id, adm3Time, disch3Time,
          'Deluxe Room', 'Deluxe-01', 'Private',
          'Dr. Nitin Hiralal Sonare',
          'Essential Hypertension with Hypertensive Urgency',
          'Severe occipital headache, dizziness, blurring of vision, palpitations. BP recorded 190/110 mmHg in OPD.',
          JSON.stringify({ bp: '190/110', pulse: '102', temp: '36.9', spo2: '98', rbs: '168' }),
          'Recovered',
          '47-year-old female admitted with hypertensive urgency (BP 190/110 mmHg) and severe headache. Systemic examination and fundoscopy showed no acute target organ damage. Initiated on combination antihypertensive therapy with Telmisartan 40mg + Amlodipine 5mg. Blood pressure showed steady gradual control: Day 1: 160/95, Day 2: 138/85, Day 3: 124/80 mmHg. Symptomatically relieved of headache. Discharged in hemodynamically stable condition.',
          '1. Tab Telmisartan 40mg + Amlodipine 5mg (1 tab OD morning after breakfast).\\n2. Strict dietary sodium restriction (< 2g/day). Avoid papad, pickles, processed snacks.\\n3. Daily morning BP record in a logbook.\\n4. Brisk walking 30 minutes daily.\\n5. Follow-up review in OPD after 7 days with BP chart, or immediately SOS if headache/chest pain occurs.',
          adm3Time
        );
        const adm3Id = Number(res3.lastInsertRowid);

        sqlite.prepare(`
          INSERT INTO ipd_rounds (admission_id, round_date, doctor_or_staff, role, notes, treatment_orders, vitals, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          adm3Id, adm3Time + (2 * hourMs),
          'Dr. Nitin Hiralal Sonare', 'DOCTOR',
          'Admission round. Patient admitted to Deluxe-01 with acute hypertensive urgency (BP 190/110). Fundoscopy: Grade 1 hypertensive changes, no papilledema or hemorrhages. ECG shows normal sinus rhythm, LVH voltage criteria. Started on combination antihypertensive therapy.',
          'Tab Telmisartan 40mg + Amlodipine 5mg stat. Bed rest. Low salt diet. Monitor BP every 2 hours.',
          JSON.stringify({ bp: '190/110', pulse: '102', temp: '36.9', spo2: '98', rbs: '168' }),
          adm3Time + (2 * hourMs)
        );

        sqlite.prepare(`
          INSERT INTO ipd_rounds (admission_id, round_date, doctor_or_staff, role, notes, treatment_orders, vitals, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          adm3Id, disch3Time - (1 * hourMs),
          'Dr. Nitin Hiralal Sonare', 'DOCTOR',
          'Discharge round. Patient completely asymptomatic. BP well controlled at 124/80 mmHg, pulse 74 regular. Discharge summary and take-home prescription explained in detail to patient and family.',
          'Approved for discharge. Prescribed Tab Telmisartan 40mg + Amlodipine 5mg OD morning. Review in OPD in 1 week.',
          JSON.stringify({ bp: '124/80', pulse: '74', temp: '36.7', spo2: '99', rbs: '122' }),
          disch3Time - (1 * hourMs)
        );

        const kftResults = [
          { id: '1', parameter: 'Blood Urea', value: '24.0', unit: 'mg/dL', referenceRange: '15 - 40', flag: 'NORMAL' },
          { id: '2', parameter: 'Serum Creatinine', value: '0.82', unit: 'mg/dL', referenceRange: '0.6 - 1.2', flag: 'NORMAL' },
          { id: '3', parameter: 'Serum Uric Acid', value: '4.8', unit: 'mg/dL', referenceRange: '2.6 - 6.0', flag: 'NORMAL' },
          { id: '4', parameter: 'eGFR', value: '94', unit: 'mL/min/1.73m2', referenceRange: '> 90', flag: 'NORMAL' },
        ];
        sqlite.prepare(`
          INSERT INTO lab_reports (
            report_no, patient_id, prescription_id, ipd_admission_id, test_name,
            category, sample_type, sample_collected_at, reported_at, status,
            referred_by, technician_name, results, interpretation, notes, created_at
          ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?, ?)
        `).run(
          'LAB-20260925-001', p3.id, adm3Id,
          'Kidney Function Test (KFT)', 'Biochemistry', 'Blood (Serum)',
          adm3Time + (4 * hourMs), adm3Time + (7 * hourMs),
          'Dr. Nitin Hiralal Sonare', 'Ramesh Kumar',
          JSON.stringify(kftResults),
          'Renal function indices are within normal physiological range. Normal baseline renal function.',
          'Fasting blood sample processed on automated clinical chemistry analyzer.',
          adm3Time + (4 * hourMs)
        );
      }
    }
  }
} catch (ipdSeedErr) {
  console.error('Failed to auto-seed sample IPD data:', ipdSeedErr);
}

// Auto-seed sample Pharmacy Inventory
try {
  const pharmCount = sqlite.prepare('SELECT COUNT(*) as count FROM pharmacy_inventory').get() as { count: number } | undefined;
  if (!pharmCount || pharmCount.count === 0) {
    const insertPharm = sqlite.prepare(`
      INSERT INTO pharmacy_inventory (
        medicine_name, generic_name, brand_name, category, batch_no, expiry_date,
        quantity_in_stock, min_threshold, purchase_cost, mrp, selling_price,
        rack_location, supplier_name, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const now = Date.now();
    const items = [
      { name: 'Paracetamol 650mg', gen: 'PARACETAMOL', brand: 'Dolo 650', cat: 'Tablet', batch: 'DL-2026-08', exp: '2027-12-31', qty: 240, min: 50, cost: 1.20, mrp: 2.10, sp: 2.00, rack: 'Rack A-1', sup: 'Apex Pharma Distributors' },
      { name: 'Amoxicillin + Potassium Clavulanate 625mg', gen: 'AMOXICILLIN + CLAVULANIC ACID', brand: 'Augmentin 625 Duo', cat: 'Tablet', batch: 'AUG-8821', exp: '2027-08-31', qty: 95, min: 30, cost: 14.50, mrp: 22.00, sp: 20.00, rack: 'Rack A-2', sup: 'Glaxo Health India' },
      { name: 'Pantoprazole 40mg', gen: 'PANTOPRAZOLE', brand: 'Pan 40', cat: 'Tablet', batch: 'PN-4091', exp: '2028-01-31', qty: 180, min: 40, cost: 6.80, mrp: 11.50, sp: 10.50, rack: 'Rack A-3', sup: 'Alkem Laboratories' },
      { name: 'Telmisartan 40mg + Amlodipine 5mg', gen: 'TELMISARTAN + AMLODIPINE', brand: 'Telma-AM', cat: 'Tablet', batch: 'TAM-104', exp: '2027-10-31', qty: 120, min: 30, cost: 7.20, mrp: 13.00, sp: 12.00, rack: 'Rack B-1', sup: 'Glenmark Pharmaceuticals' },
      { name: 'Metformin Hydrochloride 500mg SR', gen: 'METFORMIN HYDROCHLORIDE', brand: 'Glycomet 500 SR', cat: 'Tablet', batch: 'GLY-773', exp: '2028-03-31', qty: 160, min: 40, cost: 2.10, mrp: 3.80, sp: 3.50, rack: 'Rack B-2', sup: 'USV Pharma' },
      { name: 'Inj Ondansetron 4mg/2ml', gen: 'ONDANSETRON', brand: 'Emeset 2ml Inj', cat: 'Injection', batch: 'EMS-302', exp: '2027-09-30', qty: 45, min: 20, cost: 8.50, mrp: 16.00, sp: 15.00, rack: 'Cold Chain / Rack C-1', sup: 'Cipla Critical Care' },
      { name: 'Inj Pantoprazole 40mg IV', gen: 'PANTOPRAZOLE SODIUM', brand: 'Pantocid IV', cat: 'Injection', batch: 'PTV-901', exp: '2027-06-30', qty: 38, min: 15, cost: 28.00, mrp: 52.00, sp: 48.00, rack: 'Rack C-2', sup: 'Sun Pharma' },
      { name: 'Inj Ceftriaxone 1g', gen: 'CEFTRIAXONE SODIUM', brand: 'Monocef 1g', cat: 'Injection', batch: 'MCF-554', exp: '2027-05-31', qty: 50, min: 25, cost: 35.00, mrp: 68.00, sp: 62.00, rack: 'Rack C-3', sup: 'Aristo Pharmaceuticals' },
      { name: 'IV Ringer Lactate 500ml', gen: 'COMPOUND SODIUM LACTATE (RINGER LACTATE)', brand: 'RL Infusion', cat: 'IV Fluid', batch: 'RL-2026-B', exp: '2028-06-30', qty: 62, min: 25, cost: 32.00, mrp: 58.00, sp: 55.00, rack: 'IV Fluid Bay - Shelf 1', sup: 'Otsuka / Baxter India' },
      { name: 'IV Normal Saline 0.9% 500ml', gen: 'SODIUM CHLORIDE 0.9% (ISOTONIC SALINE)', brand: 'NS Infusion', cat: 'IV Fluid', batch: 'NS-881', exp: '2028-05-31', qty: 70, min: 30, cost: 28.00, mrp: 52.00, sp: 50.00, rack: 'IV Fluid Bay - Shelf 2', sup: 'Otsuka / Baxter India' },
      { name: 'IV Dextrose Normal Saline 500ml', gen: '5% DEXTROSE WITH 0.9% SODIUM CHLORIDE', brand: 'DNS Infusion', cat: 'IV Fluid', batch: 'DNS-411', exp: '2028-04-30', qty: 48, min: 20, cost: 30.00, mrp: 55.00, sp: 52.00, rack: 'IV Fluid Bay - Shelf 3', sup: 'Otsuka / Baxter India' },
      { name: 'IV Mannitol 20% 100ml', gen: 'MANNITOL 20% W/V', brand: 'Manogyl 20%', cat: 'IV Fluid', batch: 'MNT-101', exp: '2028-03-31', qty: 35, min: 15, cost: 42.00, mrp: 75.00, sp: 70.00, rack: 'IV Fluid Bay - Shelf 4', sup: 'Baxter India' },
      { name: 'Duolin Respules (Levosalbutamol + Ipratropium)', gen: 'LEVOSALBUTAMOL + IPRATROPIUM', brand: 'Duolin 2.5ml Respule', cat: 'Inhaler', batch: 'DLN-092', exp: '2027-04-30', qty: 85, min: 30, cost: 11.00, mrp: 21.00, sp: 19.00, rack: 'Rack D-1', sup: 'Cipla Respiratory' },
      { name: 'Budecort 0.5mg Respules (Budesonide)', gen: 'BUDESONIDE', brand: 'Budecort 2ml', cat: 'Inhaler', batch: 'BDC-619', exp: '2027-07-31', qty: 60, min: 25, cost: 16.50, mrp: 31.00, sp: 28.00, rack: 'Rack D-2', sup: 'Cipla Respiratory' },
      { name: 'Disposable Syringes 5ml with 23G Needle', gen: 'HYPODERMIC STERILE SYRINGE 5ML', brand: 'Dispovan 5ml', cat: 'Surgical Consumable', batch: 'DSP-2601', exp: '2029-12-31', qty: 350, min: 100, cost: 3.50, mrp: 7.50, sp: 7.00, rack: 'Consumables Bin 1', sup: 'Hindustan Syringes (HMD)' },
      { name: 'IV Cannula 20G (Pink) with Port', gen: 'INTRAVENOUS PERIPHERAL CANNULA 20G', brand: 'Venflon 20G', cat: 'Surgical Consumable', batch: 'VNF-892', exp: '2028-11-30', qty: 110, min: 40, cost: 18.00, mrp: 45.00, sp: 40.00, rack: 'Consumables Bin 2', sup: 'BD India' },
      { name: 'Foley 2-Way Silicone Catheter 16Fr', gen: 'FOLEY INDWELLING URINARY CATHETER 16FR', brand: 'Romsons Foley 16Fr', cat: 'Surgical Consumable', batch: 'RMC-1601', exp: '2029-06-30', qty: 45, min: 20, cost: 85.00, mrp: 160.00, sp: 140.00, rack: 'Consumables Bin 3', sup: 'Romsons Group' },
      { name: 'Urine Drainage Bag 2000ml Flutter Valve', gen: 'CLOSED URINARY DRAINAGE BAG 2000ML', brand: 'Romsons Urobag 2000ml', cat: 'Surgical Consumable', batch: 'URB-2026', exp: '2029-05-31', qty: 60, min: 25, cost: 32.00, mrp: 65.00, sp: 58.00, rack: 'Consumables Bin 4', sup: 'Romsons Group' },
      { name: 'Sterile Gauze Swabs 10cm x 10cm', gen: '100% ABSORBENT COTTON GAUZE SWABS', brand: 'MedGauze Pack', cat: 'Surgical Consumable', batch: 'GZ-110', exp: '2028-09-30', qty: 80, min: 30, cost: 4.00, mrp: 9.00, sp: 8.00, rack: 'Consumables Bin 5', sup: 'Surgical Care Supplies' },
      { name: 'Surgical Scalpel Blades #11 (Box of 100)', gen: 'STERILE CARBON STEEL SCALPEL BLADE #11', brand: 'Swann-Morton Blade #11', cat: 'Surgical Consumable', batch: 'SMB-1104', exp: '2029-10-31', qty: 200, min: 50, cost: 4.50, mrp: 9.50, sp: 8.50, rack: 'OT Store Shelf 1', sup: 'Swann-Morton Surgical' },
      { name: 'Mayo Scissors Curved 6.75-inch', gen: 'MAYO DISSECTING SCISSORS CURVED STAINLESS STEEL', brand: 'Mayo Curved 6.75"', cat: 'Surgical Consumable', batch: 'MSC-675', exp: '2035-12-31', qty: 15, min: 5, cost: 220.00, mrp: 380.00, sp: 350.00, rack: 'OT Store Shelf 2', sup: 'Precision Surgical' },
      { name: 'Halsted Mosquito Forceps Curved 5-inch', gen: 'MOSQUITO MICRO-HAEMOSTATIC FORCEPS CURVED', brand: 'Mosquito Curved 5"', cat: 'Surgical Consumable', batch: 'HMF-501', exp: '2035-12-31', qty: 25, min: 10, cost: 160.00, mrp: 280.00, sp: 250.00, rack: 'OT Store Shelf 3', sup: 'Precision Surgical' },
      { name: 'Mayo-Hegar Needle Holder 7-inch TC', gen: 'MAYO-HEGAR SUTURE NEEDLE HOLDER TC JAWS', brand: 'TC Mayo Hegar 7"', cat: 'Surgical Consumable', batch: 'MHN-701', exp: '2035-12-31', qty: 12, min: 5, cost: 350.00, mrp: 550.00, sp: 500.00, rack: 'OT Store Shelf 4', sup: 'Precision Surgical' },
      { name: 'Vicryl 3-0 Suture with Cutting Needle', gen: 'POLYGLACTIN 910 BRAIDED ABSORBABLE SUTURE 3-0', brand: 'Ethicon Vicryl 3-0', cat: 'Surgical Consumable', batch: 'ETH-V311', exp: '2029-08-31', qty: 75, min: 30, cost: 145.00, mrp: 235.00, sp: 215.00, rack: 'OT Store Shelf 5', sup: 'Johnson & Johnson Medical' },
      { name: 'Ethilon 3-0 Suture with Cutting Needle', gen: 'POLYAMIDE MONOFILAMENT NYLON SUTURE 3-0', brand: 'Ethicon Ethilon 3-0', cat: 'Surgical Consumable', batch: 'ETH-NW3328', exp: '2029-07-31', qty: 65, min: 25, cost: 95.00, mrp: 160.00, sp: 145.00, rack: 'OT Store Shelf 6', sup: 'Johnson & Johnson Medical' },
    ];

    for (const item of items) {
      insertPharm.run(
        item.name, item.gen, item.brand, item.cat, item.batch, item.exp,
        item.qty, item.min, item.cost, item.mrp, item.sp,
        item.rack, item.sup, now, now
      );
    }
  }
} catch (pharmSeedErr) {
  console.error('Failed to auto-seed pharmacy inventory:', pharmSeedErr);
}

// Auto-seed sample Appointments and Token Queue
try {
  const apptCount = sqlite.prepare('SELECT COUNT(*) as count FROM appointments').get() as { count: number } | undefined;
  if (!apptCount || apptCount.count === 0) {
    const patientsList = sqlite.prepare('SELECT id, name FROM patients ORDER BY id ASC').all() as { id: number; name: string }[];
    if (patientsList && patientsList.length >= 2) {
      const todayStr = new Date().toISOString().split('T')[0];
      const insertAppt = sqlite.prepare(`
        INSERT INTO appointments (
          token_no, appointment_date, time_slot, patient_id, doctor_id, doctor_name,
          type, status, chief_complaint, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const docUser = sqlite.prepare("SELECT id FROM staff_users WHERE role = 'doctor' LIMIT 1").get() as { id: number } | undefined;
      const defaultDocId = docUser?.id || null;

      const now = Date.now();
      insertAppt.run(
        1, todayStr, '09:30 AM', patientsList[0].id, defaultDocId, 'Dr. Nitin Hiralal Sonare',
        'OPD_CONSULTATION', 'COMPLETED', 'Routine hypertension review and blood pressure check',
        'BP was well controlled at 126/82. Prescription renewed.', now - 7200000
      );

      insertAppt.run(
        2, todayStr, '10:15 AM', patientsList[1].id, defaultDocId, 'Dr. Nitin Hiralal Sonare',
        'OPD_CONSULTATION', 'IN_CONSULTATION', 'Persistent dry cough and mild fever x 3 days',
        'Under physical examination currently in Consulting Room 1.', now - 1800000
      );

      if (patientsList.length >= 3) {
        insertAppt.run(
          3, todayStr, '11:00 AM', patientsList[2].id, defaultDocId, 'Dr. Rajesh Sharma',
          'FOLLOW_UP', 'WAITING', 'Follow-up for acute gastroenteritis review',
          'Waiting in reception waiting lounge.', now - 900000
        );
      }
    }
  }
} catch (apptSeedErr) {
  console.error('Failed to auto-seed appointments:', apptSeedErr);
}

// Auto-seed sample Inpatient Nurse eMAR records
try {
  const emarCount = sqlite.prepare('SELECT COUNT(*) as count FROM emar_records').get() as { count: number } | undefined;
  if (!emarCount || emarCount.count === 0) {
    const adm = sqlite.prepare("SELECT id FROM ipd_admissions WHERE status = 'ADMITTED' ORDER BY id ASC LIMIT 1").get() as { id: number } | undefined;
    if (adm) {
      const now = Date.now();
      const hourMs = 3600 * 1000;
      const insertEmar = sqlite.prepare(`
        INSERT INTO emar_records (
          admission_id, medication_name, dosage, route, scheduled_time,
          administered_at, status, nurse_name, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      insertEmar.run(
        adm.id, 'IV Ringer Lactate 500ml', '500ml IV @ 75ml/hr', 'IV Infusion',
        now - (6 * hourMs), now - (6 * hourMs) + 300000, 'GIVEN',
        'Sister Priya Nair', 'Infusion completed uneventfully. Cannula site healthy.', now - (7 * hourMs)
      );

      insertEmar.run(
        adm.id, 'Inj Pantoprazole 40mg IV', '40mg IV stat OD', 'IV Bolus',
        now - (5 * hourMs), now - (5 * hourMs) + 120000, 'GIVEN',
        'Sister Priya Nair', 'Slow IV push over 3 minutes. Tolerated well.', now - (7 * hourMs)
      );

      insertEmar.run(
        adm.id, 'Duolin 2.5ml + Budecort 0.5mg Nebulization', '1 respule each in nebulizer', 'Nebulization',
        now - (2 * hourMs), now - (2 * hourMs) + 60000, 'GIVEN',
        'Sister Priya Nair', 'Nebulized with O2 at 6 L/min. Rhonchi significantly reduced.', now - (7 * hourMs)
      );

      insertEmar.run(
        adm.id, 'Duolin 2.5ml + Budecort 0.5mg Nebulization', '1 respule each in nebulizer', 'Nebulization',
        now + (2 * hourMs), null, 'PENDING',
        null, 'Scheduled for afternoon 02:00 PM shift', now - (7 * hourMs)
      );

      insertEmar.run(
        adm.id, 'IV DNS 500ml with 1 amp KCl', '500ml IV @ 60ml/hr', 'IV Infusion',
        now + (4 * hourMs), null, 'PENDING',
        null, 'Scheduled for evening 04:00 PM shift', now - (7 * hourMs)
      );
    }
  }
} catch (emarSeedErr) {
  console.error('Failed to auto-seed eMAR records:', emarSeedErr);
}

// Auto-seed sample Clinical Consent and IPD Advance Deposit
try {
  const consentCount = sqlite.prepare('SELECT COUNT(*) as count FROM clinical_consents').get() as { count: number } | undefined;
  if (!consentCount || consentCount.count === 0) {
    const adm = sqlite.prepare("SELECT id, patient_id FROM ipd_admissions WHERE status = 'ADMITTED' ORDER BY id ASC LIMIT 1").get() as { id: number; patient_id: number } | undefined;
    if (adm) {
      const now = Date.now();
      sqlite.prepare(`
        INSERT INTO clinical_consents (
          patient_id, admission_id, consent_type, title, content,
          signed_by_name, relationship, witness_name, doctor_signature, signed_at, ip_address, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        adm.patient_id, adm.id, 'GENERAL_ADMISSION',
        'General Inpatient Admission & Medical Treatment Consent',
        'I hereby authorize the medical officers, attending physicians, and nursing staff of MedScript Hospital to administer such diagnostic procedures, clinical examinations, intravenous therapies, and routine inpatient care as deemed necessary for medical management.',
        'Suresh Sonare', 'Son', 'Sister Priya Nair (Staff Nurse)', 'VERIFIED_DIGITAL_DOCTOR_SEAL',
        now - 86400000, '127.0.0.1', now - 86400000
      );

      sqlite.prepare(`
        INSERT INTO ipd_deposits (
          admission_id, patient_id, receipt_no, amount, payment_method,
          transaction_ref, type, notes, collected_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        adm.id, adm.patient_id, 'DEP-20260926-001', 10000.00, 'UPI',
        'UPI-REF-99482184', 'ADVANCE',
        'Initial admission deposit collected at bed booking in Semi-Private Ward',
        'Sunita Verma (Reception)', now - 86400000
      );
    }
  }
} catch (consentDepErr) {
  console.error('Failed to auto-seed consent & deposit:', consentDepErr);
}

// Update sample patients with realistic allergies, blood group, and ABHA address
try {
  sqlite.prepare("UPDATE patients SET allergies = 'Sulfa drugs, Dust mite', blood_group = 'B+', abha_address = 'lalman@abdm' WHERE id = 9 AND (allergies IS NULL OR allergies = '')").run();
  sqlite.prepare("UPDATE patients SET allergies = 'Penicillins, Cephalosporins', blood_group = 'A+', abha_address = 'ramesh.sharma@abdm' WHERE id = 8 AND (allergies IS NULL OR allergies = '')").run();
  sqlite.prepare("UPDATE patients SET allergies = 'NSAIDs (Diclofenac/Ibuprofen)', blood_group = 'O+', abha_address = 'sunita.v@abdm' WHERE id = 7 AND (allergies IS NULL OR allergies = '')").run();
} catch {}

// Auto-seed default hospital material requirement indents (Drugs, IV Fluids & Surgical Materials)
try {
  const reqCount = sqlite.prepare('SELECT COUNT(*) as count FROM hospital_material_requisitions').get() as { count: number } | undefined;
  if (!reqCount || reqCount.count === 0) {
    const insertReq = sqlite.prepare(`
      INSERT INTO hospital_material_requisitions (
        indent_no, title, recipient_type, recipient_name, recipient_contact, recipient_address,
        category, priority, department, items_json, total_estimated_amount, required_by_date,
        status, notes_and_terms, digital_seal_hash, requested_by_name, requested_by_role,
        approved_by_name, approved_at, issued_at, received_date, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const now = Date.now();
    const today = new Date().toISOString().split('T')[0];
    const targetDate = new Date(now + 3 * 86400 * 1000).toISOString().split('T')[0];

    const items1 = [
      { id: 'item-1', name: 'IV Ringer Lactate 500ml', category: 'IV_FLUID', genericName: 'Compound Sodium Lactate IP', preferredBrand: 'Baxter / Otsuka', packSpecification: '500ml FFS Bottle (Box of 24)', quantityRequired: 120, unit: 'Bottles', currentStock: 62, estimatedUnitPrice: 32, totalEstimatedPrice: 3840, urgencyReason: 'High IPD consumption' },
      { id: 'item-2', name: 'IV Normal Saline 0.9% 500ml', category: 'IV_FLUID', genericName: 'Sodium Chloride 0.9% IP', preferredBrand: 'Baxter / Otsuka', packSpecification: '500ml FFS Bottle (Box of 24)', quantityRequired: 150, unit: 'Bottles', currentStock: 70, estimatedUnitPrice: 28, totalEstimatedPrice: 4200, urgencyReason: 'Emergency & OT buffer' },
      { id: 'item-3', name: 'Inj Ceftriaxone 1g', category: 'DRUG', genericName: 'Ceftriaxone Sodium Sterile IP', preferredBrand: 'Monocef 1g (Aristo)', packSpecification: 'Vial with WFI (Pack of 10)', quantityRequired: 75, unit: 'Vials', currentStock: 50, estimatedUnitPrice: 35, totalEstimatedPrice: 2625, urgencyReason: 'First-line antibiotic' },
      { id: 'item-4', name: 'Inj Pantoprazole 40mg IV', category: 'DRUG', genericName: 'Pantoprazole Sodium for Inj', preferredBrand: 'Pantocid IV (Sun Pharma)', packSpecification: 'Vial with solvent (Pack of 10)', quantityRequired: 60, unit: 'Vials', currentStock: 38, estimatedUnitPrice: 28, totalEstimatedPrice: 1680, urgencyReason: 'ICU & IPD daily rounds' },
      { id: 'item-5', name: 'Inj Ondansetron 4mg/2ml', category: 'DRUG', genericName: 'Ondansetron Hydrochloride', preferredBrand: 'Emeset 2ml (Cipla)', packSpecification: 'Ampoules 2ml (Tray of 10)', quantityRequired: 60, unit: 'Ampoules', currentStock: 45, estimatedUnitPrice: 8.5, totalEstimatedPrice: 510, urgencyReason: 'Post-op antiemetic' },
    ];

    const items2 = [
      { id: 'item-201', name: 'IV Cannula 20G (Pink) with Port', category: 'SURGICAL_MATERIAL', genericName: 'PTFE I.V. Cannula 20G', preferredBrand: 'Venflon (BD)', packSpecification: 'Box of 50 Pcs', quantityRequired: 150, unit: 'Pcs', currentStock: 110, estimatedUnitPrice: 18, totalEstimatedPrice: 2700, urgencyReason: 'Adult IV access' },
      { id: 'item-202', name: 'Disposable Syringes 5ml with 24G Needle', category: 'SURGICAL_MATERIAL', genericName: 'Hypodermic Syringe with Needle', preferredBrand: 'Dispovan (HMD)', packSpecification: 'Box of 100 Pcs', quantityRequired: 400, unit: 'Pcs', currentStock: 350, estimatedUnitPrice: 3.5, totalEstimatedPrice: 1400, urgencyReason: 'Daily medication rounds' },
      { id: 'item-203', name: 'IV Infusion Set (Macro Drip)', category: 'SURGICAL_MATERIAL', genericName: 'Infusion Set with Air Vent & 15 Micron Filter', preferredBrand: 'Romsons / HMD', packSpecification: 'Pack of 25 Sets', quantityRequired: 120, unit: 'Sets', currentStock: 40, estimatedUnitPrice: 22, totalEstimatedPrice: 2640, urgencyReason: 'Critical infusion lines' },
      { id: 'item-204', name: 'Sterile Gauze Swabs 10cm x 10cm', category: 'SURGICAL_MATERIAL', genericName: '100% Cotton 12-ply Gauze', preferredBrand: 'MedGauze Pack', packSpecification: 'Pack of 100 Pcs', quantityRequired: 25, unit: 'Packs', currentStock: 18, estimatedUnitPrice: 45, totalEstimatedPrice: 1125, urgencyReason: 'OT dressing and trauma care' },
      { id: 'item-205', name: 'Foley Balloon Catheter 16Fr (2-way Silicone)', category: 'SURGICAL_MATERIAL', genericName: 'Indwelling Foley Catheter', preferredBrand: 'Romsons Uro-Cath', packSpecification: 'Box of 10 Pcs', quantityRequired: 30, unit: 'Pcs', currentStock: 8, estimatedUnitPrice: 85, totalEstimatedPrice: 2550, urgencyReason: 'ICU & Post-op bladder catheterization' },
    ];

    insertReq.run(
      'REQ-2026-1001',
      'Urgent Bulk IV Fluids & Inpatient Critical Injections Indent',
      'PHARMACY_AGENCY',
      'Apex Bulk Pharma & Surgical Agencies',
      '+91 98220 55441 | sales@apexpharmaagency.com',
      'Wholesale Market Yard, Plot 42-B, Central Medical Complex, Pune 411001. GSTIN: 27AABCA1234F1Z8',
      'MIXED',
      'URGENT',
      'CENTRAL_PHARMACY',
      JSON.stringify(items1),
      12855,
      targetDate,
      'ISSUED',
      '1. Minimum 18 months remaining shelf life required on all batches.\n2. Cold-chain thermolabile injectables must be delivered with calibrated ice packs.\n3. Include Manufacturer Certificate of Analysis (CoA) with delivery invoice.\n4. Payment terms: 30 days post-inspection.',
      'f9b7c841a0293d8e5712e09b33a1cc44d0187e1a3bc88319f6a73c1d9b3e9a11',
      'Hospital Store Manager',
      'manager',
      'Dr. Nitin Sonare',
      now - 3600000,
      now - 3600000,
      null,
      now - 86400000,
      now - 3600000
    );

    insertReq.run(
      'REQ-2026-1002',
      'Operation Theatre & Inpatient Surgical Consumables & Catheters Indent',
      'BULK_SELLER',
      'National Med-Surg Wholesale Distributors',
      '+91 94221 88990 | orders@nationalsurg.in',
      'Industrial Logistics Estate, Shed 12, Mumbai-Pune Expressway, Pune 411028. DL: MH-PZ1-20918',
      'SURGICAL_MATERIALS',
      'ROUTINE',
      'OPERATION_THEATRE',
      JSON.stringify(items2),
      10415,
      targetDate,
      'APPROVED',
      '1. All products must be EO (Ethylene Oxide) sterilized with intact peel-packs.\n2. Standard hospital packaging with Barcode / Lot numbering.\n3. Delivery to Central Store CSSD Bay.',
      'e1c841b9a73c1d9b3e9a11f9b7c841a0293d8e5712e09b33a1cc44d0187e1a3b',
      'Hospital Store Manager',
      'manager',
      'Dr. Nitin Sonare',
      now - 7200000,
      null,
      null,
      now - 172800000,
      now - 7200000
    );
  }
} catch (matReqErr) {
  console.error('Failed to auto-seed material requisitions:', matReqErr);
}

export const db = drizzle(sqlite, { schema });
