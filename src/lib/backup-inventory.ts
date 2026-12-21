/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  decryptBufferAesGcm,
  encryptBufferAesGcm,
} from './crypto-storage';

const SQLITE_HEADER = Buffer.from('SQLite format 3\0');

export interface BackupClassification {
  file: string;
  plaintextDatabase: boolean;
  encrypted: boolean;
}

export function classifyBackups(directory: string): BackupClassification[] {
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const file = path.join(directory, entry.name);
      const descriptor = fs.openSync(file, 'r');
      const header = Buffer.alloc(16);
      try {
        fs.readSync(descriptor, header, 0, 16, 0);
      } finally {
        fs.closeSync(descriptor);
      }
      const plaintextDatabase = header.equals(SQLITE_HEADER);
      const encrypted = entry.name.endsWith('.enc') || entry.name.endsWith('.gcm');
      return { file, plaintextDatabase, encrypted };
    });
}

export function shredFile(file: string): void {
  const size = fs.statSync(file).size;
  const descriptor = fs.openSync(file, 'r+');
  try {
    for (const pass of [null, 0xff, 0x00]) {
      const chunkSize = Math.min(size, 64 * 1024);
      const chunk = pass === null ? crypto.randomBytes(chunkSize) : Buffer.alloc(chunkSize, pass);
      let offset = 0;
      while (offset < size) {
        const written = Math.min(chunk.length, size - offset);
        fs.writeSync(descriptor, chunk, 0, written, offset);
        offset += written;
      }
      fs.fsyncSync(descriptor);
    }
  } finally {
    fs.closeSync(descriptor);
  }
  fs.unlinkSync(file);
}

export interface BackupEncryptionResult {
  encrypted: number;
  shredded: number;
  verified: number;
}

export function encryptPlaintextBackups(
  directory: string,
  passphrase: string
): BackupEncryptionResult {
  if (!passphrase || passphrase.length < 16) throw new Error('BACKUP_PASSPHRASE_INVALID');
  const result: BackupEncryptionResult = { encrypted: 0, shredded: 0, verified: 0 };
  for (const { file, plaintextDatabase } of classifyBackups(directory)) {
    if (!plaintextDatabase) continue;
    const encrypted = encryptBufferAesGcm(fs.readFileSync(file), passphrase);
    const target = `${file}.enc`;
    fs.writeFileSync(target, encrypted, { mode: 0o600 });
    if (!decryptBufferAesGcm(fs.readFileSync(target), passphrase).equals(fs.readFileSync(file))) {
      fs.unlinkSync(target);
      throw new Error(`Backup encryption verification failed for ${file}`);
    }
    result.verified += 1;
    shredFile(file);
    result.shredded += 1;
    result.encrypted += 1;
  }
  return result;
}

export function backupIntegrityHash(directory: string): string {
  const hash = crypto.createHash('sha256');
  for (const { file } of classifyBackups(directory).sort((a, b) => a.file.localeCompare(b.file))) {
    hash.update(path.basename(file));
    hash.update(fs.readFileSync(file));
  }
  return hash.digest('hex');
}
