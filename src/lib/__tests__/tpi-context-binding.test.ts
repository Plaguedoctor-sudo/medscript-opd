import { describe, expect, it } from 'vitest';
import {
  authorizeTwoPersonAction,
  consumeTwoPersonTicket,
  requestTwoPersonAction,
} from '@/lib/military-fips';

describe('TPI action-context binding', () => {
  it('refuses to execute a ticket for a different patient, drug or dose', () => {
    const { ticketId } = requestTwoPersonAction(
      601,
      'nurse',
      'STATE_ACTOR_MEDICATION',
      'context probe',
      { patientId: 701, drug: 'Fentanyl', dose: '100mcg' }
    );
    authorizeTwoPersonAction(ticketId, 602, 'doctor');

    expect(consumeTwoPersonTicket(ticketId, { patientId: 702, drug: 'Fentanyl', dose: '100mcg' })).toBe(false);
    expect(consumeTwoPersonTicket(ticketId, { patientId: 701, drug: 'Morphine', dose: '100mcg' })).toBe(false);
    expect(consumeTwoPersonTicket(ticketId, { patientId: 701, drug: 'Fentanyl', dose: '50mcg' })).toBe(false);
    expect(consumeTwoPersonTicket(ticketId, { patientId: 701, drug: 'Fentanyl', dose: '100mcg' })).toBe(true);
  });
});
