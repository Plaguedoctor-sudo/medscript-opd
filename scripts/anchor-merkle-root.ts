import fs from 'fs';
import path from 'path';
import { readExternalKey } from '../src/lib/external-kms';
import { wormDirectory, wormEventCount } from '../src/lib/audit-worm';
import { auditMerkleRoot } from '../src/lib/merkle-audit';
import { createAuditRootAnchor, verifyAuditRootAnchor } from '../src/lib/audit-anchor';

const anchorPath = path.resolve(
  process.env.AUDIT_ROOT_ANCHOR || path.join(process.cwd(), 'security/audit-root-anchor.json')
);
const key = readExternalKey();

if (process.argv.includes('--verify')) {
  if (!fs.existsSync(anchorPath)) {
    console.error('AUDIT ROOT ANCHOR MISSING');
    process.exit(1);
  }
  const anchor = JSON.parse(fs.readFileSync(anchorPath, 'utf8'));
  if (!verifyAuditRootAnchor(anchor, key)) {
    console.error('AUDIT ROOT ANCHOR VERIFICATION FAILED: signature or payload altered.');
    process.exit(1);
  }
  const currentRoot = auditMerkleRoot(wormDirectory());
  if (currentRoot !== anchor.root) {
    console.error('AUDIT ROOT ANCHOR STALE: WORM Merkle root has advanced beyond the anchor.');
    process.exit(1);
  }
  console.log(`AUDIT ROOT ANCHOR VERIFIED: ${anchor.root} (${anchor.entryCount} entries)`);
  process.exit(0);
}

const root = auditMerkleRoot(wormDirectory());
const anchor = createAuditRootAnchor(root, wormEventCount(), key);
fs.writeFileSync(anchorPath, `${JSON.stringify(anchor, null, 2)}\n`, { mode: 0o600 });
console.log(`AUDIT ROOT ANCHORED: ${anchor.root} (${anchor.entryCount} entries, witness=${anchor.witness})`);
