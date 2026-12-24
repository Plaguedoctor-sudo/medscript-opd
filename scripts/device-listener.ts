#!/usr/bin/env tsx
/**
 * Plug-and-play TCP listener for clinical devices:
 *  - HL7 v2.x MLLP (default 127.0.0.1:2575)
 *  - ASTM E1381/E1394 (default 127.0.0.1:2576)
 *
 * Forwards parsed messages to the local MedScript /api/device-import endpoint,
 * which enforces shared-secret auth, IP allowlist, patient identity resolution,
 * sealed storage and audit logging. Never logs PHI.
 */
import net from 'net';
import { extractMllpMessages, buildMllpAck, extractAstmFrames, ASTM_ACK, ASTM_NAK } from '../src/lib/device-import/framing';

const host = process.env.MEDSCRIPT_LISTENER_HOST || '127.0.0.1';
const mllpPort = Number(process.env.MEDSCRIPT_MLLP_PORT || 2575);
const astmPort = Number(process.env.MEDSCRIPT_ASTM_PORT || 2576);
const token = process.env.MEDSCRIPT_DEVICE_IMPORT_TOKEN || '';
const appUrl = (process.env.MEDSCRIPT_APP_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

if (token.length < 16) {
  console.error('FATAL: MEDSCRIPT_DEVICE_IMPORT_TOKEN (>=16 chars) is required.');
  process.exit(1);
}
const isLoopback = ['127.0.0.1', '::1', 'localhost'].includes(host);
if (!isLoopback && process.env.MEDSCRIPT_ALLOW_LAN_LISTENER !== 'true') {
  console.error('FATAL: binding to a non-loopback interface requires MEDSCRIPT_ALLOW_LAN_LISTENER=true.');
  process.exit(1);
}

async function forward(format: 'HL7_ORU' | 'ASTM_E1394', payload: string): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(`${appUrl}/api/device-import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-medscript-device-token': token },
      body: JSON.stringify({ format, payload }),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await res.json().catch(() => ({}))) as { success?: boolean; patientId?: number; error?: string };
    if (res.ok && data.success) {
      return { ok: true, message: `stored patient #${data.patientId}` };
    }
    return { ok: false, message: data.error || `HTTP ${res.status}` };
  } catch (err) {
    return { ok: false, message: (err as Error).message };
  }
}

function createMllpServer(): net.Server {
  return net.createServer((socket) => {
    let buffer: Buffer = Buffer.alloc(0);
    socket.setTimeout(300_000);
    socket.on('timeout', () => socket.destroy());
    socket.on('data', async (chunk) => {
      buffer = Buffer.concat([buffer, chunk as Buffer]);
      const { messages, remainder } = extractMllpMessages(buffer);
      buffer = Buffer.from(remainder);
      for (const message of messages) {
        const result = await forward('HL7_ORU', message);
        console.log(`[MLLP ${new Date().toISOString()}] ${result.ok ? 'AA' : 'AE'}: ${result.message}`);
        socket.write(buildMllpAck(message, result.ok ? 'AA' : 'AE', result.ok ? undefined : result.message));
      }
    });
    socket.on('error', () => {});
  });
}

function createAstmServer(): net.Server {
  return net.createServer((socket) => {
    let buffer: Buffer = Buffer.alloc(0);
    let records: string[] = [];
    socket.setTimeout(300_000);
    socket.on('timeout', () => socket.destroy());
    socket.on('data', async (chunk) => {
      buffer = Buffer.concat([buffer, chunk as Buffer]);
      if (buffer.includes(0x05)) {
        socket.write(ASTM_ACK); // ENQ -> ACK
      }
      const { frames, remainder } = extractAstmFrames(buffer);
      buffer = Buffer.from(remainder);
      for (const frame of frames) {
        records.push(frame);
        if (/^L\|1\b/.test(frame) || /^L\|1\|/.test(frame)) {
          const payload = records.join('\r');
          records = [];
          const result = await forward('ASTM_E1394', payload);
          console.log(`[ASTM ${new Date().toISOString()}] ${result.ok ? 'ACK' : 'NAK'}: ${result.message}`);
          socket.write(result.ok ? ASTM_ACK : ASTM_NAK);
        }
      }
    });
    socket.on('error', () => {});
  });
}

const mllp = createMllpServer();
const astm = createAstmServer();
mllp.listen(mllpPort, host, () => console.log(`[device-listener] HL7 MLLP listening on ${host}:${mllpPort}`));
astm.listen(astmPort, host, () => console.log(`[device-listener] ASTM E1381 listening on ${host}:${astmPort}`));

function shutdown() {
  mllp.close(() => astm.close(() => process.exit(0)));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
