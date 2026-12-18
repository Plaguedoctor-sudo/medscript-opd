#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const databasePath = path.join(root, 'sqlite.db');
const certificatePath = path.join(root, 'certificates', 'localhost.pem');
const stagingPath = path.join(root, '.staging', 'sqlite.db');

function run(command, args) {
  execFileSync(command, args, { cwd: root, stdio: 'inherit' });
}

if (!fs.existsSync(databasePath)) {
  run(process.execPath, ['scripts/seed.js']);
}
if (!fs.existsSync(certificatePath)) {
  run('bash', ['scripts/generate-ssl.sh']);
}
if (!fs.existsSync(stagingPath)) {
  run(process.execPath, ['scripts/create-staging-db.js']);
}
