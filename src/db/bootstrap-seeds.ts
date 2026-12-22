import type Database from 'better-sqlite3';

/** Seeds default clinic infrastructure and sample clinical records on empty tables. */
export function seedInitialClinicData(
  sqlite: Database.Database,
  allowSimulatedCctv: boolean
): void {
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
    if ((!cameraCount || cameraCount.count === 0) && allowSimulatedCctv) {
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
      insertBed.run(icuId, 'Critical Care ICU', 'ICU-01', 'ICU', 'OCCUPIED', 1, 1, 1, 4500.00, null, 'Ramesh Sharma', 'REG-2026-008', now - 86400000, 'Plaguedoctor-sudo', 'Post-MI monitoring. Ventilator supported.', now);
      insertBed.run(icuId, 'Critical Care ICU', 'ICU-02', 'ICU', 'OCCUPIED', 1, 1, 1, 4500.00, null, 'Sunita Verma', 'REG-2026-007', now - 43200000, 'Plaguedoctor-sudo', 'DKA management with insulin infusion.', now);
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
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-01', 'GENERAL', 'OCCUPIED', 1, 0, 0, 1200.00, null, 'Lalita Devi', 'REG-2026-015', now - 172800000, 'Plaguedoctor-sudo', 'Day 2 Post-laparoscopy cholecystectomy.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-02', 'GENERAL', 'OCCUPIED', 1, 0, 0, 1200.00, null, 'Anita Joshi', 'REG-2026-022', now - 86400000, 'Plaguedoctor-sudo', 'Pyelonephritis receiving IV antibiotics.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-03', 'GENERAL', 'VACANT', 1, 0, 0, 1200.00, null, null, null, null, null, 'Bed freshly made.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-04', 'GENERAL', 'VACANT', 1, 0, 0, 1200.00, null, null, null, null, null, 'Bed freshly made.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-05', 'GENERAL', 'MAINTENANCE', 0, 0, 0, 1200.00, null, null, null, null, null, 'Oxygen flowmeter replacement.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-06', 'GENERAL', 'VACANT', 1, 0, 0, 1200.00, null, null, null, null, null, 'Bed available.', now);

      // 4. Private Deluxe Wing
      const pvtRes = insertWard.run('Private Deluxe Suites', 'Floor 3', 'PRIVATE', 3, 1, 'Sister Priya Nair', now);
      const pvtId = Number(pvtRes.lastInsertRowid);
      insertBed.run(pvtId, 'Private Deluxe Suites', 'PVT-301', 'PRIVATE', 'OCCUPIED', 1, 0, 1, 3500.00, null, 'Rajeshwari Iyer', 'REG-2026-030', now - 86400000, 'Plaguedoctor-sudo', 'Private deluxe recovery suite.', now);
      insertBed.run(pvtId, 'Private Deluxe Suites', 'PVT-302', 'PRIVATE', 'VACANT', 1, 0, 1, 3500.00, null, null, null, null, null, 'Cleaned and sanitized.', now);
      insertBed.run(pvtId, 'Private Deluxe Suites', 'PVT-303', 'PRIVATE', 'VACANT', 1, 0, 1, 3500.00, null, null, null, null, null, 'Cleaned and sanitized.', now);
    }
  } catch (wardSeedErr) {
    console.error('Failed to seed default hospital wards and beds:', wardSeedErr);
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
            'Plaguedoctor-sudo',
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
            'Plaguedoctor-sudo', 'DOCTOR',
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
            'Plaguedoctor-sudo', 'Ramesh Kumar',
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
            'Plaguedoctor-sudo',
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
            'Plaguedoctor-sudo', 'DOCTOR',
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
            'Plaguedoctor-sudo', 'DOCTOR',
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
            'Plaguedoctor-sudo', 'Ramesh Kumar',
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
          1, todayStr, '09:30 AM', patientsList[0].id, defaultDocId, 'Plaguedoctor-sudo',
          'OPD_CONSULTATION', 'COMPLETED', 'Routine hypertension review and blood pressure check',
          'BP was well controlled at 126/82. Prescription renewed.', now - 7200000
        );

        insertAppt.run(
          2, todayStr, '10:15 AM', patientsList[1].id, defaultDocId, 'Plaguedoctor-sudo',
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
          'Suresh Kulkarni', 'Son', 'Sister Priya Nair (Staff Nurse)', 'VERIFIED_DIGITAL_DOCTOR_SEAL',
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
        'Plaguedoctor-sudo',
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
        'Plaguedoctor-sudo',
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
}
