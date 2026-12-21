import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const source = fs.readFileSync(
  path.join(process.cwd(), 'src/app/actions/state-actor-actions.ts'),
  'utf8'
);

describe('real TPI medication execution', () => {
  it('writes a dispensation record instead of returning success alone', () => {
    expect(source).toContain('insert(prescriptionDispensations)');
    expect(source).toContain('itemsJson: items');
    expect(source).toContain('MEDICATION_DISPENSED_PHARMACY');
    expect(source).toContain('consumeTwoPersonTicket(ticketId, { patientId, drug: drugName, dose })');
    expect(source).not.toMatch(/consumeTwoPersonTicket\(ticketId\);\s*\n\s*return \{ success: true \}/);
  });
});
