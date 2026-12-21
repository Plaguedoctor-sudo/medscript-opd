/**
 * MedScript OPD - Explicit Opt-In Demo & Sample Clinical Data Seeder
 *
 * NEVER invoked automatically in clean production boots.
 * Executed only via `npm run db:seed` or when `MEDSCRIPT_DEMO_SEED=true`.
 */
import type Database from 'better-sqlite3';

export function seedDemoClinicalData(sqlite: Database.Database): void {
  // 1. Sample hospital assets (surgical instruments, cleaning agents, toiletries, bedsheets)
  try {
    const assetCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM hospital_assets')
      .get() as { count: number } | undefined;
    if (!assetCount || assetCount.count === 0) {
      const insertAsset = sqlite.prepare(`
        INSERT INTO hospital_assets (name, category, specification, quantity_in_stock, unit, min_threshold, location, purchase_cost, supplier_name, maintenance_status, last_service_date, next_service_due, service_vendor, service_vendor_phone, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const now = Date.now();
      insertAsset.run('Major Laparotomy Instrument Set', 'SURGICAL_INSTRUMENT', 'Grade 316 Stainless Steel (28 pcs: Scalpel handles, Artery forceps, Metzenbaum scissors, Retractors)', 6, 'sets', 2, 'OT Sterile Room - Rack S-1', 45000, 'Apollo Surgico Instruments Ltd', 'OPERATIONAL', '2026-09-15', '2026-11-15', 'Apex MedTech Servicing', '+91 98220 11223', now, now);
      insertAsset.run('Autoclaved Minor Surgery Kit', 'SURGICAL_INSTRUMENT', 'Standard stainless steel suture set (Needle holder, Toothed dissecting forceps, Stitch scissors)', 14, 'kits', 5, 'Emergency & OPD Dressing Room', 3500, 'National Surgical Supplies', 'OPERATIONAL', '2026-09-20', '2026-12-20', 'Apex MedTech Servicing', '+91 98220 11223', now, now);
      insertAsset.run('Heavy Duty Autoclave Sterilizer 50L', 'SURGICAL_INSTRUMENT', 'Vertical High-Pressure Steam Autoclave with digital timer and dual safety valve', 2, 'units', 1, 'Central Sterile Services Dept (CSSD)', 125000, 'Zenith Biomedical Technologies', 'OPERATIONAL', '2026-08-10', '2026-10-15', 'Zenith Biomedical AMC', '+91 98220 44556', now, now);
      insertAsset.run('Electrical Surgical Suction Machine', 'SURGICAL_INSTRUMENT', 'Twin jar 2x2.5L high vacuum surgical aspirator', 4, 'units', 2, 'Operation Theatre 1 & 2', 28000, 'Meditronix Devices', 'CALIBRATION_DUE', '2026-07-01', '2026-10-01', 'Meditronix Care Line', '+91 98220 77889', now, now);

      insertAsset.run('Sodium Hypochlorite 5% Disinfectant', 'CLEANING_AGENT', 'Hospital-grade viral and bacterial surface disinfectant (5L Carboy)', 18, 'cans (5L)', 5, 'Housekeeping Chemical Store', 450, 'CleanSafe Chemicals Ltd', 'NOT_APPLICABLE', null, null, null, null, now, now);
      insertAsset.run('Hospital Surface Floor Cleaner & Sanitizer', 'CLEANING_AGENT', 'Floral fragrance bactericidal surface cleanser concentrate (5L)', 24, 'cans (5L)', 8, 'Housekeeping Chemical Store', 380, 'CleanSafe Chemicals Ltd', 'NOT_APPLICABLE', null, null, null, null, now, now);
      insertAsset.run('Autoclave Sterilization Indicator Tape', 'CLEANING_AGENT', 'Lead-free steam sterilization indicator strips (Roll of 50m)', 12, 'rolls', 3, 'CSSD Store', 280, 'Steris Health', 'NOT_APPLICABLE', null, null, null, null, now, now);

      insertAsset.run('Chlorhexidine 4% Antiseptic Hand Wash 500ml', 'TOILETRIES', 'Surgical hand scrub with pump dispenser', 35, 'bottles', 10, 'Central Store - Bay T-2', 190, 'Medshield Pharma', 'NOT_APPLICABLE', null, null, null, null, now, now);
      insertAsset.run('Alcohol Hand Sanitizer Dispenser Gel (5L)', 'TOILETRIES', '75% Isopropanol hospital-grade sanitizing liquid bulk refiller', 15, 'cans (5L)', 4, 'Central Store - Bay T-2', 750, 'Medshield Pharma', 'NOT_APPLICABLE', null, null, null, null, now, now);
      insertAsset.run('Hospital Multi-fold Paper Hand Towels (Box of 200)', 'TOILETRIES', 'Virgin pulp absorbent hand drying tissues', 40, 'boxes', 10, 'General Stationery Store', 120, 'KleenCare Hygiene', 'NOT_APPLICABLE', null, null, null, null, now, now);

      insertAsset.run('Hospital Patient Bed Sheet (White Cotton)', 'LINEN_BEDSHEET', '100% Cotton, 200 TC, Bleached White, 60x90 inches, autoclave-safe', 85, 'pieces', 25, 'Central Linen Store - Wardrobe A', 320, 'Raymond Healthcare Fabrics', 'NOT_APPLICABLE', null, null, null, null, now, now);
      insertAsset.run('Hospital Pillow Covers (Sterile Cotton)', 'LINEN_BEDSHEET', 'Bleached cotton pillow slip 18x27 inches with hospital emblem', 110, 'pieces', 30, 'Central Linen Store - Wardrobe B', 85, 'Raymond Healthcare Fabrics', 'NOT_APPLICABLE', null, null, null, null, now, now);
      insertAsset.run('Warm Thermal Hospital Blanket', 'LINEN_BEDSHEET', 'Anti-static, washable hospital cellular blanket (Navy Blue)', 32, 'pieces', 10, 'Central Linen Store - Wardrobe C', 650, 'Raymond Healthcare Fabrics', 'NOT_APPLICABLE', null, null, null, null, now, now);
      insertAsset.run('Waterproof Surgeon & Patient OT Gown Set', 'LINEN_BEDSHEET', 'Reinforced sterile fluid-resistant reusable surgical gown with ties', 28, 'sets', 8, 'OT Linen Room', 520, 'Raymond Healthcare Fabrics', 'NOT_APPLICABLE', null, null, null, null, now, now);
    }
  } catch (err) {
    console.error('Failed to seed sample hospital assets:', err);
  }

  // 2. Sample ICU and IPD devices
  try {
    const deviceCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM medical_devices')
      .get() as { count: number } | undefined;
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
  } catch (err) {
    console.error('Failed to seed sample medical devices:', err);
  }

  // 3. Simulated hospital CCTV cameras (strictly opt-in)
  try {
    const cameraCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM hospital_cctv_cameras')
      .get() as { count: number } | undefined;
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

      const insertIncident = sqlite.prepare(`
        INSERT INTO hospital_cctv_incidents (camera_id, camera_name, zone, incident_type, severity, description, snapshot_url, acknowledged, acknowledged_by, acknowledged_at, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insertIncident.run(1, 'ICU Multi-Bed Bay 1 (Beds 1-4)', 'ICU', 'PATIENT_FALL_RISK', 'HIGH', 'Automated AI vision detection: Bed 2 patient unassisted transfer attempt detected.', null, 1, 'Sister Priya Nair (Nurse)', now - 3600000, 'Nurse attended bed immediately. Patient safe.', now - 3600000);
      insertIncident.run(5, 'Hospital Pharmacy & Schedule H Vault', 'PHARMACY', 'AFTER_HOURS_MOTION', 'MEDIUM', 'Motion detected in secure drug vault corridor outside normal dispensing shift.', null, 0, null, null, 'Reviewing access log badge entries.', now - 1800000);
      insertIncident.run(6, 'OPD Main Reception & Triage Waiting', 'OPD_RECEPTION', 'QUEUE_OVERFLOW', 'LOW', 'Waiting area seating capacity reached 90%. OPD triage queue alert triggered.', null, 1, 'Sunita Verma (Reception)', now - 7200000, 'Secondary consultation desk activated.', now - 7200000);
    }
  } catch (err) {
    console.error('Failed to seed sample CCTV cameras:', err);
  }

  // 4. Sample hospital wards and beds
  try {
    const bedCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM hospital_beds')
      .get() as { count: number } | undefined;
    if (!bedCount || bedCount.count === 0) {
      sqlite.prepare('DELETE FROM hospital_beds').run();
      sqlite
        .prepare(
          "DELETE FROM hospital_wards WHERE name IN ('Critical Care ICU', 'Emergency & Acute Trauma Bay', 'Female Medical & Surgical Ward', 'Private Deluxe Suites')"
        )
        .run();

      const insertWard = sqlite.prepare(`
        INSERT INTO hospital_wards (name, floor, type, total_beds, occupiedBeds, nurse_in_charge, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const insertBed = sqlite.prepare(`
        INSERT INTO hospital_beds (ward_id, ward_name, bed_number, type, status, has_oxygen, has_ventilator, has_monitor, daily_rate, current_admission_id, patient_name, patient_reg_no, admitted_at, attending_doctor, notes, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const now = Date.now();
      const icuRes = insertWard.run('Critical Care ICU', 'Floor 2', 'ICU', 6, 2, 'Sister Priya Nair', now);
      const icuId = Number(icuRes.lastInsertRowid);
      insertBed.run(icuId, 'Critical Care ICU', 'ICU-01', 'ICU', 'OCCUPIED', 1, 1, 1, 4500.0, null, 'Ramesh Sharma', 'REG-2026-008', now - 86400000, 'Dr. Nitin Sonare', 'Post-MI monitoring. Ventilator supported.', now);
      insertBed.run(icuId, 'Critical Care ICU', 'ICU-02', 'ICU', 'OCCUPIED', 1, 1, 1, 4500.0, null, 'Sunita Verma', 'REG-2026-007', now - 43200000, 'Dr. Nitin Sonare', 'DKA management with insulin infusion.', now);
      insertBed.run(icuId, 'Critical Care ICU', 'ICU-03', 'ICU', 'VACANT', 1, 1, 1, 4500.0, null, null, null, null, null, 'Cleaned and sterilized.', now);
      insertBed.run(icuId, 'Critical Care ICU', 'ICU-04', 'ICU', 'CLEANING', 1, 0, 1, 4000.0, null, null, null, null, null, 'Terminal disinfection underway.', now);
      insertBed.run(icuId, 'Critical Care ICU', 'ICU-05', 'ICU', 'VACANT', 1, 0, 1, 4000.0, null, null, null, null, null, 'Ready for admission.', now);
      insertBed.run(icuId, 'Critical Care ICU', 'ICU-06', 'ICU', 'RESERVED', 1, 1, 1, 4500.0, null, null, null, null, null, 'Reserved for post-op polytrauma.', now);

      const erRes = insertWard.run('Emergency & Acute Trauma Bay', 'Ground Floor', 'EMERGENCY', 4, 1, 'Sister Deepa Thomas', now);
      const erId = Number(erRes.lastInsertRowid);
      insertBed.run(erId, 'Emergency & Acute Trauma Bay', 'ER-01', 'EMERGENCY', 'OCCUPIED', 1, 1, 1, 2500.0, null, 'Walk-in Acute Dyspnea', 'REG-EMG-01', now - 7200000, 'Dr. On Duty', 'Nebulization & O2 @ 6L/min.', now);
      insertBed.run(erId, 'Emergency & Acute Trauma Bay', 'ER-02', 'EMERGENCY', 'VACANT', 1, 0, 1, 2000.0, null, null, null, null, null, 'Crash bay clear.', now);
      insertBed.run(erId, 'Emergency & Acute Trauma Bay', 'ER-03', 'EMERGENCY', 'VACANT', 1, 0, 0, 1500.0, null, null, null, null, null, 'Triage observation.', now);
      insertBed.run(erId, 'Emergency & Acute Trauma Bay', 'ER-04', 'EMERGENCY', 'VACANT', 1, 0, 0, 1500.0, null, null, null, null, null, 'Triage observation.', now);

      const fWardRes = insertWard.run('Female Medical & Surgical Ward', 'Floor 1', 'GENERAL', 6, 2, 'Sister Sneha Patil', now);
      const fWardId = Number(fWardRes.lastInsertRowid);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-01', 'GENERAL', 'OCCUPIED', 1, 0, 0, 1200.0, null, 'Lalita Devi', 'REG-2026-015', now - 172800000, 'Dr. Nitin Sonare', 'Day 2 Post-laparoscopy cholecystectomy.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-02', 'GENERAL', 'OCCUPIED', 1, 0, 0, 1200.0, null, 'Anita Joshi', 'REG-2026-022', now - 86400000, 'Dr. Nitin Sonare', 'Pyelonephritis receiving IV antibiotics.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-03', 'GENERAL', 'VACANT', 1, 0, 0, 1200.0, null, null, null, null, null, 'Bed freshly made.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-04', 'GENERAL', 'VACANT', 1, 0, 0, 1200.0, null, null, null, null, null, 'Bed freshly made.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-05', 'GENERAL', 'MAINTENANCE', 0, 0, 0, 1200.0, null, null, null, null, null, 'Oxygen flowmeter replacement.', now);
      insertBed.run(fWardId, 'Female Medical & Surgical Ward', 'FW-06', 'GENERAL', 'VACANT', 1, 0, 0, 1200.0, null, null, null, null, null, 'Bed available.', now);

      const pvtRes = insertWard.run('Private Deluxe Suites', 'Floor 3', 'PRIVATE', 3, 1, 'Sister Priya Nair', now);
      const pvtId = Number(pvtRes.lastInsertRowid);
      insertBed.run(pvtId, 'Private Deluxe Suites', 'PVT-301', 'PRIVATE', 'OCCUPIED', 1, 0, 1, 3500.0, null, 'Rajeshwari Iyer', 'REG-2026-030', now - 86400000, 'Dr. Nitin Sonare', 'Private deluxe recovery suite.', now);
      insertBed.run(pvtId, 'Private Deluxe Suites', 'PVT-302', 'PRIVATE', 'VACANT', 1, 0, 1, 3500.0, null, null, null, null, null, 'Cleaned and sanitized.', now);
      insertBed.run(pvtId, 'Private Deluxe Suites', 'PVT-303', 'PRIVATE', 'VACANT', 1, 0, 1, 3500.0, null, null, null, null, null, 'Cleaned and sanitized.', now);
    }
  } catch (err) {
    console.error('Failed to seed sample wards and beds:', err);
  }

  // 5. Sample prescription templates
  try {
    const tmplCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM prescription_templates')
      .get() as { count: number } | undefined;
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
          { prefix: 'Cap.', name: 'Pan-40', genericName: 'Pantoprazole', strength: '40mg', dosage: '1-0-0', timing: 'Before breakfast', duration: '5 days', instruction: 'Empty stomach' },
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
          { prefix: 'Sachet', name: 'Electral ORS', genericName: 'WHO Oral Rehydration Salts', strength: '21.8g', dosage: '1-1-1', timing: 'Throughout day', duration: '3 days', instruction: 'Dissolve 1 sachet in 1 liter clean drinking water' },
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
          { prefix: 'Tab.', name: 'Telma 40', genericName: 'Telmisartan', strength: '40mg', dosage: '1-0-0', timing: 'Morning after breakfast', duration: '30 days', instruction: 'Take consistently at the same time each morning' },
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
          { prefix: 'Tab.', name: 'Glycomet-SR 500', genericName: 'Metformin Hydrochloride SR', strength: '500mg', dosage: '1-0-0', timing: 'With dinner / after food', duration: '30 days', instruction: 'Take with evening meal to minimize GI upset' },
        ]),
        'Strict diabetic diet (cut refined sugar, white rice, sweets). Regular 45 min physical exercise. Monitor Fasting & Post-prandial blood glucose weekly.',
        'HbA1c, Fasting Blood Sugar (FBS), Post-Prandial Blood Sugar (PPBS), Urine Microalbumin, Lipid Profile',
        'System Protocol',
        Date.now()
      );
    }
  } catch (err) {
    console.error('Failed to seed sample prescription templates:', err);
  }

  // 6. Sample IPD admissions and lab investigations
  try {
    const ipdCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM ipd_admissions')
      .get() as { count: number } | undefined;
    if (!ipdCount || ipdCount.count === 0) {
      const existingPatients = sqlite
        .prepare('SELECT id, name FROM patients ORDER BY id ASC')
        .all() as { id: number; name: string }[];
      if (existingPatients && existingPatients.length > 0) {
        const nowMs = Date.now();
        const hourMs = 3600 * 1000;
        const dayMs = 86400 * 1000;

        const p1 = existingPatients.find((p) => p.id === 9) || existingPatients[existingPatients.length - 1];
        const p2 = existingPatients.find((p) => p.id === 8) || existingPatients[Math.max(0, existingPatients.length - 2)];
        const p3 = existingPatients.find((p) => p.id === 7) || existingPatients[0];

        if (p1) {
          const adm1Time = nowMs - 26 * hourMs;
          const res1 = sqlite
            .prepare(`
              INSERT INTO ipd_admissions (
                admission_no, patient_id, admission_date, discharge_date, status,
                ward, bed_no, room_type, attending_doctor, admitting_diagnosis,
                chief_complaints, admission_vitals, discharge_condition, discharge_summary,
                discharge_advice, created_at
              ) VALUES (?, ?, ?, NULL, 'ADMITTED', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?)
            `)
            .run(
              'IPD-20260926-01', p1.id, adm1Time,
              'Semi-Private Ward', 'Bed-02', 'Semi-Private',
              'Dr. Nitin Hiralal Sonare',
              'COPD with Acute Exacerbation & Bronchospasm',
              'Severe shortness of breath, bilateral wheezing, cough with yellow phlegm x 3 days',
              JSON.stringify({ bp: '130/85', pulse: '88', temp: '37.2', spo2: '93', rbs: '142' }),
              adm1Time
            );
          const adm1Id = Number(res1.lastInsertRowid);

          sqlite
            .prepare(`
              INSERT INTO ipd_rounds (admission_id, round_date, doctor_or_staff, role, notes, treatment_orders, vitals, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              adm1Id, adm1Time + 2 * hourMs,
              'Sister Priya Nair', 'NURSE',
              'Patient received in Semi-Private Bed-02. Dyspneic on mild exertion. Supplemental O2 started via nasal cannula at 2 L/min.',
              'O2 inhalation @ 2L/min via nasal prongs, Nebulization Duolin + Budecort TDS, Monitor SpO2 and vitals Q4H.',
              JSON.stringify({ bp: '128/82', pulse: '86', temp: '37.0', spo2: '96', rbs: '138' }),
              adm1Time + 2 * hourMs
            );

          sqlite
            .prepare(`
              INSERT INTO ipd_rounds (admission_id, round_date, doctor_or_staff, role, notes, treatment_orders, vitals, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              adm1Id, nowMs - 4 * hourMs,
              'Dr. Nitin Hiralal Sonare', 'DOCTOR',
              'Morning clinical round. Patient reports subjective relief in breathing effort.',
              'Inj Deriphyllin 1 amp IV BD, Tab Azithromycin 500mg OD x 3 days, continue Duolin nebulization TDS.',
              JSON.stringify({ bp: '130/80', pulse: '80', temp: '36.8', spo2: '97', rbs: '126' }),
              nowMs - 4 * hourMs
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
          sqlite
            .prepare(`
              INSERT INTO lab_reports (
                report_no, patient_id, prescription_id, ipd_admission_id, test_name,
                category, sample_type, sample_collected_at, reported_at, status,
                referred_by, technician_name, results, interpretation, notes, created_at
              ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?, ?)
            `)
            .run(
              'LAB-20260926-001', p1.id, adm1Id,
              'Complete Blood Count (CBC)', 'Hematology', 'Blood (EDTA)',
              adm1Time + 3 * hourMs, adm1Time + 5 * hourMs,
              'Dr. Nitin Hiralal Sonare', 'Ramesh Kumar',
              JSON.stringify(cbcResults),
              'Neutrophilic leukocytosis and elevated ESR consistent with acute bacterial exacerbation.',
              'Specimen received in good condition.',
              adm1Time + 3 * hourMs
            );
        }

        if (p2 && p2.id !== p1.id) {
          const adm2Time = nowMs - 14 * hourMs;
          const res2 = sqlite
            .prepare(`
              INSERT INTO ipd_admissions (
                admission_no, patient_id, admission_date, discharge_date, status,
                ward, bed_no, room_type, attending_doctor, admitting_diagnosis,
                chief_complaints, admission_vitals, discharge_condition, discharge_summary,
                discharge_advice, created_at
              ) VALUES (?, ?, ?, NULL, 'ADMITTED', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?)
            `)
            .run(
              'IPD-20260927-01', p2.id, adm2Time,
              'General Female Ward', 'Bed-05', 'General',
              'Dr. Rajesh Sharma',
              'Acute Gastroenteritis with Moderate Dehydration',
              'Profuse watery stools x 6, nausea and vomiting x 4, generalized weakness',
              JSON.stringify({ bp: '100/70', pulse: '96', temp: '38.0', spo2: '99', rbs: '94' }),
              adm2Time
            );
          const adm2Id = Number(res2.lastInsertRowid);

          const lytesResults = [
            { id: '1', parameter: 'Serum Sodium (Na+)', value: '135', unit: 'mEq/L', referenceRange: '135 - 145', flag: 'NORMAL' },
            { id: '2', parameter: 'Serum Potassium (K+)', value: '3.2', unit: 'mEq/L', referenceRange: '3.5 - 5.1', flag: 'LOW' },
            { id: '3', parameter: 'Serum Chloride (Cl-)', value: '99', unit: 'mEq/L', referenceRange: '96 - 106', flag: 'NORMAL' },
          ];
          sqlite
            .prepare(`
              INSERT INTO lab_reports (
                report_no, patient_id, prescription_id, ipd_admission_id, test_name,
                category, sample_type, sample_collected_at, reported_at, status,
                referred_by, technician_name, results, interpretation, notes, created_at
              ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?, ?)
            `)
            .run(
              'LAB-20260927-002', p2.id, adm2Id,
              'Serum Electrolytes Panel', 'Biochemistry', 'Blood (Serum)',
              adm2Time + 2 * hourMs, adm2Time + 4 * hourMs,
              'Dr. Rajesh Sharma', 'Ramesh Kumar',
              JSON.stringify(lytesResults),
              'Mild hypokalemia (K+ 3.2 mEq/L) likely secondary to diarrheal loss.',
              'Quality control passed.',
              adm2Time + 2 * hourMs
            );
        }

        if (p3 && p3.id !== p1.id && p3.id !== p2.id) {
          const adm3Time = nowMs - 3 * dayMs;
          const disch3Time = nowMs - 2 * hourMs;
          sqlite
            .prepare(`
              INSERT INTO ipd_admissions (
                admission_no, patient_id, admission_date, discharge_date, status,
                ward, bed_no, room_type, attending_doctor, admitting_diagnosis,
                chief_complaints, admission_vitals, discharge_condition, discharge_summary,
                discharge_advice, created_at
              ) VALUES (?, ?, ?, ?, 'DISCHARGED', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              'IPD-20260924-01', p3.id, adm3Time, disch3Time,
              'Deluxe Room', 'Deluxe-01', 'Private',
              'Dr. Nitin Hiralal Sonare',
              'Essential Hypertension with Hypertensive Urgency',
              'Severe occipital headache, dizziness, blurring of vision, palpitations.',
              JSON.stringify({ bp: '190/110', pulse: '102', temp: '36.9', spo2: '98', rbs: '168' }),
              'Recovered',
              'Discharged in hemodynamically stable condition.',
              '1. Tab Telmisartan 40mg + Amlodipine 5mg OD morning.\n2. Low sodium diet.\n3. Follow-up after 7 days.',
              adm3Time
            );
        }
      }
    }
  } catch (err) {
    console.error('Failed to seed sample IPD data:', err);
  }

  // 7. Sample pharmacy inventory
  try {
    const pharmCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM pharmacy_inventory')
      .get() as { count: number } | undefined;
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
        { name: 'Paracetamol 650mg', gen: 'PARACETAMOL', brand: 'Dolo 650', cat: 'Tablet', batch: 'DL-2026-08', exp: '2027-12-31', qty: 240, min: 50, cost: 1.2, mrp: 2.1, sp: 2.0, rack: 'Rack A-1', sup: 'Apex Pharma Distributors' },
        { name: 'Amoxicillin + Potassium Clavulanate 625mg', gen: 'AMOXICILLIN + CLAVULANIC ACID', brand: 'Augmentin 625 Duo', cat: 'Tablet', batch: 'AUG-8821', exp: '2027-08-31', qty: 95, min: 30, cost: 14.5, mrp: 22.0, sp: 20.0, rack: 'Rack A-2', sup: 'Glaxo Health India' },
        { name: 'Pantoprazole 40mg', gen: 'PANTOPRAZOLE', brand: 'Pan 40', cat: 'Tablet', batch: 'PN-4091', exp: '2028-01-31', qty: 180, min: 40, cost: 6.8, mrp: 11.5, sp: 10.5, rack: 'Rack A-3', sup: 'Alkem Laboratories' },
        { name: 'Telmisartan 40mg + Amlodipine 5mg', gen: 'TELMISARTAN + AMLODIPINE', brand: 'Telma-AM', cat: 'Tablet', batch: 'TAM-104', exp: '2027-10-31', qty: 120, min: 30, cost: 7.2, mrp: 13.0, sp: 12.0, rack: 'Rack B-1', sup: 'Glenmark Pharmaceuticals' },
        { name: 'Metformin Hydrochloride 500mg SR', gen: 'METFORMIN HYDROCHLORIDE', brand: 'Glycomet 500 SR', cat: 'Tablet', batch: 'GLY-773', exp: '2028-03-31', qty: 160, min: 40, cost: 2.1, mrp: 3.8, sp: 3.5, rack: 'Rack B-2', sup: 'USV Pharma' },
        { name: 'Inj Ondansetron 4mg/2ml', gen: 'ONDANSETRON', brand: 'Emeset 2ml Inj', cat: 'Injection', batch: 'EMS-302', exp: '2027-09-30', qty: 45, min: 20, cost: 8.5, mrp: 16.0, sp: 15.0, rack: 'Cold Chain / Rack C-1', sup: 'Cipla Critical Care' },
        { name: 'Inj Pantoprazole 40mg IV', gen: 'PANTOPRAZOLE SODIUM', brand: 'Pantocid IV', cat: 'Injection', batch: 'PTV-901', exp: '2027-06-30', qty: 38, min: 15, cost: 28.0, mrp: 52.0, sp: 48.0, rack: 'Rack C-2', sup: 'Sun Pharma' },
        { name: 'Inj Ceftriaxone 1g', gen: 'CEFTRIAXONE SODIUM', brand: 'Monocef 1g', cat: 'Injection', batch: 'MCF-554', exp: '2027-05-31', qty: 50, min: 25, cost: 35.0, mrp: 68.0, sp: 62.0, rack: 'Rack C-3', sup: 'Aristo Pharmaceuticals' },
        { name: 'IV Ringer Lactate 500ml', gen: 'COMPOUND SODIUM LACTATE (RINGER LACTATE)', brand: 'RL Infusion', cat: 'IV Fluid', batch: 'RL-2026-B', exp: '2028-06-30', qty: 62, min: 25, cost: 32.0, mrp: 58.0, sp: 55.0, rack: 'IV Fluid Bay - Shelf 1', sup: 'Otsuka / Baxter India' },
        { name: 'IV Normal Saline 0.9% 500ml', gen: 'SODIUM CHLORIDE 0.9% (ISOTONIC SALINE)', brand: 'NS Infusion', cat: 'IV Fluid', batch: 'NS-881', exp: '2028-05-31', qty: 70, min: 30, cost: 28.0, mrp: 52.0, sp: 50.0, rack: 'IV Fluid Bay - Shelf 2', sup: 'Otsuka / Baxter India' },
      ];
      for (const item of items) {
        insertPharm.run(
          item.name, item.gen, item.brand, item.cat, item.batch, item.exp,
          item.qty, item.min, item.cost, item.mrp, item.sp,
          item.rack, item.sup, now, now
        );
      }
    }
  } catch (err) {
    console.error('Failed to seed sample pharmacy inventory:', err);
  }

  // 8. Sample appointments
  try {
    const apptCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM appointments')
      .get() as { count: number } | undefined;
    if (!apptCount || apptCount.count === 0) {
      const patientsList = sqlite
        .prepare('SELECT id, name FROM patients ORDER BY id ASC')
        .all() as { id: number; name: string }[];
      if (patientsList && patientsList.length >= 2) {
        const todayStr = new Date().toISOString().split('T')[0];
        const insertAppt = sqlite.prepare(`
          INSERT INTO appointments (
            token_no, appointment_date, time_slot, patient_id, doctor_id, doctor_name,
            type, status, chief_complaint, notes, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const docUser = sqlite
          .prepare("SELECT id FROM staff_users WHERE role = 'doctor' LIMIT 1")
          .get() as { id: number } | undefined;
        const defaultDocId = docUser?.id || null;
        const now = Date.now();
        insertAppt.run(1, todayStr, '09:30 AM', patientsList[0].id, defaultDocId, 'Dr. Nitin Hiralal Sonare', 'OPD_CONSULTATION', 'COMPLETED', 'Routine hypertension review', 'BP controlled at 126/82.', now - 7200000);
        insertAppt.run(2, todayStr, '10:15 AM', patientsList[1].id, defaultDocId, 'Dr. Nitin Hiralal Sonare', 'OPD_CONSULTATION', 'IN_CONSULTATION', 'Persistent dry cough x 3 days', 'Under examination.', now - 1800000);
      }
    }
  } catch (err) {
    console.error('Failed to seed sample appointments:', err);
  }

  // 9. Sample eMAR records
  try {
    const emarCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM emar_records')
      .get() as { count: number } | undefined;
    if (!emarCount || emarCount.count === 0) {
      const adm = sqlite
        .prepare("SELECT id FROM ipd_admissions WHERE status = 'ADMITTED' ORDER BY id ASC LIMIT 1")
        .get() as { id: number } | undefined;
      if (adm) {
        const now = Date.now();
        const hourMs = 3600 * 1000;
        const insertEmar = sqlite.prepare(`
          INSERT INTO emar_records (
            admission_id, medication_name, dosage, route, scheduled_time,
            administered_at, status, nurse_name, notes, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        insertEmar.run(adm.id, 'IV Ringer Lactate 500ml', '500ml IV @ 75ml/hr', 'IV Infusion', now - 6 * hourMs, now - 6 * hourMs + 300000, 'GIVEN', 'Sister Priya Nair', 'Infusion completed.', now - 7 * hourMs);
        insertEmar.run(adm.id, 'Inj Pantoprazole 40mg IV', '40mg IV stat OD', 'IV Bolus', now - 5 * hourMs, now - 5 * hourMs + 120000, 'GIVEN', 'Sister Priya Nair', 'Tolerated well.', now - 7 * hourMs);
      }
    }
  } catch (err) {
    console.error('Failed to seed sample eMAR records:', err);
  }

  // 10. Sample clinical consent & IPD advance deposit
  try {
    const consentCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM clinical_consents')
      .get() as { count: number } | undefined;
    if (!consentCount || consentCount.count === 0) {
      const adm = sqlite
        .prepare("SELECT id, patient_id FROM ipd_admissions WHERE status = 'ADMITTED' ORDER BY id ASC LIMIT 1")
        .get() as { id: number; patient_id: number } | undefined;
      if (adm) {
        const now = Date.now();
        sqlite
          .prepare(`
            INSERT INTO clinical_consents (
              patient_id, admission_id, consent_type, title, content,
              signed_by_name, relationship, witness_name, doctor_signature, signed_at, ip_address, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            adm.patient_id, adm.id, 'GENERAL_ADMISSION',
            'General Inpatient Admission & Medical Treatment Consent',
            'I hereby authorize the medical officers and nursing staff of MedScript Hospital to administer inpatient clinical care.',
            'Suresh Sonare', 'Son', 'Sister Priya Nair (Staff Nurse)', 'VERIFIED_DIGITAL_DOCTOR_SEAL',
            now - 86400000, '127.0.0.1', now - 86400000
          );

        sqlite
          .prepare(`
            INSERT INTO ipd_deposits (
              admission_id, patient_id, receipt_no, amount, payment_method,
              transaction_ref, type, notes, collected_by, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            adm.id, adm.patient_id, 'DEP-20260926-001', 10000.0, 'UPI',
            'UPI-REF-99482184', 'ADVANCE',
            'Initial admission deposit collected at bed booking',
            'Sunita Verma (Reception)', now - 86400000
          );
      }
    }
  } catch (err) {
    console.error('Failed to seed sample consent & deposit:', err);
  }

  // 11. Sample material requisitions
  try {
    const reqCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM hospital_material_requisitions')
      .get() as { count: number } | undefined;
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
        { id: 'item-1', name: 'IV Ringer Lactate 500ml', category: 'IV_FLUID', genericName: 'Compound Sodium Lactate IP', preferredBrand: 'Baxter / Otsuka', packSpecification: '500ml FFS Bottle', quantityRequired: 120, unit: 'Bottles', currentStock: 62, estimatedUnitPrice: 32, totalEstimatedPrice: 3840, urgencyReason: 'High IPD consumption' },
        { id: 'item-2', name: 'IV Normal Saline 0.9% 500ml', category: 'IV_FLUID', genericName: 'Sodium Chloride 0.9% IP', preferredBrand: 'Baxter / Otsuka', packSpecification: '500ml FFS Bottle', quantityRequired: 150, unit: 'Bottles', currentStock: 70, estimatedUnitPrice: 28, totalEstimatedPrice: 4200, urgencyReason: 'Emergency buffer' },
      ];
      insertReq.run(
        'REQ-2026-1001',
        'Urgent Bulk IV Fluids & Inpatient Critical Injections Indent',
        'PHARMACY_AGENCY',
        'Apex Bulk Pharma & Surgical Agencies',
        '+91 98220 55441 | sales@apexpharmaagency.com',
        'Wholesale Market Yard, Plot 42-B, Central Medical Complex, Pune 411001',
        'MIXED', 'URGENT', 'CENTRAL_PHARMACY',
        JSON.stringify(items1), 8040, targetDate, 'ISSUED',
        'Minimum 18 months remaining shelf life required.',
        'f9b7c841a0293d8e5712e09b33a1cc44d0187e1a3bc88319f6a73c1d9b3e9a11',
        'Hospital Store Manager', 'manager', 'Dr. Nitin Sonare',
        now - 3600000, now - 3600000, null, now - 86400000, now - 3600000
      );
    }
  } catch (err) {
    console.error('Failed to seed sample material requisitions:', err);
  }
}
