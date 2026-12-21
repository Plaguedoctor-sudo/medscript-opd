#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const databasePath = path.join(root, 'sqlite.db');
const certificatePath = path.join(root, 'certificates', 'localhost.pem');
const stagingPath = path.join(root, '.staging', 'sqlite.db');

process.env.DATABASE_PATH = databasePath;

function run(command, args) {
  execFileSync(command, args, { cwd: root, stdio: 'inherit' });
}

if (!fs.existsSync(databasePath)) {
  run(process.execPath, ['scripts/seed.js']);
  // A fresh seed only carries the legacy tables. Initialize the full
  // application schema (all tables + versioned migrations) so the test
  // database matches what a running app creates.
  run(path.join(root, 'node_modules', '.bin', 'tsx'), [
    '-e',
    "import('./src/db/index.js').then(() => process.exit(0))",
  ]);
}
if (!fs.existsSync(certificatePath)) {
  run('bash', ['scripts/generate-ssl.sh']);
}
// The SBOM compliance test needs bom.json, which CI otherwise only creates
// in the postbuild step after tests have already run.
const bomPath = path.join(root, 'bom.json');
if (!fs.existsSync(bomPath)) {
  run('npx', ['--yes', '@cyclonedx/cyclonedx-npm@7.0.1', '--output-file', 'bom.json']);
}
if (!fs.existsSync(stagingPath)) {
  run(process.execPath, ['scripts/create-staging-db.js']);
}
