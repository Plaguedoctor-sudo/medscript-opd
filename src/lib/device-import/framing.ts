/** Wire-level framing for HL7 MLLP (minimal lower layer protocol) and ASTM E1381. */

const MLLP_START = 0x0b;
const MLLP_END = 0x1c;
const MLLP_CR = 0x0d;
const STX = 0x02;
const ETX = 0x03;
const EOT = 0x04;
const ENQ = 0x05;
const ACK = 0x06;
const NAK = 0x15;

export interface MllpParseResult {
  messages: string[];
  remainder: Buffer;
}

export function extractMllpMessages(buffer: Buffer): MllpParseResult {
  const messages: string[] = [];
  let searchFrom = 0;
  while (searchFrom < buffer.length) {
    const start = buffer.indexOf(MLLP_START, searchFrom);
    if (start === -1) break;
    const end = buffer.indexOf(Buffer.from([MLLP_END, MLLP_CR]), start + 1);
    if (end === -1) break;
    messages.push(buffer.subarray(start + 1, end).toString('utf8').trim());
    searchFrom = end + 2;
  }
  const lastStart = buffer.lastIndexOf(MLLP_START);
  const remainder = lastStart >= searchFrom ? buffer.subarray(lastStart) : Buffer.alloc(0);
  return { messages: messages.filter(Boolean), remainder };
}

export function wrapMllp(message: string): Buffer {
  return Buffer.concat([Buffer.from([MLLP_START]), Buffer.from(message, 'utf8'), Buffer.from([MLLP_END, MLLP_CR])]);
}

export function buildMllpAck(message: string, code: 'AA' | 'AE' | 'AR' = 'AA', errorText?: string): Buffer {
  const lines = message.trim().split(/\r\n|\r|\n/).filter(Boolean);
  const msh = lines.find((l) => l.startsWith('MSH')) || '';
  const sep = msh[3] || '|';
  const fields = msh.split(sep);
  const sendingApp = fields[2] || 'DEVICE';
  const sendingFacility = fields[3] || '';
  const controlId = fields[9] || '';
  const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const ackMsh = ['MSH', sep, 'MEDSCRIPT', '', sendingApp, sendingFacility, ts, '', 'ACK', controlId, 'P', '2.5'].join(sep);
  const msa = code === 'AA'
    ? ['MSA', code, controlId].join(sep)
    : ['MSA', code, controlId, (errorText || 'Import rejected').replace(/[|\r\n]/g, ' ').slice(0, 200)].join(sep);
  return Buffer.concat([Buffer.from([MLLP_START]), Buffer.from(`${ackMsh}\r${msa}\r`, 'utf8'), Buffer.from([MLLP_END, MLLP_CR])]);
}

export interface AstmParseResult {
  frames: string[];
  remainder: Buffer;
  enq: boolean;
  eot: boolean;
}

/**
 * ASTM E1381 frame decoder: ENQ handshake, STX..ETX[checksum]CR frames.
 * The optional 4-hex-digit frame checksum is verified when present.
 */
export function extractAstmFrames(buffer: Buffer): AstmParseResult {
  const frames: string[] = [];
  let enq = false;
  let eot = false;
  let cursor = 0;
  let lastFrameEnd = -1;
  while (cursor < buffer.length) {
    const byte = buffer[cursor];
    if (byte === ENQ) { enq = true; cursor++; continue; }
    if (byte === EOT) { eot = true; cursor++; continue; }
    if (byte === ACK || byte === NAK) { cursor++; continue; }
    if (byte === STX || byte === 0x0d || byte === 0x0a || byte === 0x00) { cursor++; continue; }
    if (byte !== ETX) {
      // Ignore stray frame bytes until next control character
      cursor++;
      continue;
    }
    const start = buffer.lastIndexOf(STX, cursor - 1);
    if (start === -1 || start < cursor - 40960) { cursor++; continue; }
    const body = buffer.subarray(start + 1, cursor).toString('utf8').replace(/[\r\n]/g, '');
    // Optional 4 hex checksum after ETX followed by CR
    let next = cursor + 1;
    const checksumCandidate = buffer.subarray(next, next + 4).toString('ascii');
    if (/^[0-9A-Fa-f]{4}$/.test(checksumCandidate) && buffer[next + 4] === 0x0d) {
      let sum = 0;
      for (let i = 0; i < body.length; i++) sum = (sum + body.charCodeAt(i)) & 0xffff;
      if (sum.toString(16).toUpperCase().padStart(4, '0') !== checksumCandidate.toUpperCase()) {
        // Frame checksum invalid; skip frame (caller will NAK)
        cursor = next + 5;
        lastFrameEnd = cursor - 1;
        continue;
      }
      next += 5;
    }
    if (body.trim()) frames.push(body.trim());
    cursor = next;
    lastFrameEnd = cursor - 1;
  }
  const lastStx = buffer.lastIndexOf(STX);
  const remainder = lastStx > lastFrameEnd ? buffer.subarray(lastStx) : Buffer.alloc(0);
  return { frames, remainder, enq, eot };
}

export const ASTM_ACK = Buffer.from([ACK]);
export const ASTM_NAK = Buffer.from([NAK]);
