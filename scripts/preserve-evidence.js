#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const baseDir = process.env.EVIDENCE_DIR || path.join('/tmp/opencode', 'medscript-evidence');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const evidenceDir = path.join(baseDir, stamp);

const files = [
  'sqlite.db',
  'sqlite.db-wal',
  'sqlite.db-shm',
  'next.config.ts',
  'server.js',
  '.release-freeze',
  'package.json',
  'vitest.config.mjs',
  'scripts/check-release-freeze.js',
  'scripts/create-staging-db.js',
  'test/setup-staging.mjs',
  'test/staging-isolation.test.ts',
];

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

fs.mkdirSync(evidenceDir, { recursive: true, mode: 0o700 });

const manifest = {
  createdAt: new Date().toISOString(),
  root,
  files: {},
};

for (const rel of files) {
  const source = path.join(root, rel);
  if (!fs.existsSync(source)) continue;
  const destination = path.join(evidenceDir, rel);
  fs.mkdirSync(path.dirname(destination), { recursive: true, mode: 0o700 });
  fs.copyFileSync(source, destination);
  fs.chmodSync(destination, 0o600);
  manifest.files[rel] = {
    size: fs.statSync(source).size,
    sha256: sha256(source),
  };
}

try {
  const journal = execFileSync(
    'journalctl',
    ['--user', '-u', 'medscript.service', '--no-pager', '-n', '500'],
    { encoding: 'utf8', timeout: 10000 }
  );
  const journalPath = path.join(evidenceDir, 'service-journal.txt');
  fs.writeFileSync(journalPath, journal, { mode: 0o600 });
  manifest.files['service-journal.txt'] = {
    size: Buffer.byteLength(journal),
    sha256: sha256(journalPath),
  };
} catch {
  manifest.journalCapture = 'UNAVAILABLE';
}

const manifestPath = path.join(evidenceDir, 'manifest.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });
fs.writeFileSync(
  path.join(evidenceDir, 'MANIFEST.sha256'),
  `${sha256(manifestPath)}  manifest.json\n`,
  { mode: 0o600 }
);
fs.writeFileSync(path.join(baseDir, 'LATEST'), `${evidenceDir}\n`, { mode: 0o600 });

console.log(`Evidence preserved: ${evidenceDir}`);
console.log(`Files captured: ${Object.keys(manifest.files).length}`);
