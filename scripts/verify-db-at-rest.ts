import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { sqlite } from '../src/db';
import { countPlaintextPhi } from '../src/lib/phi-column-encryption';

const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), 'sqlite.db');
const failures: string[] = [];

const secureDelete = (sqlite.pragma('secure_delete', { simple: true }) as number) === 1;
if (!secureDelete) failures.push('PRAGMA secure_delete is not ON');

if (fs.existsSync(dbPath)) {
  const mode = fs.statSync(dbPath).mode & 0o777;
  if (mode !== 0o600) failures.push(`database file mode is ${mode.toString(8)}, expected 600`);
}

const plaintext = countPlaintextPhi(sqlite);
if (plaintext > 0) failures.push(`${plaintext} plaintext PHI fields remain`);

const vaultDevice = process.env.MEDSCRIPT_LUKS_DEVICE;
if (vaultDevice) {
  try {
    const status = execFileSync('cryptsetup', ['status', vaultDevice], {
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 5000,
    });
    if (!/is active/i.test(status)) failures.push(`LUKS device ${vaultDevice} is not active`);
  } catch {
    failures.push(`LUKS device ${vaultDevice} status unavailable`);
  }
} else {
  console.log('LUKS device not configured; application-layer PHI column and file controls verified.');
}

if (failures.length > 0) {
  console.error('DATABASE AT-REST VERIFICATION FAILED:');
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}

console.log('DATABASE AT-REST VERIFICATION PASSED');
