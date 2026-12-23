import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { readHostBoundKey } from './host-bound-keys';

const DEVICE_PATH = process.env.MEDSCRIPT_KMS_DEVICE_PATH || '/sdcard/MedScriptKeys/master.key';

function isHexKey(value: string): boolean {
  return /^[0-9a-fA-F]{64,}$/.test(value);
}

function validateDevicePath(): void {
  if (
    !DEVICE_PATH.startsWith('/sdcard/') ||
    DEVICE_PATH.includes('..') ||
    !/^\/sdcard\/[A-Za-z0-9_.\-\/]+$/.test(DEVICE_PATH)
  ) {
    throw new Error('EXTERNAL_KMS_PATH_INVALID');
  }
}

export function findKmsDeviceSerial(): string | null {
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

export function resolveKmsDeviceSerial(): string {
  const serial = findKmsDeviceSerial();
  if (!serial) throw new Error('EXTERNAL_KMS_DEVICE_UNAVAILABLE');
  return serial;
}

export function readExternalKey(): string {
  if (process.env.MEDSCRIPT_KMS_KEY && process.env.MEDSCRIPT_KMS_KEY.trim().length >= 16) {
    return process.env.MEDSCRIPT_KMS_KEY.trim();
  }

  const serial = findKmsDeviceSerial();
  if (serial) {
    validateDevicePath();
    try {
      const value = execFileSync('adb', ['-s', serial, 'shell', 'cat', DEVICE_PATH], {
        encoding: 'utf8',
        timeout: 5000,
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (isHexKey(value)) return value;
      console.warn('[KMS] Attached device key invalid; falling back to host-bound custody.');
    } catch {
      console.warn('[KMS] Attached device key unavailable; falling back to host-bound custody.');
    }
  }

  const hostBoundKey = readHostBoundKey('session');
  if (hostBoundKey) return hostBoundKey;
  throw new Error('EXTERNAL_KMS_DEVICE_UNAVAILABLE');
}

export function writeExternalKey(key: string): void {
  if (!isHexKey(key)) throw new Error('EXTERNAL_KMS_KEY_INVALID');
  validateDevicePath();
  const serial = resolveKmsDeviceSerial();
  const directory = DEVICE_PATH.slice(0, DEVICE_PATH.lastIndexOf('/'));
  execFileSync('adb', ['-s', serial, 'shell', 'mkdir', '-p', directory], {
    encoding: 'utf8',
    timeout: 5000,
  });
  execFileSync('adb', ['-s', serial, 'shell', 'tee', DEVICE_PATH], {
    input: key,
    encoding: 'utf8',
    timeout: 5000,
    stdio: ['pipe', 'ignore', 'pipe'],
  });
  execFileSync('adb', ['-s', serial, 'shell', 'chmod', '600', DEVICE_PATH], {
    encoding: 'utf8',
    timeout: 5000,
  });
  const verified = execFileSync('adb', ['-s', serial, 'shell', 'cat', DEVICE_PATH], {
    encoding: 'utf8',
    timeout: 5000,
  }).trim();
  if (verified !== key) throw new Error('EXTERNAL_KMS_WRITE_VERIFICATION_FAILED');
}

export function generateHexKey(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}
