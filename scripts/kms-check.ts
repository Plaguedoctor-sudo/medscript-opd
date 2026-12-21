import { readExternalKey } from '../src/lib/external-kms';
import { sqlite } from '../src/db';

const key = readExternalKey();
const row = sqlite
  .prepare('SELECT session_secret FROM clinic_settings WHERE id = 1')
  .get() as { session_secret?: string | null } | undefined;

if (key.length < 16 || row?.session_secret) {
  console.error('KMS CHECK FAILED');
  process.exit(1);
}

console.log('KMS CHECK PASSED');
console.log('External key readable; database contains no master secret.');
