/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import fs from 'fs';
import path from 'path';
import { shredFile } from './backup-inventory';

export const DEFAULT_RETENTION_DAYS = 30;

export function expiredBackups(
  directory: string,
  now = Date.now(),
  retentionDays = DEFAULT_RETENTION_DAYS
): string[] {
  if (!fs.existsSync(directory) || retentionDays <= 0) return [];
  const cutoff = now - retentionDays * 24 * 60 * 60 * 1000;
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.startsWith('medscript-backup-'))
    .map((entry) => path.join(directory, entry.name))
    .filter((file) => fs.statSync(file).mtimeMs < cutoff);
}

export function pruneExpiredBackups(
  directory: string,
  now = Date.now(),
  retentionDays = DEFAULT_RETENTION_DAYS
): number {
  const expired = expiredBackups(directory, now, retentionDays);
  for (const file of expired) shredFile(file);
  return expired.length;
}
