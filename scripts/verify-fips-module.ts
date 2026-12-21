import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const certificate = process.env.MEDSCRIPT_FIPS_MODULE_CERT?.trim();
if (!certificate || !fs.existsSync(certificate)) {
  console.error('FIPS MODULE VERIFICATION FAILED: no validated module certificate is configured.');
  process.exit(1);
}

const contents = fs.readFileSync(certificate, 'utf8');
if (!/FIPS\s*140[- ]?3/i.test(contents) || !/CERTIFICATE/i.test(contents)) {
  console.error('FIPS MODULE VERIFICATION FAILED: certificate is not a FIPS 140-3 validation record.');
  process.exit(1);
}

const expected = process.env.MEDSCRIPT_FIPS_MODULE_SHA256?.trim();
if (expected && crypto.createHash('sha256').update(contents).digest('hex') !== expected.toLowerCase()) {
  console.error('FIPS MODULE VERIFICATION FAILED: certificate hash mismatch.');
  process.exit(1);
}

console.log(`FIPS MODULE VERIFICATION PASSED: ${path.basename(certificate)}`);
