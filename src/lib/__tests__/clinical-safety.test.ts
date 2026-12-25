import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sqlite } from '@/db';
import { getSystemHealth } from '@/lib/safety/system-health';
import { persistDeviceDocument } from '@/lib/device-import/persist';

const patientId = 987654;
const regNo = `SAFETY-TEST-${Date.now()}`;

const hl7 = [
  'MSH|^~\\&|SAFETY_ANALYZER|CLINIC|MEDSCRIPT|CLINIC|202612240900||ORU^R01|SAFE-1|P|2.5',
  `PID|1||${regNo}^^MRN||SAFETY^PATIENT||19850101|F`,
  'OBR|1||ORD-SAFE|CBC^Complete Blood Count|||202612240900',
  'OBX|1|NM|718-7^Hemoglobin||13.2|g/dL|12.0-15.0|N|||F|||202612240900',
].join('\r');

describe('Clinical safety & failover mechanisms', () => {
  beforeAll(() => {
    sqlite.prepare('INSERT OR IGNORE INTO patients (id, reg_no, name, age, gender) VALUES (?, ?, ?, 40, ?)')
      .run(patientId, regNo, 'Safety Test Patient', 'Female');
  });

  afterAll(() => {
    const rows = sqlite.prepare('SELECT record_id FROM device_imports WHERE patient_id = ?').all(patientId) as Array<{ record_id: number }>;
    for (const r of rows) sqlite.prepare('DELETE FROM lab_reports WHERE id = ?').run(r.record_id);
    sqlite.prepare('DELETE FROM device_imports WHERE patient_id = ?').run(patientId);
    const encs = sqlite.prepare('SELECT id FROM encounters WHERE patient_id = ?').all(patientId) as Array<{ id: number }>;
    for (const e of encs) {
      sqlite.prepare('DELETE FROM observations WHERE encounter_id = ?').run(e.id);
      sqlite.prepare('DELETE FROM encounters WHERE id = ?').run(e.id);
    }
    sqlite.prepare('DELETE FROM patient_external_ids WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM patients WHERE id = ?').run(patientId);
  });

  it('reports health status with no PHI and required safety checks', () => {
    const health = getSystemHealth();
    expect(['HEALTHY', 'DEGRADED', 'CRITICAL']).toContain(health.status);
    const names = health.checks.map((c) => c.name);
    expect(names).toContain('primary_database');
    expect(names).toContain('doctor_key_custody');
    expect(names).toContain('backup_freshness');
    expect(JSON.stringify(health)).not.toContain(regNo);
  });

  it('deduplicates retried device deliveries instead of creating duplicate records', async () => {
    const first = await persistDeviceDocument('HL7_ORU', hl7);
    expect(first.success).toBe(true);
    expect(first.patientId).toBe(patientId);
    const second = await persistDeviceDocument('HL7_ORU', hl7);
    expect(second.success).toBe(true);
    expect(second.recordId).toBe(first.recordId);
    expect(second.summary).toContain('Duplicate delivery ignored');
    const rows = sqlite.prepare('SELECT id FROM device_imports WHERE patient_id = ?').all(patientId);
    expect(rows).toHaveLength(1);
  });
});
