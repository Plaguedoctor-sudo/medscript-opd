import fs from 'fs';
import path from 'path';
import { readExternalKey } from '../src/lib/external-kms';
import { readWormEntries } from '../src/lib/audit-worm';
import { auditMerkleRoot } from '../src/lib/merkle-audit';
import { createEvidencePack, verifyEvidencePack } from '../src/lib/evidence-pack';

const [recordType, recordIdArg, clinicalSeal, keyFingerprint] = process.argv.slice(2);
const recordId = Number(recordIdArg);

if (!recordType || !Number.isSafeInteger(recordId) || !clinicalSeal || !keyFingerprint) {
  console.error('USAGE: evidence:pack <recordType> <recordId> <clinicalSeal> <keyFingerprint>');
  process.exit(1);
}

const key = readExternalKey();
const auditPath = readWormEntries().map((entry) => entry.hash);
const anchorPath = path.resolve(process.env.AUDIT_ROOT_ANCHOR || path.join(process.cwd(), 'security/audit-root-anchor.json'));
const anchorSignature = fs.existsSync(anchorPath)
  ? (JSON.parse(fs.readFileSync(anchorPath, 'utf8')) as { signature?: string }).signature
  : undefined;

const pack = createEvidencePack(
  {
    recordType,
    recordId,
    clinicalSeal,
    keyFingerprint,
    auditPath,
    merkleRoot: auditMerkleRoot(),
    anchorSignature,
  },
  key
);

if (!verifyEvidencePack(pack, key)) {
  console.error('EVIDENCE PACK SELF-VERIFICATION FAILED');
  process.exit(1);
}

const directory = path.resolve(process.env.EVIDENCE_DIR || path.join(process.cwd(), 'security/evidence'));
fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
const file = path.join(directory, `${recordType}-${recordId}.json`);
fs.writeFileSync(file, `${JSON.stringify(pack, null, 2)}\n`, { mode: 0o600 });
console.log(`EVIDENCE PACK CREATED: ${file} (${auditPath.length} audit entries)`);
