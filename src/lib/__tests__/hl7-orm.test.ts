import { describe, it, expect, afterAll } from 'vitest';
import { sqlite } from '@/db';
import { buildHl7OrmOrder } from '@/lib/device-import/hl7-orm';
import { wrapMllp, extractMllpMessages } from '@/lib/device-import/framing';
import { approveConceptMapping } from '@/lib/terminology/concepts';

const system = 'http://loinc.org';
const code = 'TEST-ORM-718-7';

afterAll(() => {
  sqlite.prepare('DELETE FROM concept_mappings WHERE system = ? AND local_key = ?').run(system, 'Hemoglobin');
});

describe('Outbound HL7 ORM^O01 lab orders', () => {
  it('builds valid MSH/PID/ORC/OBR segments and MLLP framing', async () => {
    await approveConceptMapping({
      localType: 'lab_test', localKey: 'Hemoglobin', system, code, display: 'Hemoglobin',
      approvedBy: 'Dr. Test Clinician',
    });
    const msg = buildHl7OrmOrder({
      orderId: 'ORD-100',
      patientId: 7,
      regNo: 'PAT-7',
      patientName: 'Test|Patient',
      testNames: ['Hemoglobin', 'Glucose | Random'],
      priority: 'S',
    });
    const lines = msg.trim().split(/\r/);
    expect(lines[0]).toContain('MSH|^~\\&|MEDSCRIPT|CLINIC|LIS|CLINIC');
    expect(lines[0]).toContain('ORM^O01|ORD-100');
    expect(lines[1]).toContain('PAT-7^^^CLINIC^MR');
    expect(lines[1]).not.toContain('Test|Patient');
    expect(lines[2]).toContain('ORC|NW|ORD-100');
    expect(lines[2]).toContain('|S|');
    expect(lines[3]).toContain(`${code}^Hemoglobin^${system}`);
    expect(lines[4]).toContain('^^Glucose   Random');

    const parsed = extractMllpMessages(wrapMllp(msg));
    expect(parsed.messages).toEqual([msg.trim()]);
  });
});
