import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { readHostBoundKey } from './host-bound-keys';

const PHI_KEY_PATH = process.env.MEDSCRIPT_PHI_KEY_DEVICE_PATH || '/sdcard/MedScriptKeys/phi.key';

export const BASELINE_PHI_KEY_VERSION = 'v1';

function isHexKey(value: string): boolean {
  return /^[0-9a-fA-F]{64,}$/.test(value);
}

function validateVersion(version: string): void {
  if (!/^v[1-9]\d*$/.test(version)) throw new Error('EXTERNAL_PHI_KEY_VERSION_INVALID');
}

export function currentPhiKeyVersion(): string {
  const version = process.env.MEDSCRIPT_PHI_KEY_VERSION?.trim() || BASELINE_PHI_KEY_VERSION;
  validateVersion(version);
  return version;
}

function versionEnvSuffix(version: string): string {
  return version.toUpperCase();
}

function validatePath(): void {
  if (
    !PHI_KEY_PATH.startsWith('/sdcard/') ||
    PHI_KEY_PATH.includes('..') ||
    !/^\/sdcard\/[A-Za-z0-9_.\-\/]+$/.test(PHI_KEY_PATH)
  ) {
    throw new Error('EXTERNAL_PHI_KEY_PATH_INVALID');
  }
}

function findDevice(): string | null {
  if (process.env.MEDSCRIPT_KMS_DEVICE) return process.env.MEDSCRIPT_KMS_DEVICE.trim();
  let output: string;
  try {
    output = execFileSync('adb', ['devices'], { encoding: 'utf8', timeout: 5000 });
  } catch {
    return null;
  }
  const line = output.split('\n').find((entry) => /\tdevice\b/.test(entry));
  return line?.split('\t')[0]?.trim() || null;
}

function resolveDevice(): string {
  const serial = findDevice();
  if (!serial) throw new Error('EXTERNAL_PHI_KEY_DEVICE_UNAVAILABLE');
  return serial;
}

export function readPhiKey(): string {
  if (process.env.ENCRYPTION_MASTER_KEY && process.env.ENCRYPTION_MASTER_KEY.trim().length >= 16) {
    return process.env.ENCRYPTION_MASTER_KEY.trim();
  }
  if (process.env.MEDSCRIPT_PHI_KEY && process.env.MEDSCRIPT_PHI_KEY.trim().length >= 16) {
    return process.env.MEDSCRIPT_PHI_KEY.trim();
  }
  if (process.env.DATA_ENCRYPTION_KEY && process.env.DATA_ENCRYPTION_KEY.trim().length >= 16) {
    return process.env.DATA_ENCRYPTION_KEY.trim();
  }

  const serial = findDevice();
  if (serial) {
    validatePath();
    try {
      const value = execFileSync('adb', ['-s', serial, 'shell', 'cat', PHI_KEY_PATH], {
        encoding: 'utf8',
        timeout: 5000,
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (isHexKey(value)) return value;
      console.warn('[KMS] Attached device PHI key invalid; falling back to host-bound custody.');
    } catch {
      console.warn('[KMS] Attached device PHI key unavailable; falling back to host-bound custody.');
    }
  }

  const hostBoundKey = readHostBoundKey('phi');
  if (hostBoundKey) return hostBoundKey;
  throw new Error('EXTERNAL_PHI_KEY_DEVICE_UNAVAILABLE');
}

export function readPhiKeyVersion(version: string): string {
  validateVersion(version);
  if (version === currentPhiKeyVersion()) return readPhiKey();

  const suffix = versionEnvSuffix(version);
  const value =
    process.env[`ENCRYPTION_MASTER_KEY_${suffix}`]?.trim() ||
    process.env[`MEDSCRIPT_PHI_KEY_${suffix}`]?.trim() ||
    process.env[`DATA_ENCRYPTION_KEY_${suffix}`]?.trim();
  if (!value || value.length < 32 || !isHexKey(value)) {
    throw new Error('EXTERNAL_PHI_KEY_VERSION_UNAVAILABLE');
  }
  return value;
}

export function writePhiKey(key: string): void {
  if (!isHexKey(key)) throw new Error('EXTERNAL_PHI_KEY_INVALID');
  validatePath();
  const serial = resolveDevice();
  const directory = PHI_KEY_PATH.slice(0, PHI_KEY_PATH.lastIndexOf('/'));
  execFileSync('adb', ['-s', serial, 'shell', 'mkdir', '-p', directory], {
    encoding: 'utf8',
    timeout: 5000,
  });
  execFileSync('adb', ['-s', serial, 'shell', 'tee', PHI_KEY_PATH], {
    input: key,
    encoding: 'utf8',
    timeout: 5000,
    stdio: ['pipe', 'ignore', 'pipe'],
  });
  execFileSync('adb', ['-s', serial, 'shell', 'chmod', '600', PHI_KEY_PATH], {
    encoding: 'utf8',
    timeout: 5000,
  });
  const value = execFileSync('adb', ['-s', serial, 'shell', 'cat', PHI_KEY_PATH], {
    encoding: 'utf8',
    timeout: 5000,
  }).trim();
  if (value !== key) throw new Error('EXTERNAL_PHI_KEY_WRITE_FAILED');
}

export function generatePhiKey(): string {
  return crypto.randomBytes(32).toString('hex');
}
