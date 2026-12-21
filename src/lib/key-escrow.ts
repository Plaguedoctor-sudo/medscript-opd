import crypto from 'crypto';

const FIELD_POLYNOMIAL = 0x11b;
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);

for (let i = 0, value = 1; i < 255; i += 1) {
  EXP[i] = value;
  LOG[value] = i;
  let doubled = value << 1;
  if (doubled & 0x100) doubled ^= FIELD_POLYNOMIAL;
  value = (doubled ^ value) & 0xff;
}
for (let i = 255; i < EXP.length; i += 1) {
  EXP[i] = EXP[i - 255];
}

function multiply(left: number, right: number): number {
  if (left === 0 || right === 0) return 0;
  return EXP[LOG[left] + LOG[right]];
}

function divide(left: number, right: number): number {
  if (right === 0) throw new Error('ESCROW_DIVISION_BY_ZERO');
  if (left === 0) return 0;
  return EXP[(LOG[left] - LOG[right] + 255) % 255];
}

export interface EscrowShare {
  version: 1;
  threshold: number;
  total: number;
  x: number;
  y: string;
  bundleSha256: string;
}

export interface EscrowBundle {
  version: 1;
  createdAt: string;
  hostId: string;
  keys: { session: string; phi: string };
  bindings: { session: string; phi: string };
}

export function splitSecret(
  secret: Uint8Array,
  threshold: number,
  total: number,
  bundleSha256: string
): EscrowShare[] {
  if (secret.length === 0) throw new Error('ESCROW_SECRET_EMPTY');
  if (threshold < 2 || total < threshold || total > 255) {
    throw new Error('ESCROW_SHARE_PARAMETERS_INVALID');
  }
  if (!/^[a-f0-9]{64}$/.test(bundleSha256)) throw new Error('ESCROW_CHECKSUM_INVALID');

  const coefficients = [secret];
  for (let i = 1; i < threshold; i += 1) {
    coefficients.push(new Uint8Array(crypto.randomBytes(secret.length)));
  }

  const shares: EscrowShare[] = [];
  for (let x = 1; x <= total; x += 1) {
    const y = new Uint8Array(secret.length);
    for (let byte = 0; byte < secret.length; byte += 1) {
      let value = 0;
      let power = 1;
      for (const coefficient of coefficients) {
        value ^= multiply(coefficient[byte], power);
        power = multiply(power, x);
      }
      y[byte] = value;
    }
    shares.push({
      version: 1,
      threshold,
      total,
      x,
      y: Buffer.from(y).toString('base64'),
      bundleSha256,
    });
  }
  return shares;
}

export function combineSecret(shares: EscrowShare[]): Uint8Array {
  if (shares.length < 2) throw new Error('ESCROW_TOO_FEW_SHARES');
  const first = shares[0];
  if (first.threshold < 2 || shares.length < first.threshold) {
    throw new Error('ESCROW_THRESHOLD_NOT_MET');
  }
  for (const share of shares) {
    if (
      share.version !== 1 ||
      share.threshold !== first.threshold ||
      share.total !== first.total ||
      share.bundleSha256 !== first.bundleSha256 ||
      share.x < 1 ||
      share.x > first.total
    ) {
      throw new Error('ESCROW_SHARES_INCOMPATIBLE');
    }
  }
  if (new Set(shares.map((share) => share.x)).size !== shares.length) {
    throw new Error('ESCROW_DUPLICATE_SHARE');
  }

  const yValues = shares.map((share) => new Uint8Array(Buffer.from(share.y, 'base64')));
  const length = yValues[0].length;
  if (length === 0 || yValues.some((value) => value.length !== length)) {
    throw new Error('ESCROW_SHARE_LENGTH_INVALID');
  }

  const secret = new Uint8Array(length);
  for (let byte = 0; byte < length; byte += 1) {
    let value = 0;
    for (let i = 0; i < shares.length; i += 1) {
      let basis = 1;
      for (let j = 0; j < shares.length; j += 1) {
        if (i === j) continue;
        basis = multiply(basis, divide(shares[j].x, shares[i].x ^ shares[j].x));
      }
      value ^= multiply(yValues[i][byte], basis);
    }
    secret[byte] = value;
  }
  return secret;
}

export function encryptEscrowBundle(bundle: EscrowBundle): { ciphertext: Buffer; key: Uint8Array; sha256: string } {
  const key = new Uint8Array(crypto.randomBytes(32));
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(key), iv);
  const payload = Buffer.concat([cipher.update(JSON.stringify(bundle), 'utf8'), cipher.final()]);
  const ciphertext = Buffer.concat([iv, cipher.getAuthTag(), payload]);
  return {
    ciphertext,
    key,
    sha256: crypto.createHash('sha256').update(ciphertext).digest('hex'),
  };
}

export function decryptEscrowBundle(ciphertext: Buffer, key: Uint8Array, expectedSha256: string): EscrowBundle {
  const actualSha256 = crypto.createHash('sha256').update(ciphertext).digest('hex');
  if (actualSha256.length !== expectedSha256.length ||
      !crypto.timingSafeEqual(Buffer.from(actualSha256), Buffer.from(expectedSha256))) {
    throw new Error('ESCROW_BUNDLE_CHECKSUM_MISMATCH');
  }
  if (ciphertext.length < 29) throw new Error('ESCROW_BUNDLE_INVALID');

  const iv = ciphertext.subarray(0, 12);
  const tag = ciphertext.subarray(12, 28);
  const payload = ciphertext.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key), iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(payload), decipher.final()]).toString('utf8');
  return JSON.parse(plain) as EscrowBundle;
}
