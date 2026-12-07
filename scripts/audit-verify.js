#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Database = require('better-sqlite3');
const { readKmsKey } = require('./kms-key');

const root = path.resolve(__dirname, '..');
const dbPath = process.env.AUDIT_DB || path.join(root, 'sqlite.db');
const evidenceBase = process.env.EVIDENCE_DIR || path.join('/tmp/opencode', 'medscript-evidence');
const latestPath = path.join(evidenceBase, 'LATEST');
const anchorPath = process.env.AUDIT_ANCHOR || (fs.existsSync(latestPath)
  ? path.join(fs.readFileSync(latestPath, 'utf8').trim(), 'audit-anchor.json')
  : path.join(evidenceBase, 'audit-anchor.json'));

if (!fs.existsSync(anchorPath)) {
  console.error(`Audit anchor not found: ${anchorPath}. Run npm run audit:anchor first.`);
  process.exit(1);
}
const anchor = JSON.parse(fs.readFileSync(anchorPath, 'utf8'));

const db = new Database(dbPath, { readonly: true, fileMustExist: true });
const explicitAuditKey = process.env.AUDIT_HMAC_KEY && process.env.AUDIT_HMAC_KEY.trim().length >= 16
  ? process.env.AUDIT_HMAC_KEY.trim()
  : null;

const rootSecret = (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16)
  ? process.env.SESSION_SECRET.trim()
  : readKmsKey();

if (!explicitAuditKey && (!rootSecret || rootSecret.length < 16)) {
  console.error('No usable external KMS secret found.');
  process.exit(1);
}

const secret = explicitAuditKey || Buffer.from(
  crypto.hkdfSync(
    'sha256',
    Buffer.from(rootSecret, 'utf8'),
    Buffer.from('medscript-audit-hmac-salt-v1', 'utf8'),
    Buffer.from('medscript-opd:domain:audit-integrity:v1', 'utf8'),
    32
  )
).toString('hex');

const rows = db.prepare(
  'SELECT id, timestamp, action, actor_role, details, ip_address, status FROM audit_logs ORDER BY id ASC'
).all();
db.close();

let chain = 'MEDSCRIPT_GENESIS_ROOT_V1';
for (const r of rows) {
  const payload = [
    chain,
    r.id,
    r.timestamp,
    r.action,
    r.actor_role || '',
    r.details || '',
    r.ip_address || '',
    r.status || '',
  ].join('||');
  chain = crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

if (chain !== anchor.chainHash) {
  console.error('AUDIT VERIFICATION FAILED');
  console.error(`Expected: ${anchor.chainHash}`);
  console.error(`Actual:   ${chain}`);
  console.error(`Expected events: ${anchor.logCount}; actual: ${rows.length}`);
  process.exit(1);
}

console.log('AUDIT VERIFICATION PASSED');
console.log(`Chain root: ${chain}`);
console.log(`Events verified: ${rows.length}`);
