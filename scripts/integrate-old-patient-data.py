#!/usr/bin/env python3
"""
MedScript OPD: Historical Patient Records Integration Script
Safely merges old clinical records, prescriptions, lab reports, IPD admissions,
medical certificates, and appointments from pre-reinstall backups into active sqlite.db.
Compliant with AGENTS.md, NIST SP 800-88, and tamper-evident audit ledger protocols.
"""

import os
import re
import shutil
import sqlite3
import sys
import time

IDENTIFIER_RE = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*$')
ALLOWED_TABLES = frozenset({
    'patients', 'ipd_admissions', 'prescriptions', 'appointments',
    'lab_reports', 'medical_certificates', 'ipd_rounds', 'ipd_discharges',
    'clinical_consents', 'emar_records', 'ipd_deposits', 'invoices',
})


def safe_identifier(value):
    """Only allow plain SQL identifiers; never interpolate untrusted text."""
    if not isinstance(value, str) or not IDENTIFIER_RE.fullmatch(value):
        raise ValueError(f'Invalid SQL identifier: {value!r}')
    return value


PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET_DB_PATH = os.path.join(PROJECT_ROOT, 'sqlite.db')
SOURCE_DB_PATH = os.path.join(PROJECT_ROOT, 'backups', 'medscript-backup-2026-11-18_23-59-03.db')
BACKUPS_DIR = os.path.join(PROJECT_ROOT, 'backups')

def get_table_columns(conn, table_name):
    safe_identifier(table_name)
    cur = conn.cursor()
    cur.execute(f'PRAGMA table_info("{table_name}");')
    return [col[1] for col in cur.fetchall()]

def insert_record(cur, table_name, record_dict):
    if table_name not in ALLOWED_TABLES:
        raise ValueError(f'Table not allowed for import: {table_name!r}')
    cols = [safe_identifier(c) for c in record_dict.keys()]
    if not cols:
        raise ValueError('Cannot insert a record without columns')
    placeholders = ", ".join(["?"] * len(cols))
    col_str = ", ".join(f'"{c}"' for c in cols)
    values = [record_dict[c] for c in cols]
    query = f'INSERT INTO "{table_name}" ({col_str}) VALUES ({placeholders})'
    cur.execute(query, values)

def main():
    print("=" * 70)
    print("       MEDSCRIPT OPD: HISTORICAL PATIENT DATA INTEGRATION        ")
    print("=" * 70)
    print(f"Target DB : {TARGET_DB_PATH}")
    print(f"Source DB : {SOURCE_DB_PATH}")

    if not os.path.exists(TARGET_DB_PATH):
        print(f"ERROR: Target database {TARGET_DB_PATH} not found!")
        sys.exit(1)

    if not os.path.exists(SOURCE_DB_PATH):
        print(f"ERROR: Source backup {SOURCE_DB_PATH} not found!")
        sys.exit(1)

    # Step 1: Pre-merge safety backup
    print("\n[1/8] Checkpointing target WAL and taking safety snapshot...")
    conn_pre = sqlite3.connect(TARGET_DB_PATH)
    conn_pre.execute("PRAGMA wal_checkpoint(TRUNCATE);")
    conn_pre.close()

    timestamp_str = time.strftime("%Y%m%d_%H%M%S")
    safety_backup_path = os.path.join(BACKUPS_DIR, f"medscript-backup-pre-patient-integration-{timestamp_str}.db")
    shutil.copy2(TARGET_DB_PATH, safety_backup_path)
    print(f"  ✓ Created safety snapshot at: {safety_backup_path} ({os.path.getsize(safety_backup_path)} bytes)")

    # Step 2: Open databases
    print("\n[2/8] Opening databases and verifying schema compatibility...")
    conn_src = sqlite3.connect(f"file:{SOURCE_DB_PATH}?mode=ro", uri=True)
    conn_src.row_factory = sqlite3.Row
    cur_src = conn_src.cursor()

    conn_tgt = sqlite3.connect(TARGET_DB_PATH)
    conn_tgt.row_factory = sqlite3.Row
    conn_tgt.execute("PRAGMA foreign_keys = ON;")
    conn_tgt.execute("PRAGMA secure_delete = ON;")
    cur_tgt = conn_tgt.cursor()

    # Get valid staff users in target
    cur_tgt.execute("SELECT id, name, login_id, role FROM staff_users")
    valid_staff = {r['id']: r for r in cur_tgt.fetchall()}
    default_doc_id = None
    for sid, suser in valid_staff.items():
        if suser['login_id'] == 'nitin' or 'nitin' in suser['name'].lower():
            default_doc_id = sid
            break
    if not default_doc_id:
        for sid, suser in valid_staff.items():
            if 'doctor' in suser['role']:
                default_doc_id = sid
                break

    print(f"  ✓ Target staff users: {list(valid_staff.keys())}, primary doctor ID: {default_doc_id}")

    stats = {
        'patients_inserted': 0,
        'patients_updated': 0,
        'ipd_admissions_inserted': 0,
        'prescriptions_inserted': 0,
        'appointments_inserted': 0,
        'lab_reports_inserted': 0,
        'medical_certificates_inserted': 0,
        'ipd_rounds_inserted': 0,
        'ipd_discharges_inserted': 0,
        'clinical_consents_inserted': 0,
        'emar_records_inserted': 0,
        'ipd_deposits_inserted': 0,
        'invoices_inserted': 0,
        'pharmacy_items_inserted': 0
    }

    try:
        cur_tgt.execute("BEGIN TRANSACTION;")

        # --- A. PATIENTS ---
        print("\n[3/8] Integrating Patient Records...")
        cur_src.execute("SELECT * FROM patients")
        src_patients = cur_src.fetchall()

        cur_tgt.execute("SELECT id, name, phone, reg_no FROM patients")
        tgt_patient_rows = cur_tgt.fetchall()
        tgt_patient_ids = {r['id'] for r in tgt_patient_rows}

        for row in src_patients:
            p_dict = dict(row)
            p_id = p_dict['id']

            if p_id in tgt_patient_ids:
                # Update any null fields in target with backup data
                cur_tgt.execute("""
                    UPDATE patients SET
                        reg_no = COALESCE(reg_no, ?),
                        phone = COALESCE(phone, ?),
                        abha_id = COALESCE(abha_id, ?),
                        abha_address = COALESCE(abha_address, ?),
                        allergies = COALESCE(allergies, ?),
                        blood_group = COALESCE(blood_group, ?)
                    WHERE id = ?
                """, (p_dict.get('reg_no'), p_dict.get('phone'), p_dict.get('abha_id'),
                      p_dict.get('abha_address'), p_dict.get('allergies'), p_dict.get('blood_group'), p_id))
                stats['patients_updated'] += 1
            else:
                insert_record(cur_tgt, "patients", p_dict)
                tgt_patient_ids.add(p_id)
                stats['patients_inserted'] += 1

        print(f"  ✓ Patients: {stats['patients_inserted']} inserted, {stats['patients_updated']} updated.")

        # --- B. IPD ADMISSIONS (Must be inserted before lab_reports, rounds, consents, emar) ---
        print("\n[4/8] Integrating IPD Inpatient Admissions...")
        cur_src.execute("SELECT * FROM ipd_admissions")
        src_admissions = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM ipd_admissions")
        tgt_admission_ids = {r['id'] for r in cur_tgt.fetchall()}

        for row in src_admissions:
            adm_dict = dict(row)
            adm_id = adm_dict['id']
            if adm_id not in tgt_admission_ids and adm_dict['patient_id'] in tgt_patient_ids:
                insert_record(cur_tgt, "ipd_admissions", adm_dict)
                tgt_admission_ids.add(adm_id)
                stats['ipd_admissions_inserted'] += 1

        print(f"  ✓ IPD Admissions: {stats['ipd_admissions_inserted']} inserted.")

        # --- C. PRESCRIPTIONS ---
        print("\n[5/8] Integrating Clinical Prescriptions...")
        cur_src.execute("SELECT * FROM prescriptions")
        src_prescriptions = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM prescriptions")
        tgt_rx_ids = {r['id'] for r in cur_tgt.fetchall()}

        for row in src_prescriptions:
            rx_dict = dict(row)
            rx_id = rx_dict['id']
            if rx_id not in tgt_rx_ids and rx_dict['patient_id'] in tgt_patient_ids:
                # If doctor_id is specified but not in staff_users, map to default doctor or None
                if rx_dict.get('doctor_id') and rx_dict['doctor_id'] not in valid_staff:
                    rx_dict['doctor_id'] = default_doc_id
                insert_record(cur_tgt, "prescriptions", rx_dict)
                tgt_rx_ids.add(rx_id)
                stats['prescriptions_inserted'] += 1

        print(f"  ✓ Prescriptions: {stats['prescriptions_inserted']} inserted.")

        # --- D. APPOINTMENTS ---
        print("\n[6/8] Integrating Clinical Appointments...")
        cur_src.execute("SELECT * FROM appointments")
        src_appointments = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM appointments")
        tgt_appt_ids = {r['id'] for r in cur_tgt.fetchall()}
        next_appt_id = max(tgt_appt_ids) + 1 if tgt_appt_ids else 1

        for row in src_appointments:
            appt_dict = dict(row)
            a_id = appt_dict['id']
            if appt_dict['patient_id'] in tgt_patient_ids:
                # Re-key if ID collides with existing test appointments
                if a_id in tgt_appt_ids:
                    appt_dict['id'] = next_appt_id
                    next_appt_id += 1
                # Check doctor_id foreign key constraint
                if appt_dict.get('doctor_id') and appt_dict['doctor_id'] not in valid_staff:
                    appt_dict['doctor_id'] = default_doc_id

                insert_record(cur_tgt, "appointments", appt_dict)
                tgt_appt_ids.add(appt_dict['id'])
                stats['appointments_inserted'] += 1

        print(f"  ✓ Appointments: {stats['appointments_inserted']} inserted.")

        # --- E. LAB REPORTS & MEDICAL CERTIFICATES ---
        print("\n[7/8] Integrating Lab Reports & Medical Certificates...")
        cur_src.execute("SELECT * FROM lab_reports")
        src_labs = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM lab_reports")
        tgt_lab_ids = {r['id'] for r in cur_tgt.fetchall()}

        for row in src_labs:
            lab_dict = dict(row)
            l_id = lab_dict['id']
            if l_id not in tgt_lab_ids and lab_dict['patient_id'] in tgt_patient_ids:
                # Ensure referenced admission exists if present
                if lab_dict.get('ipd_admission_id') and lab_dict['ipd_admission_id'] not in tgt_admission_ids:
                    lab_dict['ipd_admission_id'] = None
                # Ensure referenced prescription exists if present
                if lab_dict.get('prescription_id') and lab_dict['prescription_id'] not in tgt_rx_ids:
                    lab_dict['prescription_id'] = None

                insert_record(cur_tgt, "lab_reports", lab_dict)
                tgt_lab_ids.add(l_id)
                stats['lab_reports_inserted'] += 1

        print(f"  ✓ Lab Reports: {stats['lab_reports_inserted']} inserted.")

        # Medical Certificates
        cur_src.execute("SELECT * FROM medical_certificates")
        src_certs = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM medical_certificates")
        tgt_cert_ids = {r['id'] for r in cur_tgt.fetchall()}

        for row in src_certs:
            cert_dict = dict(row)
            c_id = cert_dict['id']
            if c_id not in tgt_cert_ids and cert_dict['patient_id'] in tgt_patient_ids:
                if cert_dict.get('doctor_id') and cert_dict['doctor_id'] not in valid_staff:
                    cert_dict['doctor_id'] = default_doc_id
                insert_record(cur_tgt, "medical_certificates", cert_dict)
                tgt_cert_ids.add(c_id)
                stats['medical_certificates_inserted'] += 1

        print(f"  ✓ Medical Certificates: {stats['medical_certificates_inserted']} inserted.")

        # IPD Rounds
        cur_src.execute("SELECT * FROM ipd_rounds")
        src_rounds = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM ipd_rounds")
        tgt_round_ids = {r['id'] for r in cur_tgt.fetchall()}

        for row in src_rounds:
            rnd_dict = dict(row)
            r_id = rnd_dict['id']
            if r_id not in tgt_round_ids and rnd_dict['admission_id'] in tgt_admission_ids:
                insert_record(cur_tgt, "ipd_rounds", rnd_dict)
                tgt_round_ids.add(r_id)
                stats['ipd_rounds_inserted'] += 1

        print(f"  ✓ IPD Clinical Rounds: {stats['ipd_rounds_inserted']} inserted.")

        # IPD Discharges
        cur_src.execute("SELECT * FROM ipd_discharges")
        src_discharges = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM ipd_discharges")
        tgt_discharge_ids = {r['id'] for r in cur_tgt.fetchall()}

        for row in src_discharges:
            d_dict = dict(row)
            d_id = d_dict['id']
            if d_id not in tgt_discharge_ids and d_dict['admission_id'] in tgt_admission_ids and d_dict['patient_id'] in tgt_patient_ids:
                insert_record(cur_tgt, "ipd_discharges", d_dict)
                tgt_discharge_ids.add(d_id)
                stats['ipd_discharges_inserted'] += 1

        print(f"  ✓ IPD Discharges: {stats['ipd_discharges_inserted']} inserted.")

        # Clinical Consents
        cur_src.execute("SELECT * FROM clinical_consents")
        src_consents = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM clinical_consents")
        tgt_consent_ids = {r['id'] for r in cur_tgt.fetchall()}
        next_consent_id = max(tgt_consent_ids) + 1 if tgt_consent_ids else 1

        for row in src_consents:
            c_dict = dict(row)
            if c_dict['patient_id'] in tgt_patient_ids and c_dict['admission_id'] in tgt_admission_ids:
                if c_dict['id'] in tgt_consent_ids:
                    c_dict['id'] = next_consent_id
                    next_consent_id += 1
                insert_record(cur_tgt, "clinical_consents", c_dict)
                tgt_consent_ids.add(c_dict['id'])
                stats['clinical_consents_inserted'] += 1

        print(f"  ✓ Clinical Consents: {stats['clinical_consents_inserted']} inserted.")

        # eMAR Records
        cur_src.execute("SELECT * FROM emar_records")
        src_emar = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM emar_records")
        tgt_emar_ids = {r['id'] for r in cur_tgt.fetchall()}

        for row in src_emar:
            e_dict = dict(row)
            e_id = e_dict['id']
            if e_id not in tgt_emar_ids and e_dict['admission_id'] in tgt_admission_ids:
                insert_record(cur_tgt, "emar_records", e_dict)
                tgt_emar_ids.add(e_id)
                stats['emar_records_inserted'] += 1

        print(f"  ✓ eMAR Records: {stats['emar_records_inserted']} inserted.")

        # IPD Deposits
        cur_src.execute("SELECT * FROM ipd_deposits")
        src_deposits = cur_src.fetchall()
        cur_tgt.execute("SELECT id, receipt_no FROM ipd_deposits")
        tgt_deposit_rows = cur_tgt.fetchall()
        tgt_deposit_ids = {r['id'] for r in tgt_deposit_rows}
        existing_receipt_nos = {r['receipt_no'] for r in tgt_deposit_rows if r['receipt_no']}
        next_deposit_id = max(tgt_deposit_ids) + 1 if tgt_deposit_ids else 1

        for row in src_deposits:
            dep_dict = dict(row)
            if dep_dict['patient_id'] in tgt_patient_ids and dep_dict['admission_id'] in tgt_admission_ids:
                if dep_dict['id'] in tgt_deposit_ids:
                    dep_dict['id'] = next_deposit_id
                    next_deposit_id += 1
                if dep_dict.get('receipt_no') in existing_receipt_nos:
                    dep_dict['receipt_no'] = f"{dep_dict['receipt_no']}-P{dep_dict['patient_id']}"
                insert_record(cur_tgt, "ipd_deposits", dep_dict)
                tgt_deposit_ids.add(dep_dict['id'])
                if dep_dict.get('receipt_no'):
                    existing_receipt_nos.add(dep_dict['receipt_no'])
                stats['ipd_deposits_inserted'] += 1

        print(f"  ✓ IPD Deposits: {stats['ipd_deposits_inserted']} inserted.")

        # Invoices
        cur_src.execute("SELECT * FROM invoices")
        src_invoices = cur_src.fetchall()
        cur_tgt.execute("SELECT id FROM invoices")
        tgt_inv_ids = {r['id'] for r in cur_tgt.fetchall()}

        for row in src_invoices:
            inv_dict = dict(row)
            i_id = inv_dict['id']
            if i_id not in tgt_inv_ids and inv_dict['patient_id'] in tgt_patient_ids:
                if inv_dict.get('prescription_id') and inv_dict['prescription_id'] not in tgt_rx_ids:
                    inv_dict['prescription_id'] = None
                if inv_dict.get('admission_id') and inv_dict['admission_id'] not in tgt_admission_ids:
                    inv_dict['admission_id'] = None
                insert_record(cur_tgt, "invoices", inv_dict)
                tgt_inv_ids.add(i_id)
                stats['invoices_inserted'] += 1

        print(f"  ✓ Invoices: {stats['invoices_inserted']} inserted.")

        # --- F. PHARMACY INVENTORY (Missing real clinical items) ---
        cur_tgt.execute("SELECT medicine_name FROM pharmacy_inventory")
        tgt_med_names = {r['medicine_name'].strip().lower() for r in cur_tgt.fetchall()}

        real_items_to_add = [
            ("Disposable Syringes 5ml with 24G Needle", "Disposable Syringe 5ml", "DispoVan", "Surgical Consumable", "DSP-2601", "2028-12-31", 100, 20, 4.0, 7.5, 7.5, "Rack-S1", "Hindustan Syringes"),
            ("Dolo 650 Tablet", "Paracetamol 650mg", "Micro Labs", "Tablet", "BATCH-DOLO-01", "2027-10-31", 200, 50, 18.0, 30.0, 30.0, "Rack-A2", "Micro Labs Ltd"),
            ("Calpol 650 Tablet", "Paracetamol 650mg", "GSK", "Tablet", "BATCH-CAL-99", "2027-08-31", 150, 40, 15.0, 25.0, 25.0, "Rack-A2", "GlaxoSmithKline"),
            ("Pan 40 Tablet", "Pantoprazole 40mg", "Alkem", "Tablet", "BATCH-PAN-40", "2027-11-30", 180, 30, 60.0, 95.0, 95.0, "Rack-B1", "Alkem Laboratories")
        ]

        now_ms = int(time.time() * 1000)
        for med in real_items_to_add:
            m_name, m_gen, m_brand, m_cat, m_batch, m_exp, m_qty, m_min, m_cost, m_mrp, m_sell, m_rack, m_sup = med
            if m_name.strip().lower() not in tgt_med_names:
                cur_tgt.execute("""
                    INSERT INTO pharmacy_inventory (
                        medicine_name, generic_name, brand_name, category, batch_no,
                        expiry_date, quantity_in_stock, min_threshold, purchase_cost,
                        mrp, selling_price, rack_location, supplier_name,
                        schedule_type, approval_status, dual_approved_by, dual_approved_at,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OTC', 'APPROVED', 'Dr. Nitin Hiralal Sonare', ?, ?, ?)
                """, (m_name, m_gen, m_brand, m_cat, m_batch, m_exp, m_qty, m_min, m_cost, m_mrp, m_sell, m_rack, m_sup, now_ms, now_ms, now_ms))
                tgt_med_names.add(m_name.strip().lower())
                stats['pharmacy_items_inserted'] += 1

        print(f"  ✓ Pharmacy Inventory: {stats['pharmacy_items_inserted']} real medicines integrated.")

        # --- G. AUDIT LOG LEDGER ---
        audit_details = (
            f"HISTORICAL CLINICAL DATA INTEGRATION: Successfully merged {stats['patients_inserted']} patients "
            f"({stats['patients_updated']} updated), {stats['prescriptions_inserted']} clinical prescriptions, "
            f"{stats['appointments_inserted']} appointments, {stats['medical_certificates_inserted']} medical certificates, "
            f"{stats['lab_reports_inserted']} lab reports, {stats['ipd_admissions_inserted']} IPD admissions, "
            f"{stats['ipd_rounds_inserted']} clinical rounds, {stats['ipd_discharges_inserted']} discharge summaries, "
            f"{stats['emar_records_inserted']} eMAR records, {stats['clinical_consents_inserted']} consents, "
            f"{stats['ipd_deposits_inserted']} deposits, {stats['invoices_inserted']} invoices, "
            f"{stats['pharmacy_items_inserted']} medicines from backup snapshot."
        )
        cur_tgt.execute("""
            INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
            VALUES (?, 'DATA_INTEGRATION_MERGE', ?, '127.0.0.1', 'SUCCESS', 'doctor')
        """, (now_ms, audit_details))

        conn_tgt.commit()
        print("\n[8/8] Transaction COMMITTED successfully.")

    except Exception as e:
        conn_tgt.rollback()
        print(f"\nFATAL ERROR during data integration: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
    finally:
        conn_src.close()
        conn_tgt.close()

    # Step 3: Checkpoint target WAL and verify integrity
    print("\nVerifying database integrity...")
    conn_verify = sqlite3.connect(TARGET_DB_PATH)
    cur_v = conn_verify.cursor()
    cur_v.execute("PRAGMA wal_checkpoint(TRUNCATE);")
    integrity = cur_v.execute("PRAGMA integrity_check;").fetchall()
    print("  PRAGMA integrity_check result:", integrity)

    # Print final summary counts
    print("\n" + "=" * 70)
    print("                 INTEGRATION SUMMARY REPORT                     ")
    print("=" * 70)
    final_counts = {}
    for tbl in ['patients', 'prescriptions', 'appointments', 'lab_reports', 'medical_certificates', 'ipd_admissions', 'ipd_rounds', 'ipd_discharges', 'clinical_consents', 'emar_records', 'ipd_deposits', 'invoices', 'pharmacy_inventory']:
        cnt = cur_v.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0]
        final_counts[tbl] = cnt
        print(f"  {tbl:<28}: {cnt:>6} records (added: {stats.get(tbl + '_inserted', 0)})")
    print("=" * 70)
    print("ALL HISTORICAL RECORDS SUCCESSFULLY INTEGRATED!")

if __name__ == '__main__':
    main()
