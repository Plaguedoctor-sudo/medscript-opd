import { readExternalKey } from '../src/lib/external-kms';
import { readPhiKey } from '../src/lib/phi-kms';
import { sqlite } from '../src/db';
import { decryptPhi } from '../src/lib/crypto-storage';

const sessionKey = readExternalKey();
const phiKey = readPhiKey();
if (sessionKey === phiKey) {
  console.error('PHI CHECK FAILED: PHI key must differ from session master key.');
  process.exit(1);
}

const row = sqlite
  .prepare("SELECT phone FROM patients WHERE phone LIKE 'enc:%' LIMIT 1")
  .get() as { phone: string } | undefined;
if (row) {
  const plain = decryptPhi(row.phone);
  if (!plain || plain.startsWith('[Encrypted PHI - Decryption Failed]')) {
    console.error('PHI CHECK FAILED: sample PHI could not be decrypted.');
    process.exit(1);
  }
}

console.log('PHI CHECK PASSED');
console.log('PHI key is separate from the session master key and decrypts stored PHI.');
