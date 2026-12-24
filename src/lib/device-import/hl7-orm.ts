/** HL7 v2.x ORM^O01 lab order builder (outbound to LIS / analyzer). */
import { getCodingsForLocalTerm } from '@/lib/terminology/concepts';

export interface LabOrderInput {
  orderId: string;
  patientId: number;
  regNo?: string | null;
  patientName?: string | null;
  patientGender?: string | null;
  patientBirthDate?: string | null;
  testNames: string[];
  priority?: 'R' | 'S'; // HL7 ORC-7: R=Routine, S=Stat
}

const TS_FORMAT = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);

function escapeHl7(value: string): string {
  return value.replace(/[|\\^&~]/g, ' ').replace(/\r?\n/g, ' ').trim();
}

export function buildHl7OrmOrder(order: LabOrderInput): string {
  const orderId = escapeHl7(order.orderId);
  const regNo = escapeHl7(order.regNo || `PAT-${order.patientId}`);
  const nameParts = escapeHl7(order.patientName || 'Unknown').split(/\s+/);
  const family = nameParts.pop() || 'Unknown';
  const given = nameParts.join(' ') || 'Patient';
  const gender = (order.patientGender || 'U').slice(0, 1).toUpperCase();
  const ts = TS_FORMAT();
  const sep = '|';
  const lines = [
    ['MSH', '^~\\&', 'MEDSCRIPT', 'CLINIC', 'LIS', 'CLINIC', ts, '', 'ORM^O01', orderId, 'P', '2.5'].join(sep),
    ['PID', '1', '', `${regNo}^^^CLINIC^MR`, '', `${family}^${given}`, order.patientBirthDate || '', gender].join(sep),
    ['ORC', 'NW', orderId, '', '', '', '', order.priority || 'R', '', ts].join(sep),
  ];
  order.testNames.forEach((name, idx) => {
    const clean = escapeHl7(name);
    const coding = getCodingsForLocalTerm('lab_test', clean)[0];
    const codeField = coding
      ? `${coding.code}^${escapeHl7(coding.display)}^${coding.system}`
      : `^^${clean}`;
    lines.push(['OBR', String(idx + 1), orderId, '', codeField, '', ts].join(sep));
  });
  return lines.join('\r') + '\r';
}
