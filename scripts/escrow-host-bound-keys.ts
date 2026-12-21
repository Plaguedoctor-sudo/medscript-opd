import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  combineSecret,
  decryptEscrowBundle,
  encryptEscrowBundle,
  splitSecret,
  type EscrowBundle,
  type EscrowShare,
} from '../src/lib/key-escrow';
import {
  hostBoundBindingPath,
  hostBoundKeyPath,
  readHostId,
} from '../src/lib/host-bound-keys';

const args = process.argv.slice(2);
const force = args.includes('--force');
const mode = args[0];

function readShares(directory: string): EscrowShare[] {
  const files = fs
    .readdirSync(directory)
    .filter((name) => name.startsWith('share-') && name.endsWith('.json'))
    .sort();
  return files.map((name) =>
    JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8')) as EscrowShare
  );
}

function create(): void {
  const directory = process.env.MEDSCRIPT_ESCROW_DIR || path.join(process.cwd(), 'security/escrow');
  const threshold = Number(process.env.MEDSCRIPT_ESCROW_THRESHOLD || '3');
  const total = Number(process.env.MEDSCRIPT_ESCROW_SHARES || '5');
  const kindList = ['session', 'phi'] as const;

  const bundle: EscrowBundle = {
    version: 1,
    createdAt: new Date().toISOString(),
    hostId: readHostId(),
    keys: { session: '', phi: '' },
    bindings: { session: '', phi: '' },
  };

  for (const kind of kindList) {
    const keyPath = hostBoundKeyPath(kind);
    const bindingPath = hostBoundBindingPath(kind);
    if (!fs.existsSync(keyPath) || !fs.existsSync(bindingPath)) {
      throw new Error(`Host-bound ${kind} material is missing. Provision it before escrow.`);
    }
    const key = fs.readFileSync(keyPath, 'utf8').trim();
    if (!/^[0-9a-fA-F]{32,}$/.test(key)) {
      throw new Error(`Host-bound ${kind} key is not a valid hex key`);
    }
    bundle.keys[kind] = key;
    bundle.bindings[kind] = fs.readFileSync(bindingPath, 'utf8').trim();
  }

  const encrypted = encryptEscrowBundle(bundle);
  const shares = splitSecret(encrypted.key, threshold, total, encrypted.sha256);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });

  const bundlePath = path.join(directory, 'bundle.bin');
  if (fs.existsSync(bundlePath) && !force) {
    throw new Error(`Escrow bundle already exists at ${bundlePath}. Pass --force to replace it.`);
  }
  fs.writeFileSync(bundlePath, encrypted.ciphertext, { mode: 0o600 });
  fs.chmodSync(bundlePath, 0o600);

  for (const share of shares) {
    const name = `share-${String(share.x).padStart(2, '0')}-of-${String(total).padStart(2, '0')}.json`;
    const target = path.join(directory, name);
    if (fs.existsSync(target) && !force) {
      throw new Error(`Escrow share already exists at ${target}. Pass --force to replace it.`);
    }
    fs.writeFileSync(target, JSON.stringify(share, null, 2), { mode: 0o600 });
    fs.chmodSync(target, 0o600);
  }

  console.log(`Created ${shares.length} escrow shares in ${directory}.`);
  console.log(`Any ${threshold} shares restore the key bundle. Store shares with separate custodians.`);
}

function restore(): void {
  const sourceIndex = args.indexOf('--from');
  const targetIndex = args.indexOf('--to');
  const source = sourceIndex >= 0 ? args[sourceIndex + 1] : process.env.MEDSCRIPT_ESCROW_DIR;
  const target = targetIndex >= 0 ? args[targetIndex + 1] : process.env.MEDSCRIPT_HOST_BOUND_KEY_DIR;
  if (!source || !target) throw new Error('Provide --from and --to directories.');
  if (!path.isAbsolute(target) || target.includes('..')) {
    throw new Error('Restore target must be an absolute path without traversal.');
  }

  const shares = readShares(source);
  const secret = combineSecret(shares);
  const ciphertext = fs.readFileSync(path.join(source, 'bundle.bin'));
  const bundle = decryptEscrowBundle(ciphertext, secret, shares[0].bundleSha256);

  if (bundle.version !== 1) throw new Error('ESCROW_BUNDLE_VERSION_UNSUPPORTED');
  fs.mkdirSync(target, { recursive: true, mode: 0o700 });

  for (const kind of ['session', 'phi'] as const) {
    const key = bundle.keys[kind];
    const binding = bundle.bindings[kind];
    if (!/^[0-9a-fA-F]{32,}$/.test(key) || !/^[a-f0-9]{64}$/.test(binding)) {
      throw new Error(`Escrow bundle contains invalid ${kind} key material`);
    }
    for (const [file, value] of [
      [path.join(target, `${kind}.key`), key],
      [path.join(target, `${kind}.key.binding`), binding],
    ] as const) {
      if (fs.existsSync(file) && !force) {
        throw new Error(`Refusing to overwrite ${file}. Pass --force to replace it.`);
      }
      fs.writeFileSync(file, value, { mode: 0o600 });
      fs.chmodSync(file, 0o600);
    }
  }

  console.log(`Restored host-bound keys to ${target}.`);
  console.log('Run the rebind script to bind them to the current host before starting the service.');
}

if (mode === '--create') create();
else if (mode === '--restore') restore();
else {
  console.error('Usage: escrow-host-bound-keys.ts --create | --restore [--from DIR] [--to DIR] [--force]');
  process.exit(1);
}
