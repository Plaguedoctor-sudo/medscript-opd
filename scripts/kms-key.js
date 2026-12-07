'use strict';

const { execFileSync } = require('child_process');

const DEVICE_PATH = process.env.MEDSCRIPT_KMS_DEVICE_PATH || '/sdcard/MedScriptKeys/master.key';

function isHexKey(value) {
  return /^[0-9a-fA-F]{16,}$/.test(value);
}

function resolveDevice() {
  if (process.env.MEDSCRIPT_KMS_DEVICE) return process.env.MEDSCRIPT_KMS_DEVICE.trim();
  const output = execFileSync('adb', ['devices'], { encoding: 'utf8', timeout: 5000 });
  const line = output.split('\n').find((entry) => /\tdevice\b/.test(entry));
  const serial = line && line.split('\t')[0].trim();
  if (!serial) throw new Error('EXTERNAL_KMS_DEVICE_UNAVAILABLE');
  return serial;
}

function readKmsKey() {
  if (process.env.MEDSCRIPT_KMS_KEY && process.env.MEDSCRIPT_KMS_KEY.trim().length >= 16) {
    return process.env.MEDSCRIPT_KMS_KEY.trim();
  }
  if (!DEVICE_PATH.startsWith('/sdcard/') || /[;&|`$<>]/.test(DEVICE_PATH)) {
    throw new Error('EXTERNAL_KMS_PATH_INVALID');
  }
  const serial = resolveDevice();
  const value = execFileSync('adb', ['-s', serial, 'shell', 'cat', DEVICE_PATH], {
    encoding: 'utf8',
    timeout: 5000,
  }).trim();
  if (!isHexKey(value)) throw new Error('EXTERNAL_KMS_KEY_INVALID');
  return value;
}

module.exports = { readKmsKey, resolveDevice, DEVICE_PATH };
