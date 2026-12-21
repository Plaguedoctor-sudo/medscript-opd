import { readExternalKey } from '../src/lib/external-kms';
import { verifyWormLog } from '../src/lib/audit-worm';

const result = verifyWormLog(readExternalKey());

if (!result.valid) {
  console.error(`WORM AUDIT VERIFICATION FAILED: tampering detected at entry ${result.brokenAt}.`);
  process.exit(1);
}

console.log(`WORM AUDIT VERIFICATION PASSED: ${result.entries} append-only entries verified.`);
