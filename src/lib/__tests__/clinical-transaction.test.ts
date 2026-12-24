import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { runClinicalTransaction } from '@/lib/db/clinical-transaction';

describe('M14 clinical transaction boundary', () => {
  it('commits atomically and rolls back all tables on error', () => {
    const db = new Database(':memory:');
    db.exec('CREATE TABLE a (id INTEGER PRIMARY KEY); CREATE TABLE b (id INTEGER PRIMARY KEY);');
    try {
      runClinicalTransaction((d) => {
        d.prepare('INSERT INTO a VALUES (1)').run();
        d.prepare('INSERT INTO b VALUES (1)').run();
      }, db);
      expect((db.prepare('SELECT COUNT(*) c FROM a').get() as { c: number }).c).toBe(1);
      expect((db.prepare('SELECT COUNT(*) c FROM b').get() as { c: number }).c).toBe(1);

      expect(() => runClinicalTransaction((d) => {
        d.prepare('INSERT INTO a VALUES (2)').run();
        throw new Error('clinical validation failed');
      }, db)).toThrow('clinical validation failed');
      expect((db.prepare('SELECT COUNT(*) c FROM a').get() as { c: number }).c).toBe(1);
      expect((db.prepare('SELECT COUNT(*) c FROM b').get() as { c: number }).c).toBe(1);
    } finally {
      db.close();
    }
  });
});
