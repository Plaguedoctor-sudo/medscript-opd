import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  hostBoundBindingPath,
  hostBoundKeyPath,
  hostBindingSignature,
  readHostId,
} from '../src/lib/host-bound-keys';

const hostId = readHostId();
const keyDirectory = path.dirname(hostBoundKeyPath('session'));

fs.mkdirSync(keyDirectory, { recursive: true, mode: 0o700 });

for (const kind of ['session', 'phi'] as const) {
  const keyPath = hostBoundKeyPath(kind);
  const bindingPath = hostBoundBindingPath(kind);

  if (fs.existsSync(keyPath) || fs.existsSync(bindingPath)) {
    console.error(`Refusing to overwrite existing key material at ${keyPath}`);
    process.exit(1);
  }

  const key = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(keyPath, key, { mode: 0o600 });
  fs.writeFileSync(bindingPath, hostBindingSignature(key, hostId), { mode: 0o600 });
  console.log(`Provisioned host-bound ${kind} key at ${keyPath}`);
}

console.log('Set MEDSCRIPT_HOST_BOUND_KEYS=true to use these keys when no KMS device is available.');
