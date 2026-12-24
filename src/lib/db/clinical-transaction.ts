/**
 * Atomic clinical write boundary.
 *
 * Uses BEGIN IMMEDIATE so competing writers fail fast on the configured
 * busy_timeout instead of deadlocking after a deferred read upgrade, and
 * guarantees all-or-nothing multi-table clinical mutations.
 */
import type Database from 'better-sqlite3';
import { sqlite } from '@/db';

export function runClinicalTransaction<T>(fn: (db: Database.Database) => T, db: Database.Database = sqlite): T {
  if (!db.open) throw new Error('DATABASE_CLOSED');
  return db.transaction(() => fn(db)).immediate();
}
