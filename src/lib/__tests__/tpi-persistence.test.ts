import { describe, expect, it } from 'vitest';
import { sqlite } from '@/db';
import {
  authorizeTwoPersonAction,
  consumeTwoPersonTicket,
  requestTwoPersonAction,
} from '@/lib/military-fips';

describe('persisted two-person integrity tickets', () => {
  it('stores tickets durably and consumes them atomically', () => {
    const { ticketId } = requestTwoPersonAction(501, 'nurse', 'EMERGENCY_LOCKDOWN', 'persistence probe');
    const stored = sqlite
      .prepare('SELECT authorized, expires_at FROM two_person_tickets WHERE ticket_id = ?')
      .get(ticketId) as { authorized: number; expires_at: number } | undefined;
    expect(stored).toBeDefined();
    expect(stored?.authorized).toBe(0);

    expect(authorizeTwoPersonAction(ticketId, 501, 'doctor').success).toBe(false);
    expect(authorizeTwoPersonAction(ticketId, 502, 'doctor').success).toBe(true);
    expect(consumeTwoPersonTicket(ticketId)).toBe(true);
    expect(consumeTwoPersonTicket(ticketId)).toBe(false);
    expect(
      sqlite.prepare('SELECT COUNT(*) AS c FROM two_person_tickets WHERE ticket_id = ?').get(ticketId)
    ).toEqual({ c: 0 });
  });

  it('expires tickets based on the persisted deadline', () => {
    const { ticketId } = requestTwoPersonAction(503, 'nurse', 'EXPORT_PHI_DATABASE', 'expiry probe');
    authorizeTwoPersonAction(ticketId, 504, 'admin_doctor');
    sqlite.prepare('UPDATE two_person_tickets SET expires_at = ? WHERE ticket_id = ?').run(1, ticketId);
    expect(consumeTwoPersonTicket(ticketId)).toBe(false);
    expect(
      sqlite.prepare('SELECT COUNT(*) AS c FROM two_person_tickets WHERE ticket_id = ?').get(ticketId)
    ).toEqual({ c: 0 });
  });
});
