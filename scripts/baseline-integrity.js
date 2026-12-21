#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { runMilitaryFleetIntegritySweep } = require('../src/lib/military-crypto');

const root = path.resolve(__dirname, '..');
const dbPath = process.env.DATABASE_PATH || path.join(root, '.staging', 'sqlite.db');
const evidenceBase = process.env.EVIDENCE_DIR || path.join('/tmp/opencode', 'medscript-evidence');
const latestPath = path.join(evidenceBase, 'LATEST');
const evidenceDir = fs.existsSync(latestPath)
  ? fs.readFileSync(latestPath, 'utf8').trim()
  : evidenceBase;
const baselinePath = path.join(evidenceDir, 'integrity-baseline.json');
const reportPath = path.join(evidenceDir, 'integrity-baseline-report.json');

function tamperedKeys(report) {
  const keys = [];
  for (const section of report.sections || []) {
    for (const item of section.tamperedRecords || []) {
      keys.push(`${section.artifactType}:${item.identifier}`);
    }
  }
  return keys.sort();
}

async function main() {
  process.env.DATABASE_PATH = dbPath;
  const report = await runMilitaryFleetIntegritySweep();
  const keys = tamperedKeys(report);
  fs.mkdirSync(evidenceDir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), { mode: 0o600 });

  if (!fs.existsSync(baselinePath)) {
    const baseline = {
      createdAt: new Date().toISOString(),
      dbPath,
      reason: 'Pre-existing seal drift documented before remediation; each item requires later key/seal steps.',
      exceptions: keys,
    };
    fs.writeFileSync(baselinePath, JSON.stringify(baseline, null, 2), { mode: 0o600 });
    console.log(`Integrity baseline CREATED: ${baselinePath}`);
    console.log(`Documented exceptions: ${keys.length}`);
    process.exit(0);
  }

  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  const known = new Set(baseline.exceptions || []);
  const unexpected = keys.filter((k) => !known.has(k));
  const resolved = (baseline.exceptions || []).filter((k) => !keys.includes(k));

  console.log(`Baseline exceptions: ${baseline.exceptions.length}`);
  console.log(`Current exceptions: ${keys.length}`);
  console.log(`Resolved since baseline: ${resolved.length}`);

  if (unexpected.length > 0) {
    console.error('INTEGRITY BASELINE FAILED: new tampered artifacts detected');
    for (const key of unexpected) console.error(` - ${key}`);
    process.exit(1);
  }

  console.log('INTEGRITY BASELINE PASSED: no new tampered artifacts');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
