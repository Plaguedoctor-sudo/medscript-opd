#!/usr/bin/env tsx
/**
 * Audits the doctor signing-key store: SQLite public-key registry vs external
 * private-key custody files. Fails closed on any mismatch so clinical sealing
 * never proceeds with an unregistered or substituted key.
 *
 * Usage:
 *   npx tsx scripts/doctor-key-audit.ts            # read-only audit (exit 1 on problems)
 *   MEDSCRIPT_DOCTOR_KEY_DIR=/path npx tsx scripts/doctor-key-audit.ts
 */
import crypto from 'crypto';
import { sqlite } from '../src/db';
import { doctorKeyDirectory, readDoctorPrivateKey } from '../src/lib/doctor-key-store';

const rows = sqlite
  .prepare('SELECT doctor_user_id, doctor_reg_no, public_key_pem, encrypted_private_key, fingerprint_sha256 FROM doctor_signing_keys ORDER BY doctor_user_id')
  .all() as Array<{
  doctor_user_id: number;
  doctor_reg_no: string;
  public_key_pem: string;
  encrypted_private_key: string;
  fingerprint_sha256: string;
}>;

function fingerprint(pem: string): string {
  return crypto.createHash('sha256').update(pem).digest('hex').slice(0, 16);
}

console.log(`Doctor key custody directory: ${doctorKeyDirectory()}`);
console.log(`Registered doctor keys: ${rows.length}`);

let problems = 0;
for (const r of rows) {
  let privatePem: string | null = null;
  try {
    privatePem = readDoctorPrivateKey(r.doctor_user_id);
  } catch (err) {
    console.error(`[CORRUPT] doctor ${r.doctor_user_id}: ${(err as Error).message}`);
    problems++;
    continue;
  }

  if (!privatePem) {
    if (r.encrypted_private_key) {
      console.log(`[LEGACY] doctor ${r.doctor_user_id}: private key still encrypted in SQLite; run the app once to migrate to external custody.`);
    } else {
      console.error(`[MISSING] doctor ${r.doctor_user_id}: registered public key has no external private key file.`);
      problems++;
    }
    continue;
  }

  const derived = crypto.createPublicKey(privatePem).export({ type: 'spki', format: 'pem' }).toString();
  const derivedFp = fingerprint(derived);
  if (derivedFp !== r.fingerprint_sha256 || derived !== r.public_key_pem) {
    console.error(
      `[MISMATCH] doctor ${r.doctor_user_id}: external key fingerprint ${derivedFp} != registered ${r.fingerprint_sha256}.\n` +
      '  Do NOT overwrite keys. Restore the matching key file and database from the same verified backup, or rotate the doctor key deliberately.'
    );
    problems++;
    continue;
  }
  console.log(`[OK] doctor ${r.doctor_user_id} (${r.doctor_reg_no}): ${derivedFp}`);
}

if (problems > 0) {
  console.error(`\nAUDIT FAILED: ${problems} problem(s). Clinical sealing is unsafe until resolved.`);
  process.exit(1);
}
console.log('\nAUDIT PASSED: external key files match the registered public keys.');
