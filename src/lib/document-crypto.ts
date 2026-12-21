/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import { decryptPhi, encryptPhiV4 } from './crypto-storage';
import { currentPhiKeyVersion, readPhiKeyVersion } from './phi-kms';

export function isSealedPatientDocument(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith('enc:v4:');
}

export function sealPatientDocument(fileData: string, key?: string, version?: string): string {
  const activeVersion = version || currentPhiKeyVersion();
  return encryptPhiV4(fileData, key || readPhiKeyVersion(activeVersion), activeVersion);
}

export function openPatientDocument(value: string | null | undefined, key?: string): string {
  if (!value) return '';
  if (!isSealedPatientDocument(value)) return value;
  const activeVersion = value.split(':')[2] || currentPhiKeyVersion();
  return decryptPhi(value, key || readPhiKeyVersion(activeVersion));
}
