/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 */
import crypto from 'crypto';
import { sqlite } from '@/db';

export function deviceKey(deviceId: string): string | null {
  const raw = process.env.MEDSCRIPT_DEVICE_KEYS;
  if (raw) {
    try {
      const map = JSON.parse(raw) as Record<string, string>;
      if (map[deviceId]?.trim()) return map[deviceId].trim();
    } catch {}
  }

  try {
    const row = sqlite
      .prepare('SELECT config FROM medical_devices WHERE device_id = ? LIMIT 1')
      .get(deviceId) as { config?: string | null } | undefined;
    if (row?.config) {
      const conf = JSON.parse(row.config) as { deviceSecret?: string };
      if (typeof conf.deviceSecret === 'string' && conf.deviceSecret.trim().length > 0) {
        return conf.deviceSecret.trim();
      }
    }
  } catch {}

  return process.env.DEVICE_INGEST_SECRET?.trim() || null;
}

export function signDevicePayload(deviceId: string, rawBody: string, key: string): string {
  return crypto.createHmac('sha256', key).update(`${deviceId}|${rawBody}`).digest('hex');
}

export function verifyDeviceSignature(
  deviceId: string,
  rawBody: string,
  signature: string,
  key?: string | null
): boolean {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const secret = key || deviceKey(deviceId);
  if (!secret) return false;
  const expected = signDevicePayload(deviceId, rawBody, secret);
  const a = Buffer.from(signature, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
