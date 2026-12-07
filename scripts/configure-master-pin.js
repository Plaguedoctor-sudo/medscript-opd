#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Database = require('better-sqlite3');

const root = path.resolve(__dirname, '..');
const dbPath = process.env.DATABASE_PATH || path.join(root, 'sqlite.db');
const evidenceBase = process.env.EVIDENCE_DIR || path.join('/tmp/opencode', 'medscript-evidence');
const latestPath = path.join(evidenceBase, 'LATEST');
const evidenceDir = fs.existsSync(latestPath)
  ? fs.readFileSync(latestPath, 'utf8').trim()
  : evidenceBase;
const pinPath = path.join(evidenceDir, 'step12-master-pin.json');

function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  }).toString('hex');
  return `scrypt:v1:${salt}:${derived}`;
}

function verifyPin(pin, stored) {
  if (!stored || !stored.startsWith('scrypt:v1:')) return false;
  const parts = stored.split(':');
  if (parts.length !== 4) return false;
  const derived = crypto.scryptSync(pin, parts[2], 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  }).toString('hex');
  const a = Buffer.from(derived);
  const b = Buffer.from(parts[3]);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const pin = `Md-${crypto.randomBytes(8).toString('hex')}-${crypto.randomBytes(3).toString('hex')}!`;
if (pin.length < 12 || !/[A-Za-z]/.test(pin) || !/\d/.test(pin)) {
  console.error('Generated master PIN failed complexity policy');
  process.exit(1);
}

if (!fs.existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`);
  process.exit(1);
}

const db = new Database(dbPath);
try {
  const hash = hashPin(pin);
  const configure = db.transaction(() => {
    db.prepare(`
      UPDATE clinic_settings
      SET pin_hash = ?, security_enabled = 1, min_pin_length = 8, enforce_complexity = 1
      WHERE id = 1
    `).run(hash);
    db.prepare(`
      INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      Date.now(),
      'SECURITY_SETTINGS_UPDATED',
      'Security remediation step 12 configured a policy-compliant scrypt Doctor master PIN and enabled credential complexity enforcement.',
      '127.0.0.1',
      'SUCCESS',
      'ADMIN_DOCTOR'
    );
  });
  configure();

  const settings = db
    .prepare('SELECT pin_hash, security_enabled, min_pin_length, enforce_complexity FROM clinic_settings WHERE id = 1')
    .get();

  fs.mkdirSync(evidenceDir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(pinPath, JSON.stringify({ masterPin: pin }, null, 2), { mode: 0o600 });

  const ok = Boolean(
    settings.security_enabled &&
    settings.min_pin_length >= 8 &&
    settings.enforce_complexity &&
    String(settings.pin_hash).startsWith('scrypt:v1:') &&
    verifyPin(pin, settings.pin_hash)
  );

  console.log(`Master PIN configured: ${ok ? 'PASS' : 'FAIL'}`);
  console.log(`Master PIN stored at: ${pinPath}`);
  if (!ok) process.exit(1);
} finally {
  db.close();
}
