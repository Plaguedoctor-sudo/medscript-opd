#!/usr/bin/env node
/**
 * MedScript OPD - Source Code Deposit Package Generator for Indian Copyright Office
 * Rule 70 of Copyright Rules, 2013 | Copyright Act, 1957 (Govt of India)
 *
 * Generates the standardized source code deposit extract containing core architectural logic,
 * cryptographic integrity routines, and clinical data models formatted for Form XIV submission.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_FILE = path.join(ROOT_DIR, 'regulatory', 'MEDSCRIPT_SOURCE_CODE_DEPOSIT.txt');

const CORE_FILES = [
  'src/db/schema.ts',
  'src/lib/auth.ts',
  'src/lib/security-engine.ts',
  'src/lib/prescription-security.ts',
  'src/lib/crypto-storage.ts',
  'src/lib/drug-interactions.ts',
  'src/lib/allergy-checker.ts',
  'src/lib/audit.ts',
  'src/app/prescription/new/actions.ts',
  'src/components/DigitalRxSeal.tsx',
  'src/components/DrugInteractionAlert.tsx',
  'src/components/Icd10Search.tsx',
  'src/app/prescription/new/form.tsx',
];

const HEADER = `================================================================================
SOURCE CODE SNAPSHOT BUNDLE — MEDSCRIPT OPD
================================================================================
TITLE OF WORK: MedScript OPD (v1.2.0)
LICENSE: Apache License 2.0 (see LICENSE)
MAINTAINER: Plaguedoctor-sudo <veidmne9@anonaddy.me>
DATE OF GENERATION: ${new Date().toISOString().split('T')[0]}
LANGUAGE: TypeScript, React, Next.js, SQLite SQL
================================================================================

TABLE OF DEPOSITED MODULES:
${CORE_FILES.map((f, i) => `  ${i + 1}. ${f}`).join('\n')}

================================================================================
`;

let outputContent = HEADER + '\n';

for (const relPath of CORE_FILES) {
  const fullPath = path.join(ROOT_DIR, relPath);
  if (!fs.existsSync(fullPath)) {
    console.warn(`[WARN] File not found: ${relPath}`);
    continue;
  }

  const raw = fs.readFileSync(fullPath, 'utf8');
  const lines = raw.split('\n');

  outputContent += `\n/* ============================================================================\n`;
  outputContent += ` * MODULE: ${relPath}\n`;
  outputContent += ` * LINES: ${lines.length} | APACHE-2.0 — COPYRIGHT (C) 2026 PLAGUEDOCTOR-SUDO\n`;
  outputContent += ` * ============================================================================ */\n\n`;

  lines.forEach((line, idx) => {
    const lineNum = String(idx + 1).padStart(5, ' ');
    outputContent += `${lineNum} | ${line}\n`;
  });
}

outputContent += `\n/* ============================================================================\n`;
outputContent += ` * END OF SOURCE CODE SNAPSHOT BUNDLE\n`;
outputContent += ` * LICENSED UNDER APACHE-2.0 — MAINTAINER: PLAGUEDOCTOR-SUDO\n`;
outputContent += ` * ============================================================================ */\n`;

fs.writeFileSync(OUTPUT_FILE, outputContent, 'utf8');
console.log(`[SUCCESS] Generated statutory copyright source code deposit at:`);
console.log(`  -> ${OUTPUT_FILE}`);
console.log(`  Total size: ${(fs.statSync(OUTPUT_FILE).size / 1024).toFixed(1)} KB`);
