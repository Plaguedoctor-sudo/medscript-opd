/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Append-only WORM audit mirror independent of the application SQLite database.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface WormEvent {
  timestamp: number;
  action: string;
  actorRole: string;
  details?: string | null;
  status?: string;
  ipAddress?: string;
}

export interface WormEntry extends WormEvent {
  seq: number;
  prevHash: string;
  hash: string;
}

export function wormDirectory(): string {
  const configured = process.env.MEDSCRIPT_AUDIT_WORM_DIR?.trim();
  return path.resolve(/*turbopackIgnore: true*/ configured || path.join(process.cwd(), 'security', 'audit-worm'));
}

function logPath(directory: string): string {
  return path.join(directory, 'audit.log');
}

function payloadOf(entry: Omit<WormEntry, 'hash'>): string {
  return JSON.stringify({
    seq: entry.seq,
    timestamp: entry.timestamp,
    action: entry.action,
    actorRole: entry.actorRole,
    details: entry.details ?? null,
    status: entry.status ?? null,
    ipAddress: entry.ipAddress ?? null,
    prevHash: entry.prevHash,
  });
}

function digest(payload: string, key: string): string {
  return crypto.createHmac('sha256', key).update(payload).digest('hex');
}

function readEntries(file: string): WormEntry[] {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as WormEntry);
}

export function appendWormEvent(event: WormEvent, key: string): WormEntry {
  if (!key || key.length < 16) throw new Error('WORM_KEY_INVALID');
  const directory = wormDirectory();
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  fs.chmodSync(directory, 0o700);
  const file = logPath(directory);
  const entries = readEntries(file);
  const prevHash = entries.length > 0 ? entries[entries.length - 1].hash : '0'.repeat(64);
  const entry: Omit<WormEntry, 'hash'> = { ...event, seq: entries.length + 1, prevHash };
  const complete: WormEntry = { ...entry, hash: digest(payloadOf(entry), key) };
  fs.appendFileSync(file, `${JSON.stringify(complete)}\n`, { mode: 0o600 });
  fs.chmodSync(file, 0o600);
  return complete;
}

export function verifyWormLog(key: string, directory: string = wormDirectory()): {
  entries: number;
  valid: boolean;
  brokenAt?: number;
} {
  const entries = readEntries(logPath(directory));
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const { hash, ...payload } = entry;
    const expectedPrev = i === 0 ? '0'.repeat(64) : entries[i - 1].hash;
    if (
      entry.seq !== i + 1 ||
      entry.prevHash !== expectedPrev ||
      !/^[a-f0-9]{64}$/i.test(hash) ||
      digest(payloadOf(payload), key) !== hash
    ) {
      return { entries: entries.length, valid: false, brokenAt: i + 1 };
    }
  }
  return { entries: entries.length, valid: true };
}

export function wormEventCount(directory: string = wormDirectory()): number {
  return readEntries(logPath(directory)).length;
}

export function readWormEntries(directory: string = wormDirectory()): WormEntry[] {
  return readEntries(logPath(directory));
}
