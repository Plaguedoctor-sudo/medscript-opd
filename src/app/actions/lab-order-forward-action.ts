'use server';

/**
 * Outbound HL7 v2.x ORM^O01 lab order forwarding to a configured local LIS.
 * Fail closed: requires explicit host allowlist and MLLP ACK (MSA|AA).
 */
import net from 'net';
import { requirePermission } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { buildHl7OrmOrder, type LabOrderInput } from '@/lib/device-import/hl7-orm';
import { wrapMllp, extractMllpMessages } from '@/lib/device-import/framing';

export interface LabOrderForwardResult {
  success: boolean;
  ack?: string;
  error?: string;
}

export async function forwardLabOrderToLisAction(order: LabOrderInput): Promise<LabOrderForwardResult> {
  await requirePermission('lab:order');
  const host = (process.env.MEDSCRIPT_LIS_HOST || '').trim();
  const port = Number(process.env.MEDSCRIPT_LIS_PORT || 2577);
  const allowed = (process.env.MEDSCRIPT_LIS_ALLOWED_HOSTS || '127.0.0.1,::1')
    .split(',').map((s) => s.trim()).filter(Boolean);
  if (!host || !allowed.includes(host) || !Number.isSafeInteger(port) || port <= 0 || port > 65535) {
    return { success: false, error: 'LIS host not configured or not in allowlist' };
  }
  if (!order.orderId?.trim() || !order.patientId || !order.testNames?.length) {
    return { success: false, error: 'orderId, patientId and testNames are required' };
  }

  const message = buildHl7OrmOrder(order);
  return new Promise<LabOrderForwardResult>((resolve) => {
    const socket = net.connect({ host, port });
    let buffer = Buffer.alloc(0);
    let settled = false;
    const finish = async (result: LabOrderForwardResult) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      await logAuditEvent({
        action: 'HL7_ORDER_FORWARDED',
        actorRole: 'SYSTEM',
        details: `HL7 ORM^O01 order ${order.orderId} for patient #${order.patientId} to ${host}:${port}: ${result.success ? 'AA' : result.error}`,
        status: result.success ? 'SUCCESS' : 'FAILURE',
      });
      resolve(result);
    };
    socket.setTimeout(5000);
    socket.on('timeout', () => void finish({ success: false, error: 'LIS ACK timeout' }));
    socket.on('error', (err) => void finish({ success: false, error: err.message }));
    socket.on('connect', () => socket.write(wrapMllp(message)));
    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      const { messages } = extractMllpMessages(buffer);
      for (const ack of messages) {
        const msa = ack.split(/\r?\n/).find((l) => l.startsWith('MSA|'));
        if (msa?.startsWith('MSA|AA|')) void finish({ success: true, ack: msa });
        else if (msa) void finish({ success: false, error: msa.slice(0, 160) });
      }
    });
  });
}
