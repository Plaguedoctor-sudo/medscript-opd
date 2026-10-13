import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { shredAndUnlinkFile } from './crypto-storage';

/**
 * Active Deception Honeynet Engine:
 * Generates an in-memory or temporary synthetic database with embedded canary tokens.
 * Served to adversaries attempting unauthorized database exports during breach containment.
 */
export function generateDecoyDatabaseBuffer(): Buffer {
  const tempPath = path.join('/tmp', `decoy-db-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  const db = new Database(tempPath);

  try {
    db.exec(`
      CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, email TEXT, role TEXT, canary_token TEXT);
      CREATE TABLE financial_ledgers (id INTEGER PRIMARY KEY, account_no TEXT, balance REAL, canary_token TEXT);

      INSERT INTO users VALUES 
        (1, 'Marcus Aurelius (Admin)', 'm.aurelius@corp-internal.net', 'super_admin', 'CANARY_TOKEN_TRIP_USR_9011'),
        (2, 'Sarah Jenkins (Finance)', 's.jenkins@corp-internal.net', 'finance_director', 'CANARY_TOKEN_TRIP_USR_9012');

      INSERT INTO financial_ledgers VALUES
        (1, 'ACC-9812-4412-001', 845200.50, 'CANARY_TOKEN_TRIP_FIN_9901'),
        (2, 'ACC-1109-8819-002', 1240190.00, 'CANARY_TOKEN_TRIP_FIN_9902');
    `);
    db.close();

    const buffer = fs.readFileSync(tempPath);
    shredAndUnlinkFile(tempPath);
    return buffer;
  } catch (err) {
    shredAndUnlinkFile(tempPath);
    throw err;
  }
}
