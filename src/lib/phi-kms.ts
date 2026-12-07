import crypto from 'crypto';
import { execFileSync } from 'child_process';

const PHI_KEY_PATH = process.env.MEDSCRIPT_PHI_KEY_DEVICE_PATH || '/sdcard/MedScriptKeys/phi.key';

export const BASELINE_PHI_KEY_VERSION = 'v1';

function isHexKey(value: string): boolean {
  return /^[0-9a-fA-F]{16,}$/.test(value);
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

function resolveDevice(): string {
  if (process.env.MEDSCRIPT_KMS_DEVICE) return process.env.MEDSCRIPT_KMS_DEVICE.trim();
  const output = execFileSync('adb', ['devices'], { encoding: 'utf8', timeout: 5000 });
  const line = output.split('\n').find((entry) => /\tdevice\b/.test(entry));
  const serial = line?.split('\t')[0]?.trim();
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
  validatePath();
  const serial = resolveDevice();
  const value = execFileSync('adb', ['-s', serial, 'shell', 'cat', PHI_KEY_PATH], {
    encoding: 'utf8',
    timeout: 5000,
  }).trim();
  if (!isHexKey(value)) throw new Error('EXTERNAL_PHI_KEY_INVALID');
  return value;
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
  const command = `mkdir -p ${directory} && printf '%s' ${key} > ${PHI_KEY_PATH} && chmod 600 ${PHI_KEY_PATH}`;
  execFileSync('adb', ['-s', serial, 'shell', command], { encoding: 'utf8', timeout: 5000 });
  const value = execFileSync('adb', ['-s', serial, 'shell', 'cat', PHI_KEY_PATH], {
    encoding: 'utf8',
    timeout: 5000,
  }).trim();
  if (value !== key) throw new Error('EXTERNAL_PHI_KEY_WRITE_FAILED');
}

export function generatePhiKey(): string {
  return crypto.randomBytes(32).toString('hex');
}
