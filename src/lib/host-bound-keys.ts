import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DEFAULT_KEY_DIR = '/etc/medscript/sealed-keys';
const DEFAULT_HOST_ID_PATH = '/etc/machine-id';
const MIN_KEY_LENGTH = 32;

export type HostBoundKeyKind = 'session' | 'phi';

function isHexKey(value: string): boolean {
  return /^[0-9a-fA-F]+$/.test(value) && value.length >= MIN_KEY_LENGTH;
}

function keyDirectory(): string {
  const configured = process.env.MEDSCRIPT_HOST_BOUND_KEY_DIR?.trim() || DEFAULT_KEY_DIR;
  if (!path.isAbsolute(configured) || configured.includes('..')) {
    throw new Error('HOST_BOUND_KEY_DIR_INVALID');
  }
  return path.normalize(configured);
}

function keyFileName(kind: HostBoundKeyKind): string {
  if (kind === 'session') return 'session.key';
  if (kind === 'phi') return 'phi.key';
  throw new Error('HOST_BOUND_KEY_KIND_INVALID');
}

export function hostBoundKeyPath(kind: HostBoundKeyKind): string {
  return path.join(keyDirectory(), keyFileName(kind));
}

export function hostBoundBindingPath(kind: HostBoundKeyKind): string {
  return `${hostBoundKeyPath(kind)}.binding`;
}

export function readHostId(): string {
  const configured = process.env.MEDSCRIPT_HOST_ID_PATH?.trim() || DEFAULT_HOST_ID_PATH;
  if (!path.isAbsolute(configured) || configured.includes('..')) {
    throw new Error('HOST_BOUND_ID_PATH_INVALID');
  }
  const hostId = fs
    .readFileSync(/* turbopackIgnore: true */ configured, 'utf8')
    .trim();
  if (!hostId) throw new Error('HOST_BOUND_ID_UNAVAILABLE');
  return hostId;
}

export function hostBindingSignature(key: string, hostId: string): string {
  return crypto.createHmac('sha256', key).update(hostId, 'utf8').digest('hex');
}

export function readHostBoundKey(kind: HostBoundKeyKind): string | null {
  if (process.env.MEDSCRIPT_HOST_BOUND_KEYS?.trim() !== 'true') return null;

  const keyPath = hostBoundKeyPath(kind);
  if (!fs.existsSync(/* turbopackIgnore: true */ keyPath)) return null;
  const stats = fs.lstatSync(/* turbopackIgnore: true */ keyPath);
  if (!stats.isFile() || stats.isSymbolicLink() || (stats.mode & 0o077) !== 0) {
    throw new Error('HOST_BOUND_KEY_PERMISSIONS_INVALID');
  }

  const key = fs.readFileSync(/* turbopackIgnore: true */ keyPath, 'utf8').trim();
  if (!isHexKey(key)) throw new Error('HOST_BOUND_KEY_INVALID');

  const bindingPath = hostBoundBindingPath(kind);
  const bindingStats = fs.lstatSync(/* turbopackIgnore: true */ bindingPath);
  if (!bindingStats.isFile() || bindingStats.isSymbolicLink() || (bindingStats.mode & 0o077) !== 0) {
    throw new Error('HOST_BOUND_BINDING_PERMISSIONS_INVALID');
  }

  const expected = hostBindingSignature(key, readHostId());
  const actual = fs
    .readFileSync(/* turbopackIgnore: true */ bindingPath, 'utf8')
    .trim()
    .toLowerCase();
  if (actual.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) {
    throw new Error('HOST_BOUND_KEY_BINDING_MISMATCH');
  }

  return key;
}
