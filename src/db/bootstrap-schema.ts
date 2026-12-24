import type Database from 'better-sqlite3';

/** Creates all core SQLite tables and indexes if they do not exist. */
export function ensureCoreTables(sqlite: Database.Database): void {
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
      security_enabled INTEGER DEFAULT 1,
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

    -- M6: Standards terminology scaffolding (no codes are preloaded;
    -- clinical code mappings require clinician sign-off before use).
    CREATE TABLE IF NOT EXISTS concept_dictionaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      version TEXT NOT NULL DEFAULT '',
      system TEXT NOT NULL,
      source TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS concepts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dictionary_id INTEGER REFERENCES concept_dictionaries(id),
      system TEXT NOT NULL,
      code TEXT NOT NULL,
      display TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      UNIQUE(system, code)
    );
    CREATE INDEX IF NOT EXISTS idx_concepts_display ON concepts(display);
    CREATE INDEX IF NOT EXISTS idx_concepts_dictionary ON concepts(dictionary_id);

    CREATE TABLE IF NOT EXISTS concept_mappings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      local_type TEXT NOT NULL,
      local_key TEXT NOT NULL,
      system TEXT NOT NULL,
      code TEXT NOT NULL,
      display TEXT,
      approved_by TEXT,
      created_at INTEGER NOT NULL,
      UNIQUE(local_type, local_key, system)
    );
    CREATE INDEX IF NOT EXISTS idx_concept_mappings_local ON concept_mappings(local_type, local_key);

    -- M7: Longitudinal encounter / observation spine (additive; legacy tables unchanged)
    CREATE TABLE IF NOT EXISTS encounters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uuid TEXT NOT NULL UNIQUE,
      patient_id INTEGER NOT NULL REFERENCES patients(id),
      encounter_type TEXT NOT NULL,
      encounter_date INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
      chief_complaint TEXT,
      reference_type TEXT,
      reference_id INTEGER,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_encounters_patient_date ON encounters(patient_id, encounter_date);
    CREATE INDEX IF NOT EXISTS idx_encounters_reference ON encounters(reference_type, reference_id);

    CREATE TABLE IF NOT EXISTS observations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      encounter_id INTEGER NOT NULL REFERENCES encounters(id),
      patient_id INTEGER NOT NULL REFERENCES patients(id),
      category TEXT NOT NULL,
      code_system TEXT,
      code TEXT,
      code_display TEXT,
      value_text TEXT,
      value_number REAL,
      unit TEXT,
      recorded_at INTEGER NOT NULL,
      source TEXT NOT NULL,
      source_id INTEGER,
      digital_seal TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_observations_encounter ON observations(encounter_id);
    CREATE INDEX IF NOT EXISTS idx_observations_patient ON observations(patient_id, recorded_at);
  `);

}
