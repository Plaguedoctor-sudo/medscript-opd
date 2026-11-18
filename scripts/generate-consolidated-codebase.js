const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_MD = path.join(ROOT_DIR, 'medscript-opd-full-codebase.md');

// Key root files to include first
const ROOT_FILES = [
  'AGENTS.md',
  'package.json',
  'tsconfig.json',
  'next.config.ts',
  'drizzle.config.ts',
  'components.json',
  'server.js',
  'security/SECURITY-PROTOCOLS.md',
  'README.md',
];

function getAllFiles(dir, exts = ['.ts', '.tsx', '.css']) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      results = results.concat(getAllFiles(fullPath, exts));
    } else {
      const ext = path.extname(file);
      if (exts.includes(ext)) {
        results.push(path.relative(ROOT_DIR, fullPath));
      }
    }
  }
  return results;
}

const srcFiles = getAllFiles(path.join(ROOT_DIR, 'src')).sort();
const allFiles = [...ROOT_FILES, ...srcFiles];

console.log(`Discovered ${allFiles.length} files to concatenate.`);

const outStream = fs.createWriteStream(OUTPUT_MD, { encoding: 'utf8' });

outStream.write(`# MedScript OPD — Complete Consolidated Codebase for AI Context
> Single-file full codebase repository dump optimized for LLMs (Gemini, Claude, ChatGPT, Cursor).
> Generated on: ${new Date().toISOString()}
> Total Files: ${allFiles.length}

---

## Table of Contents
`);

for (let i = 0; i < allFiles.length; i++) {
  const relPath = allFiles[i];
  outStream.write(`${i + 1}. [${relPath}](#${relPath.toLowerCase().replace(/[^a-z0-9]/g, '-')})\n`);
}

outStream.write(`\n---\n\n`);

let processed = 0;
let totalLines = 0;

for (const relPath of allFiles) {
  const fullPath = path.join(ROOT_DIR, relPath);
  if (!fs.existsSync(fullPath)) {
    console.warn(`File missing: ${relPath}`);
    continue;
  }

  const content = fs.readFileSync(fullPath, 'utf8');
  const lines = content.split('\n').length;
  totalLines += lines;

  const ext = path.extname(relPath).toLowerCase();
  let lang = 'typescript';
  if (ext === '.tsx') lang = 'tsx';
  else if (ext === '.ts') lang = 'typescript';
  else if (ext === '.json') lang = 'json';
  else if (ext === '.css') lang = 'css';
  else if (ext === '.md') lang = 'markdown';
  else if (ext === '.js') lang = 'javascript';

  const anchor = relPath.toLowerCase().replace(/[^a-z0-9]/g, '-');

  outStream.write(`\n<a id="${anchor}"></a>\n`);
  outStream.write(`## File: \`${relPath}\` (${lines} lines)\n\n`);
  outStream.write('```' + lang + '\n');
  outStream.write(content);
  if (!content.endsWith('\n')) {
    outStream.write('\n');
  }
  outStream.write('```\n\n');
  outStream.write('---\n');

  processed++;
}

outStream.end(() => {
  console.log(`Successfully generated ${OUTPUT_MD}`);
  console.log(`Total Files: ${processed}`);
  console.log(`Total Lines: ${totalLines}`);
});
