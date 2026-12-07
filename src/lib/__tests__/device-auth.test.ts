import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { signDevicePayload, verifyDeviceSignature } from '@/lib/device-auth';

const key = 'device-key-0123456789abcdef0123456789abcdef';
const rawBody = JSON.stringify({ deviceId: 'DEV-01', heartRate: 88 });

describe('authenticated device telemetry', () => {
  it('requires a signed device identity for each payload', () => {
    const signature = signDevicePayload('DEV-01', rawBody, key);
    expect(verifyDeviceSignature('DEV-01', rawBody, signature, key)).toBe(true);
    expect(verifyDeviceSignature('DEV-02', rawBody, signature, key)).toBe(false);
    expect(verifyDeviceSignature('DEV-01', `${rawBody}x`, signature, key)).toBe(false);
    expect(verifyDeviceSignature('DEV-01', rawBody, '', key)).toBe(false);
    expect(verifyDeviceSignature('DEV-01', rawBody, signature, 'wrong-key-0123456789abcdef')).toBe(false);
  });

  it('enforces signatures in the ingest route and disables simulation', () => {
    const route = fs.readFileSync(path.join(process.cwd(), 'src/app/api/devices/telemetry/route.ts'), 'utf8');
    expect(route).toContain('verifyDeviceSignature(');
    expect(route).toContain('signed device identity required');
    const actions = fs.readFileSync(path.join(process.cwd(), 'src/app/ipd/device-actions.ts'), 'utf8');
    expect(actions).toContain('TELEMETRY_SIMULATION_DISABLED');
  });
});
