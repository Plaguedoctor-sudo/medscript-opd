import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { medicalDevices } from '@/db/schema';
import { eq } from 'drizzle-orm';
import {
  ingestDeviceTelemetryAction,
} from '@/app/ipd/device-actions';
import { parseHl7Pcd01Telemetry } from '@/lib/device-telemetry-engine';
import { parseSessionToken, SESSION_COOKIE_NAME, canDo, safeCompare } from '@/lib/auth';
import { getDeviceIngestSecret } from '@/lib/key-domains';
import { logAuditEvent } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limiter';
import { verifyDeviceSignature } from '@/lib/device-auth';

/**
 * Standard Medical Device Telemetry Ingest API Route
 * Accepts JSON or HL7 PCD-01 formatted telemetry from bedside monitors, ventilators, and pumps.
 * 
 * Headers:
 *   Content-Type: application/json OR text/plain (HL7)
 *   X-Device-Id: DEV-ICU-MON-01 (or inside JSON body)
 *   X-Device-Secret: authorization key (or Authorization: Bearer <secret>)
 */
export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate Request:
    // Option A: Active staff session with 'device:telemetry' or 'device:manage'
    // Option B: Valid machine-to-machine Pre-Shared Key via X-Device-Secret or Bearer token
    const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const clientIp = await getClientIp();
    const parsedSession = parseSessionToken(sessionCookie, clientIp);
    const hasSessionAuth = parsedSession.valid && canDo(parsedSession.role, 'device:telemetry');

    const headerSecret = req.headers.get('x-device-secret') || '';
    const authHeader = req.headers.get('authorization') || '';
    const bearerSecret = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const candidateSecret = (headerSecret || bearerSecret).trim();

    const expectedGlobalSecret = getDeviceIngestSecret();
    const hasGlobalSecretAuth = candidateSecret ? safeCompare(candidateSecret, expectedGlobalSecret) : false;

    // Enforce Zero-Trust Pre-Parse Authentication before buffering/parsing body
    if (!hasSessionAuth && !candidateSecret) {
      await logAuditEvent({
        action: 'SECURITY_ALERT_TRIGGERED',
        actorRole: 'ANONYMOUS',
        details: 'Rejected unauthenticated telemetry submission attempt: missing secret header or session',
        status: 'FAILURE',
      });
      return NextResponse.json(
        { error: 'Unauthorized: Valid X-Device-Secret, Bearer token, or clinical session required.' },
        { status: 401 }
      );
    }

    const contentType = req.headers.get('content-type') || '';
    const headerDeviceId = req.headers.get('x-device-id');

    let payload: { deviceId?: string; [key: string]: unknown } = {};

    const rawBody = await req.text();
    if (contentType.includes('text/plain') || contentType.includes('application/hl7-v2')) {
      const parsed = parseHl7Pcd01Telemetry(rawBody);
      payload = {
        ...parsed,
        deviceId: headerDeviceId || 'DEV-HL7-INGEST',
        rawPayload: rawBody,
      };
    } else {
      try {
        payload = JSON.parse(rawBody || '{}');
      } catch {
        return NextResponse.json(
          { error: 'Invalid JSON telemetry payload' },
          { status: 400 }
        );
      }
      if (!payload.deviceId && headerDeviceId) {
        payload.deviceId = headerDeviceId;
      }
    }

    if (!hasSessionAuth) {
      const signature = req.headers.get('x-device-signature') || '';
      if (!verifyDeviceSignature(String(payload.deviceId || ''), rawBody, signature)) {
        await logAuditEvent({
          action: 'SECURITY_ALERT_TRIGGERED',
          actorRole: 'ANONYMOUS',
          details: `Rejected telemetry submission without a valid signed device identity: ${payload.deviceId || 'unknown'}`,
          status: 'FAILURE',
        });
        return NextResponse.json(
          { error: 'Unauthorized: signed device identity required.' },
          { status: 401 }
        );
      }
    }

    if (!payload.deviceId) {
      return NextResponse.json(
        { error: 'Missing deviceId parameter in payload or X-Device-Id header' },
        { status: 400 }
      );
    }

    // Verify device exists in authoritative inventory
    const device = await db.query.medicalDevices.findFirst({
      where: eq(medicalDevices.deviceId, payload.deviceId),
    });

    if (!device) {
      await logAuditEvent({
        action: 'SECURITY_ALERT_TRIGGERED',
        actorRole: 'ANONYMOUS',
        details: `Telemetry ingest rejected for unregistered device identifier: ${payload.deviceId}`,
        status: 'FAILURE',
      });
      // Uniform 401 prevents attackers from enumerating valid device IDs
      return NextResponse.json(
        { error: 'Unauthorized: Invalid credentials or device not registered.' },
        { status: 401 }
      );
    }

    // Check device-specific pre-shared key if configured in device config
    let hasDeviceSpecificAuth = false;
    if (device.config && candidateSecret) {
      try {
        const conf = JSON.parse(device.config);
        if (conf.deviceSecret && typeof conf.deviceSecret === 'string') {
          hasDeviceSpecificAuth = safeCompare(candidateSecret, conf.deviceSecret);
        }
      } catch {}
    }

    if (!hasSessionAuth && !hasGlobalSecretAuth && !hasDeviceSpecificAuth) {
      await logAuditEvent({
        action: 'SECURITY_ALERT_TRIGGERED',
        actorRole: 'ANONYMOUS',
        details: `Unauthorized telemetry injection attempt blocked for device ${payload.deviceId}: invalid credentials`,
        status: 'FAILURE',
      });
      return NextResponse.json(
        { error: 'Unauthorized: Invalid credentials or device not registered.' },
        { status: 401 }
      );
    }

    const signature = req.headers.get('x-device-signature') || '';
    const result = await ingestDeviceTelemetryAction({
      ...payload,
      deviceId: String(payload.deviceId || ''),
      deviceSecret: candidateSecret || undefined,
      deviceSignature: signature || undefined,
      signedRawBody: rawBody,
    });

    return NextResponse.json({
      status: 'SUCCESS',
      deviceId: payload.deviceId,
      recordedAt: new Date().toISOString(),
      news2Score: result.news2.score,
      riskLevel: result.news2.riskLevel,
      alertCount: result.alerts.length,
      alerts: result.alerts,
    });
  } catch (error) {
    console.error('Device telemetry ingest error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to ingest device telemetry' },
      { status: 500 }
    );
  }
}
