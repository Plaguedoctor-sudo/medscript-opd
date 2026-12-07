import crypto from 'crypto';
import { execFileSync } from 'child_process';

const DEVICE_PATH = process.env.MEDSCRIPT_KMS_DEVICE_PATH || '/sdcard/MedScriptKeys/master.key';

function isHexKey(value: string): boolean {
  return /^[0-9a-fA-F]{16,}$/.test(value);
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

export function resolveKmsDeviceSerial(): string {
  if (process.env.MEDSCRIPT_KMS_DEVICE) return process.env.MEDSCRIPT_KMS_DEVICE.trim();
  const output = execFileSync('adb', ['devices'], { encoding: 'utf8', timeout: 5000 });
  const line = output.split('\n').find((entry) => /\tdevice\b/.test(entry));
  const serial = line?.split('\t')[0]?.trim();
  if (!serial) throw new Error('EXTERNAL_KMS_DEVICE_UNAVAILABLE');
  return serial;
}

export function readExternalKey(): string {
  if (process.env.MEDSCRIPT_KMS_KEY && process.env.MEDSCRIPT_KMS_KEY.trim().length >= 16) {
    return process.env.MEDSCRIPT_KMS_KEY.trim();
  }

  validateDevicePath();
  const serial = resolveKmsDeviceSerial();
  const value = execFileSync('adb', ['-s', serial, 'shell', 'cat', DEVICE_PATH], {
    encoding: 'utf8',
    timeout: 5000,
  }).trim();
  if (!isHexKey(value)) throw new Error('EXTERNAL_KMS_KEY_INVALID');
  return value;
}

export function writeExternalKey(key: string): void {
  if (!isHexKey(key)) throw new Error('EXTERNAL_KMS_KEY_INVALID');
  validateDevicePath();
  const serial = resolveKmsDeviceSerial();
  const directory = DEVICE_PATH.slice(0, DEVICE_PATH.lastIndexOf('/'));
  const command = `mkdir -p ${directory} && printf '%s' ${key} > ${DEVICE_PATH} && chmod 600 ${DEVICE_PATH}`;
  execFileSync('adb', ['-s', serial, 'shell', command], { encoding: 'utf8', timeout: 5000 });
  const verified = execFileSync('adb', ['-s', serial, 'shell', 'cat', DEVICE_PATH], {
    encoding: 'utf8',
    timeout: 5000,
  }).trim();
  if (verified !== key) throw new Error('EXTERNAL_KMS_WRITE_VERIFICATION_FAILED');
}

export function generateHexKey(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}
