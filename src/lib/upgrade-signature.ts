/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import crypto from 'crypto';

export function upgradeArtifactPayload(componentId: string, version: string): string {
  return `medscript-upgrade:v1:${componentId}:${version}`;
}

export function signUpgradeArtifact(componentId: string, version: string, key: string): string {
  if (!key || key.length < 16) throw new Error('UPGRADE_SIGNING_KEY_INVALID');
  return crypto
    .createHmac('sha256', key)
    .update(upgradeArtifactPayload(componentId, version))
    .digest('hex');
}

export function verifyUpgradeArtifact(
  componentId: string,
  version: string,
  signature: string,
  key: string
): boolean {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = signUpgradeArtifact(componentId, version, key);
  const a = Buffer.from(signature, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
