import { describe, it, expect } from 'vitest';
import { extractMllpMessages, buildMllpAck, extractAstmFrames } from '@/lib/device-import/framing';

describe('Device wire framing (MLLP & ASTM)', () => {
  it('extracts complete MLLP messages and retains partial frames', () => {
    const hl7 = 'MSH|^~\\&|DEV|CLINIC|MEDSCRIPT|CLINIC|20261224||ORU^R01|1|P|2.5\rPID|1||PAT-1';
    const partial = '\x0bMSH|^~\\&|DEV';
    const frame = Buffer.concat([Buffer.from([0x0b]), Buffer.from(hl7, 'utf8'), Buffer.from([0x1c, 0x0d])]);
    const parsed = extractMllpMessages(Buffer.concat([frame, Buffer.from(partial)]));
    expect(parsed.messages).toEqual([hl7]);
    expect(parsed.remainder.toString('utf8')).toBe(partial);
  });

  it('builds a valid MLLP ACK with matching control ID', () => {
    const hl7 = 'MSH|^~\\&|DEV|CLINIC|MEDSCRIPT|CLINIC|20261224||ORU^R01|CTRL-9|P|2.5';
    const ack = buildMllpAck(hl7, 'AA').toString('utf8');
    expect(ack.charCodeAt(0)).toBe(0x0b);
    expect(ack).toContain('MSA|AA|CTRL-9');
    expect(ack.charCodeAt(ack.length - 2)).toBe(0x1c);
    expect(ack.charCodeAt(ack.length - 1)).toBe(0x0d);
    const errAck = buildMllpAck(hl7, 'AE', 'unmatched patient').toString('utf8');
    expect(errAck).toContain('MSA|AE|CTRL-9|unmatched patient');
  });

  it('extracts ASTM frames with checksum and handles ENQ/split chunks', () => {
    const body = 'P|1|PAT-42||TEST^PATIENT';
    let sum = 0;
    for (let i = 0; i < body.length; i++) sum = (sum + body.charCodeAt(i)) & 0xffff;
    const checksum = sum.toString(16).toUpperCase().padStart(4, '0');
    const frame = Buffer.concat([Buffer.from([0x05, 0x02]), Buffer.from(body, 'utf8'), Buffer.from([0x03]), Buffer.from(checksum), Buffer.from([0x0d])]);
    const parsed = extractAstmFrames(frame);
    expect(parsed.enq).toBe(true);
    expect(parsed.frames).toEqual([body]);

    const split = extractAstmFrames(frame.subarray(0, 12));
    expect(split.frames).toEqual([]);
    const rest = extractAstmFrames(Buffer.concat([split.remainder, frame.subarray(12)]));
    expect(rest.frames).toEqual([body]);
  });
});
