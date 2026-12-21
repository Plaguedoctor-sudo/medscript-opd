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

const anchor = {
  createdAt: new Date().toISOString(),
  dbPath,
  logCount: rows.length,
  chainHash: chain,
  algorithm: 'HMAC-SHA256-LINEAR-V1',
};

fs.mkdirSync(path.dirname(anchorPath), { recursive: true, mode: 0o700 });
fs.writeFileSync(anchorPath, JSON.stringify(anchor, null, 2), { mode: 0o600 });
console.log(`Audit anchor created: ${anchorPath}`);
console.log(`Audit events: ${rows.length}; chain root: ${chain.slice(0, 16)}...`);
