import crypto from 'crypto';
import QRCode from 'qrcode';

/**
 * Standard RFC 4648 Base32 alphabet
 */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Generates a clean base64 data URL for an offline QR code
 */
export async function generateQrCodeDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    margin: 2,
    width: 256,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

/**
 * Generates a cryptographically random Base32 secret string (20 bytes = 160 bits, standard for TOTP)
 */
export function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = '';
  for (let i = 0; i < bytes.length; i++) {
    bits += bytes[i].toString(2).padStart(8, '0');
  }

  let secret = '';
  for (let i = 0; i + 5 <= bits.length; i += 5) {
    const chunk = bits.substring(i, i + 5);
    const index = parseInt(chunk, 2);
    secret += BASE32_ALPHABET[index];
  }

  return secret;
}

/**
 * Decodes a Base32 string into a Buffer
 */
export function decodeBase32(encoded: string): Buffer {
  const clean = encoded.toUpperCase().replace(/[\s=-]/g, '');
  let bits = '';

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    const val = BASE32_ALPHABET.indexOf(char);
    if (val === -1) {
      throw new Error(`Invalid Base32 character: ${char}`);
    }
    bits += val.toString(2).padStart(5, '0');
  }

  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.substring(i, i + 8), 2));
  }

  return Buffer.from(bytes);
}

/**
 * Computes a 6-digit TOTP code for a given secret at a specific time counter
 * Follows RFC 6238 (TOTP) and RFC 4226 (HOTP)
 */
export function generateTotpCode(secret: string, timestampMs = Date.now(), timeStepSeconds = 30): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(timestampMs / 1000 / timeStepSeconds);

  // Buffer representation of 64-bit integer (big-endian)
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', key).update(counterBuffer).digest();

  // Dynamic truncation
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % 1000000;
  return otp.toString().padStart(6, '0');
}

/**
 * Verifies a user-entered TOTP token with ± 1 time-step drift tolerance (± 30 seconds)
 */
export function verifyTotpToken(
  token: string,
  secret: string,
  timestampMs = Date.now(),
  window = 1
): boolean {
  if (!token || !secret) return false;
  const cleanToken = token.trim();
  if (cleanToken.length !== 6 || !/^\d{6}$/.test(cleanToken)) return false;

  for (let i = -window; i <= window; i++) {
    const time = timestampMs + i * 30 * 1000;
    const expected = generateTotpCode(secret, time);
    if (crypto.timingSafeEqual(Buffer.from(cleanToken), Buffer.from(expected))) {
      return true;
    }
  }

  return false;
}

/**
 * Generates an OTP Auth URI compatible with Google Authenticator, Authy, Aegis, 1Password, etc.
 */
export function getOtpAuthUrl({
  issuer = 'MedScript OPD',
  accountName,
  secret,
}: {
  issuer?: string;
  accountName: string;
  secret: string;
}): string {
  const encodedIssuer = encodeURIComponent(issuer);
  const encodedAccount = encodeURIComponent(accountName);
  return `otpauth://totp/${encodedIssuer}:${encodedAccount}?secret=${secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
}

/**
 * Generates single-use emergency backup recovery scratch codes with 80-bit entropy (SEC-07).
 * Formatted into distinct alphanumeric segments: "XXXX-XXXX-XXXX-XXXX-XXXX".
 * Protected by memory-hard scrypt KDF with per-code cryptographic salt.
 */
export function generateEmergencyBackupCodes(count = 5): { rawCodes: string[]; hashedCodes: string[] } {
  const rawCodes: string[] = [];
  const hashedCodes: string[] = [];

  for (let i = 0; i < count; i++) {
    // 10 bytes = 80 bits of cryptographic entropy
    const bytes = crypto.randomBytes(10).toString('hex').toUpperCase();
    const formatted = `${bytes.slice(0, 4)}-${bytes.slice(4, 8)}-${bytes.slice(8, 12)}-${bytes.slice(12, 16)}-${bytes.slice(16, 20)}`;
    rawCodes.push(formatted);
    hashedCodes.push(hashBackupCode(formatted));
  }

  return { rawCodes, hashedCodes };
}

/**
 * Hashes a backup recovery code using memory-hard scrypt KDF (N=16384, r=8, p=1).
 * Output format: `scrypt:v1:<saltHex>:<hashHex>`
 */
export function hashBackupCode(code: string): string {
  const clean = code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(`medscript:backup:${clean}`, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  });
  return `scrypt:v1:${salt}:${derived.toString('hex')}`;
}

/**
 * Constant-time verification of an emergency backup code against a stored hash.
 * Supports modern scrypt KDF with transparent fallback for legacy SHA-256 hashes.
 */
export function verifyBackupCodeAgainstHash(inputCode: string, storedHash: string): boolean {
  if (!inputCode || !storedHash) return false;
  const clean = inputCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

  // Modern scrypt format
  if (storedHash.startsWith('scrypt:v1:')) {
    const parts = storedHash.split(':');
    if (parts.length === 4) {
      const salt = parts[2];
      const expectedHex = parts[3];
      const derived = crypto.scryptSync(`medscript:backup:${clean}`, salt, 32, {
        N: 16384,
        r: 8,
        p: 1,
        maxmem: 32 * 1024 * 1024,
      });
      const derivedBuf = Buffer.from(derived.toString('hex'), 'utf8');
      const expBuf = Buffer.from(expectedHex, 'utf8');
      return derivedBuf.length === expBuf.length && crypto.timingSafeEqual(derivedBuf, expBuf);
    }
    return false;
  }

  // Legacy SHA-256 backward-compatibility fallback
  try {
    const legacyHash = crypto.createHash('sha256').update(`medscript:backup:${clean}`).digest('hex');
    const legacyBuf = Buffer.from(legacyHash, 'utf8');
    const storedBuf = Buffer.from(storedHash, 'utf8');
    return storedBuf.length === legacyBuf.length && crypto.timingSafeEqual(storedBuf, legacyBuf);
  } catch {
    return false;
  }
}

/**
 * Verifies and consumes a single-use backup code from stored hashed codes.
 */
export function verifyAndConsumeBackupCode(
  inputCode: string,
  storedHashedCodesJson: string | null | undefined
): { valid: boolean; remainingHashedCodesJson: string } {
  if (!storedHashedCodesJson) {
    return { valid: false, remainingHashedCodesJson: '[]' };
  }

  try {
    const hashes: string[] = JSON.parse(storedHashedCodesJson);
    if (!Array.isArray(hashes) || hashes.length === 0) {
      return { valid: false, remainingHashedCodesJson: '[]' };
    }

    const index = hashes.findIndex((h) => verifyBackupCodeAgainstHash(inputCode, h));

    if (index !== -1) {
      // Consume the code
      hashes.splice(index, 1);
      return { valid: true, remainingHashedCodesJson: JSON.stringify(hashes) };
    }

    return { valid: false, remainingHashedCodesJson: storedHashedCodesJson };
  } catch {
    return { valid: false, remainingHashedCodesJson: '[]' };
  }
}
