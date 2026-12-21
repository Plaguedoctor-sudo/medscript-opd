#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const root = path.resolve(__dirname, '..');
const source = process.env.STAGING_SOURCE_DB || path.join(root, 'sqlite.db');
const targetDir = path.join(root, '.staging');
const target = path.join(targetDir, 'sqlite.db');

if (!fs.existsSync(source)) {
  console.error(`Source database not found: ${source}`);
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true, mode: 0o700 });
fs.rmSync(path.join(targetDir, 'doctor-keys'), { recursive: true, force: true });

async function main() {
  const sourceDb = new Database(source, { readonly: true, fileMustExist: true });
  try {
    await sourceDb.backup(target);
  } finally {
    sourceDb.close();
  }

  if (!fs.existsSync(target)) {
    throw new Error(`Staging backup did not produce ${target}`);
  }
  fs.chmodSync(target, 0o600);
  console.log(`Staging database created: ${target}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
