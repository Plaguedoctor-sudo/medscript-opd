#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const scanRoots = ['src', 'scripts'];
const extensions = new Set(['.ts', '.tsx', '.js', '.mjs']);

const patterns = [
  { name: 'legacy clinical seal secret', re: /medscript-opd-clinical-seal-2026/i },
  { name: 'legacy PIN salt', re: /medscript-opd-secure-pin-salt-2026/i },
  { name: 'default doctor password', re: /Doctor@2026!/i },
  { name: 'hardcoded API token', re: /\b(?:sk-|ghp_|gho_|xox[baprs]-)[A-Za-z0-9_-]{20,}/ },
  {
    name: 'hardcoded credential assignment',
    re: /\b(?:password|passwd|secret|token|apiKey)\s*[:=]\s*['"][A-Za-z0-9!@#$%^&*]{12,}['"]/i,
  },
];

function collectFiles(directory, files = []) {
  if (!fs.existsSync(directory)) return files;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === '.next') continue;
      collectFiles(full, files);
    } else if (
      extensions.has(path.extname(entry.name)) &&
      !entry.name.endsWith('.test.ts') &&
      entry.name !== 'scan-secrets.js' &&
      entry.name !== 'verify-placeholders.js'
    ) {
      files.push(full);
    }
  }
  return files;
}

const findings = [];
for (const scanRoot of scanRoots) {
  for (const file of collectFiles(path.join(root, scanRoot))) {
    const source = fs.readFileSync(file, 'utf8');
    for (const { name, re } of patterns) {
      if (re.test(source)) findings.push(`${path.relative(root, file)}: ${name}`);
    }
  }
}

if (findings.length > 0) {
  console.error('SECRET SCAN FAILED:');
  for (const finding of findings) console.error(` - ${finding}`);
  process.exit(1);
}

console.log('SECRET SCAN PASSED: no hardcoded secrets or credential literals in production source.');
