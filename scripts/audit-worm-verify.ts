import { getAuditIntegrityKey } from '../src/lib/key-domains';
import { readExternalKey } from '../src/lib/external-kms';
import { verifyWormLog } from '../src/lib/audit-worm';

let result = verifyWormLog(getAuditIntegrityKey());
if (!result.valid && result.entries > 0) {
  const legacyResult = verifyWormLog(readExternalKey());
  if (legacyResult.valid) {
    console.warn('WARNING: WORM log is still signed with legacy pre-domain-separation key.');
    result = legacyResult;
  }
}

if (!result.valid) {
  console.error(`WORM AUDIT VERIFICATION FAILED: tampering detected at entry ${result.brokenAt}.`);
  process.exit(1);
}

console.log(`WORM AUDIT VERIFICATION PASSED: ${result.entries} append-only entries verified.`);
