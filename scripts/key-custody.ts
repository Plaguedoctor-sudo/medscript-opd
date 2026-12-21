import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { readExternalKey } from '../src/lib/external-kms';
import { signCustodyRecord, verifyCustodyRecord } from '../src/lib/key-custody';
import { currentPhiKeyVersion } from '../src/lib/phi-kms';

const documentPath = path.resolve(
  process.cwd(),
  process.env.MEDSCRIPT_KEY_CUSTODY_DOC?.trim() || 'security/KEY-CUSTODY.md'
);
const signaturePath = path.resolve(
  process.cwd(),
  process.env.MEDSCRIPT_KEY_CUSTODY_SIG?.trim() || 'security/KEY-CUSTODY.sig'
);
const content = fs.readFileSync(documentPath, 'utf8');
const key = readExternalKey();

if (process.argv.includes('--verify')) {
  const signature = fs.existsSync(signaturePath)
    ? fs.readFileSync(signaturePath, 'utf8').split('\n')[0].trim()
    : '';
  if (!verifyCustodyRecord(content, signature, key)) {
    console.error('KEY CUSTODY VERIFICATION FAILED: record is missing, altered, or signed by another key.');
    process.exit(1);
  }
  console.log('KEY CUSTODY VERIFICATION PASSED');
  process.exit(0);
}

fs.writeFileSync(
  signaturePath,
  `${signCustodyRecord(content, key)}\n${JSON.stringify({
    algorithm: 'HMAC-SHA256',
    version: currentPhiKeyVersion(),
    sha256: crypto.createHash('sha256').update(content).digest('hex'),
    signedAt: new Date().toISOString(),
  })}\n`,
  { mode: 0o600 }
);
console.log('KEY CUSTODY RECORD SIGNED');
