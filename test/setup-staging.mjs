import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const stagingDb = path.join(root, '.staging', 'sqlite.db');

if (!process.env.DATABASE_PATH) {
  if (!fs.existsSync(stagingDb)) {
    throw new Error(
      `Staging database missing at ${stagingDb}. Run: npm run db:staging`
    );
  }
  process.env.DATABASE_PATH = stagingDb;
}

if (process.env.DATABASE_PATH === path.join(root, 'sqlite.db')) {
  throw new Error('Refusing to run tests against the live production database.');
}

const db = new Database(process.env.DATABASE_PATH, { fileMustExist: true });

// A freshly seeded database only carries the legacy clinic_settings columns.
// Bring the columns this setup relies on up to date before reading them.
function ensureColumn(database, table, column, definition) {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((entry) => entry.name === column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

try {
  for (const [column, definition] of [
    ['session_secret', 'TEXT'],
    ['lockdown_active', 'INTEGER DEFAULT 0'],
    ['deception_mode_active', 'INTEGER DEFAULT 0'],
  ]) {
    ensureColumn(db, 'clinic_settings', column, definition);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      user_role TEXT NOT NULL,
      ip_address TEXT,
      created_at INTEGER,
      expires_at INTEGER NOT NULL,
      revoked_at INTEGER,
      last_used_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
  `);
  const row = db.prepare('SELECT session_secret FROM clinic_settings WHERE id = 1').get();
  const legacyKey = row?.session_secret || 'test-kms-key-0123456789abcdef0123456789abcdef';
  if (!process.env.MEDSCRIPT_KMS_KEY) process.env.MEDSCRIPT_KMS_KEY = legacyKey;
  if (!process.env.MEDSCRIPT_PHI_KEY) {
    process.env.MEDSCRIPT_PHI_KEY = 'test-phi-master-key-0123456789abcdef0123456789abcdef';
  }
  if (!process.env.CLINICAL_SEAL_KEY) {
    process.env.CLINICAL_SEAL_KEY = 'test-clinical-seal-key-0123456789abcdef0123456789abcdef';
  }
  db.prepare('UPDATE clinic_settings SET lockdown_active = 0, deception_mode_active = 0 WHERE id = 1').run();
} finally {
  db.close();
}
