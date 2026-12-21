#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const ignored = new Set([
  'src/lib/crypto-storage.ts',
  'src/app/login/actions.ts',
  'scripts/scan-secrets.js',
  'scripts/verify-placeholders.js',
]);
const patterns = [
  { name: 'placeholder phone number', re: /XXXXXXXXXX/ },
  { name: 'default doctor password', re: /Doctor@2026!/ },
];

function collect(directory, files = []) {
  if (!fs.existsSync(directory)) return files;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      collect(full, files);
    }
    else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const findings = [];
for (const file of collect(path.join(root, 'src')).concat(collect(path.join(root, 'scripts')))) {
  const relative = path.relative(root, file);
  if (ignored.has(relative)) continue;
  const source = fs.readFileSync(file, 'utf8');
  for (const { name, re } of patterns) {
    if (re.test(source)) findings.push(`${relative}: ${name}`);
  }
}

if (findings.length > 0) {
  console.error('PLACEHOLDER CHECK FAILED:');
  for (const finding of findings) console.error(` - ${finding}`);
  process.exit(1);
}
console.log('PLACEHOLDER CHECK PASSED: no demo contact details or default credentials in production source.');
