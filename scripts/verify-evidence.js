#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const baseDir = process.env.EVIDENCE_DIR || path.join('/tmp/opencode', 'medscript-evidence');
const latestPath = path.join(baseDir, 'LATEST');

if (!fs.existsSync(latestPath)) {
  console.error('No evidence manifest found. Run npm run evidence:preserve first.');
  process.exit(1);
}

const evidenceDir = fs.readFileSync(latestPath, 'utf8').trim();
const manifestPath = path.join(evidenceDir, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

const failures = [];
for (const [rel, meta] of Object.entries(manifest.files)) {
  const filePath = path.join(evidenceDir, rel);
  if (!fs.existsSync(filePath)) {
    failures.push(`${rel}: missing`);
    continue;
  }
  const actual = sha256(filePath);
  if (actual !== meta.sha256) {
    failures.push(`${rel}: hash mismatch`);
  }
}

const manifestHashLine = fs.readFileSync(path.join(evidenceDir, 'MANIFEST.sha256'), 'utf8');
if (!manifestHashLine.startsWith(sha256(manifestPath))) {
  failures.push('manifest.json: hash mismatch');
}

if (failures.length > 0) {
  console.error('EVIDENCE VERIFICATION FAILED');
  for (const f of failures) console.error(` - ${f}`);
  process.exit(1);
}

console.log(`Evidence verification PASSED: ${evidenceDir}`);
console.log(`${Object.keys(manifest.files).length} artifacts verified`);
