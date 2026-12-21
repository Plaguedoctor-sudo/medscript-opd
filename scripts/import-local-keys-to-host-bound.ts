import fs from 'fs';
import path from 'path';
import {
  hostBindingSignature,
  hostBoundBindingPath,
  hostBoundKeyPath,
  readHostId,
} from '../src/lib/host-bound-keys';

const root = path.resolve(__dirname, '..');
const envPath = process.env.MEDSCRIPT_LOCAL_KMS_ENV || path.join(root, 'security/local-kms.env');
const force = process.argv.includes('--force');
const hostId = readHostId();

const values = new Map<string, string>();
for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const separator = trimmed.indexOf('=');
  if (separator < 0) continue;
  values.set(trimmed.slice(0, separator), trimmed.slice(separator + 1).trim());
}

const sources: Array<{ kind: 'session' | 'phi'; name: string }> = [
  { kind: 'session', name: 'MEDSCRIPT_KMS_KEY' },
  { kind: 'phi', name: 'MEDSCRIPT_PHI_KEY' },
];

for (const source of sources) {
  const key = values.get(source.name) || '';
  if (!/^[0-9a-fA-F]{32,}$/.test(key)) {
    throw new Error(`Invalid or missing ${source.name} in ${envPath}`);
  }
  for (const target of [hostBoundKeyPath(source.kind), hostBoundBindingPath(source.kind)]) {
    if (fs.existsSync(target) && !force) {
      throw new Error(`Refusing to overwrite ${target}. Pass --force to replace it.`);
    }
  }
  fs.mkdirSync(path.dirname(hostBoundKeyPath(source.kind)), { recursive: true, mode: 0o700 });
  fs.writeFileSync(hostBoundKeyPath(source.kind), key, { mode: 0o600 });
  fs.writeFileSync(hostBoundBindingPath(source.kind), hostBindingSignature(key, hostId), {
    mode: 0o600,
  });
  fs.chmodSync(hostBoundKeyPath(source.kind), 0o600);
  fs.chmodSync(hostBoundBindingPath(source.kind), 0o600);
  console.log(`Imported ${source.name} as the host-bound ${source.kind} key.`);
}

console.log('Existing ciphertext and seals remain decryptable with these keys.');
