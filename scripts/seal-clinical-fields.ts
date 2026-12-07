import { sqlite } from '../src/db';
import { sealClinicalFields } from '../src/lib/clinical-field-seals';

const admin = sqlite
  .prepare("SELECT id, doctor_reg_no FROM staff_users WHERE role = 'admin_doctor' ORDER BY id LIMIT 1")
  .get() as { id: number; doctor_reg_no?: string | null } | undefined;
const doctorUserId = admin?.id ?? 1;

const results = sealClinicalFields(sqlite, doctorUserId, admin?.doctor_reg_no || undefined);
const total = results.reduce((sum, result) => sum + result.sealed, 0);

sqlite
  .prepare(`
    INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  .run(
    Date.now(),
    'SECURITY_SETTINGS_UPDATED',
    `Sealed ${total} clinical records across ${results.map((r) => `${r.table}:${r.sealed}`).join(', ')}.`,
    '127.0.0.1',
    'SUCCESS',
    'ADMIN_DOCTOR'
  );

console.log(`Clinical field sealing PASSED: ${total} records sealed.`);
