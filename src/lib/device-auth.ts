/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import crypto from 'crypto';

export function deviceKey(deviceId: string): string | null {
  const raw = process.env.MEDSCRIPT_DEVICE_KEYS;
  if (!raw) return process.env.DEVICE_INGEST_SECRET?.trim() || null;
  try {
    const map = JSON.parse(raw) as Record<string, string>;
    return map[deviceId]?.trim() || null;
  } catch {
    return null;
  }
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
