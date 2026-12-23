/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 * External doctor signing-key custody store. Private keys never live in SQLite.
 */
import fs from 'fs';
import path from 'path';

const APPLIANCE_KEY_DIR = '/sdcard/MedScriptKeys/doctor-keys';

export function doctorKeyDirectory(): string {
  const configured = process.env.MEDSCRIPT_DOCTOR_KEY_DIR?.trim();
  let directory: string;
  if (configured) {
    directory = path.resolve(configured);
  } else if (process.env.NODE_ENV === 'test') {
    directory = path.resolve(process.cwd(), '.staging', 'doctor-keys');
  } else if (fs.existsSync('/sdcard/MedScriptKeys')) {
    directory = APPLIANCE_KEY_DIR;
  } else {
    directory = path.resolve(process.cwd(), 'security', 'doctor-keys');
  }
  if (/[;&|`$<>]/.test(directory)) throw new Error('DOCTOR_KEY_DIR_INVALID');
  return directory;
}

function keyPath(doctorUserId: number): string {
  if (!Number.isSafeInteger(doctorUserId) || doctorUserId <= 0) {
    throw new Error('DOCTOR_KEY_USER_ID_INVALID');
  }
  return path.join(doctorKeyDirectory(), `doctor-${doctorUserId}.key`);
}

function ensureDirectory(): void {
  const directory = doctorKeyDirectory();
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  fs.chmodSync(directory, 0o700);
}

export function hasExternalDoctorKey(doctorUserId: number): boolean {
  return fs.existsSync(keyPath(doctorUserId));
}

export function readDoctorPrivateKey(doctorUserId: number): string | null {
  const file = keyPath(doctorUserId);
  if (!fs.existsSync(file)) return null;
  const value = fs.readFileSync(file, 'utf8').trim();
  if (!value.startsWith('-----BEGIN PRIVATE KEY-----')) {
    throw new Error('DOCTOR_KEY_STORE_CORRUPT');
  }
  return value;
}

export function writeDoctorPrivateKey(doctorUserId: number, privateKeyPem: string): void {
  if (!privateKeyPem.startsWith('-----BEGIN PRIVATE KEY-----')) {
    throw new Error('DOCTOR_KEY_PRIVATE_PEM_INVALID');
  }
  ensureDirectory();
  const file = keyPath(doctorUserId);
  fs.writeFileSync(file, privateKeyPem, { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}

export function deleteDoctorPrivateKey(doctorUserId: number): void {
  const file = keyPath(doctorUserId);
  if (fs.existsSync(file)) fs.unlinkSync(file);
}
