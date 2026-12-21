import fs from 'fs';

const mode = process.argv[2] || 'pentest';

if (mode === 'pentest') {
  const report = process.env.MEDSCRIPT_PENTEST_REPORT?.trim();
  if (!report || !fs.existsSync(report)) {
    console.error('PENTEST GATE FAILED: no independent penetration-test report is available.');
    process.exit(1);
  }
  const content = fs.readFileSync(report, 'utf8');
  if (/OPEN\s+(CRITICAL|HIGH)|CRITICAL\s+OPEN|HIGH\s+OPEN/i.test(content)) {
    console.error('PENTEST GATE FAILED: critical/high findings remain open.');
    process.exit(1);
  }
  console.log('PENTEST GATE PASSED: no open critical/high findings.');
  process.exit(0);
}

if (mode === 'certification') {
  const evidence = process.env.MEDSCRIPT_CERTIFICATION_EVIDENCE?.trim();
  if (!evidence || !fs.existsSync(evidence)) {
    console.error('CERTIFICATION GATE FAILED: no authority-accepted certification evidence is available.');
    process.exit(1);
  }
  console.log('CERTIFICATION GATE PASSED');
  process.exit(0);
}

console.error('UNKNOWN ASSURANCE GATE');
process.exit(1);
