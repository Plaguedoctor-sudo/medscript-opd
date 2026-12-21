import fs from 'fs';
import {
  hostBindingSignature,
  hostBoundBindingPath,
  hostBoundKeyPath,
  readHostId,
} from '../src/lib/host-bound-keys';

const force = process.argv.includes('--force');
const hostId = readHostId();

for (const kind of ['session', 'phi'] as const) {
  const keyPath = hostBoundKeyPath(kind);
  const bindingPath = hostBoundBindingPath(kind);

  if (!fs.existsSync(keyPath)) {
    throw new Error(`Host-bound ${kind} key is missing at ${keyPath}`);
  }
  if (fs.existsSync(bindingPath) && !force) {
    throw new Error(`Binding already exists at ${bindingPath}. Pass --force to replace it.`);
  }

  const key = fs.readFileSync(keyPath, 'utf8').trim();
  if (!/^[0-9a-fA-F]{32,}$/.test(key)) {
    throw new Error(`Host-bound ${kind} key is not a valid hex key`);
  }

  fs.writeFileSync(bindingPath, hostBindingSignature(key, hostId), { mode: 0o600 });
  fs.chmodSync(bindingPath, 0o600);
  console.log(`Rebound ${kind} key to the current host at ${bindingPath}`);
}

console.log('Key material was not regenerated. Existing ciphertext and seals remain valid.');
