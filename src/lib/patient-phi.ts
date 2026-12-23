import { decryptPhi } from './crypto-storage';

export interface PatientPhiFields {
  name?: string | null;
  phone?: string | null;
  abhaId?: string | null;
  abhaAddress?: string | null;
  bloodGroup?: string | null;
  allergies?: string | null;
  address?: string | null;
  city?: string | null;
  regNo?: string | null;
}

/**
 * Idempotently decrypts patient PHI fields while preserving plaintext values.
 */
export function decryptPatientFields<T extends PatientPhiFields>(patient: T): T {
  const out: PatientPhiFields = { ...patient };
  if ('name' in patient && patient.name !== undefined) {
    out.name = patient.name ? decryptPhi(patient.name) : patient.name;
  }
  if ('phone' in patient && patient.phone !== undefined) {
    out.phone = decryptPhi(patient.phone);
  }
  if ('abhaId' in patient && patient.abhaId !== undefined) {
    out.abhaId = decryptPhi(patient.abhaId);
  }
  if ('abhaAddress' in patient && patient.abhaAddress !== undefined) {
    out.abhaAddress = decryptPhi(patient.abhaAddress);
  }
  if ('bloodGroup' in patient && patient.bloodGroup !== undefined) {
    out.bloodGroup = patient.bloodGroup ? decryptPhi(patient.bloodGroup) : patient.bloodGroup;
  }
  if ('allergies' in patient && patient.allergies !== undefined) {
    out.allergies = patient.allergies ? decryptPhi(patient.allergies) : patient.allergies;
  }
  if ('address' in patient && patient.address !== undefined) {
    out.address = patient.address ? decryptPhi(patient.address) : patient.address;
  }
  if ('city' in patient && patient.city !== undefined) {
    out.city = patient.city ? decryptPhi(patient.city) : patient.city;
  }
  return out as T;
}

/**
 * Matches a user search query against decrypted patient identifiers and optional record fields.
 */
export function matchesPatientQuery(
  patient: PatientPhiFields,
  query: string,
  extraFields: Array<string | null | undefined> = []
): boolean {
  const clean = query.trim().toLowerCase();
  if (!clean) return true;

  let hyphenated = clean;
  if (/^\d{9,}$/.test(clean)) {
    hyphenated = `${clean.slice(0, 8)}-${clean.slice(8)}`;
  }
  const digitsOnly = clean.replace(/\D/g, '');

  const candidates = [
    patient.name,
    patient.phone,
    patient.abhaId,
    patient.abhaAddress,
    patient.regNo,
    ...extraFields,
  ];

  for (const field of candidates) {
    if (!field) continue;
    const lower = field.toLowerCase();
    if (lower.includes(clean) || (hyphenated !== clean && lower.includes(hyphenated))) {
      return true;
    }
  }

  if (digitsOnly.length >= 3 && patient.phone) {
    const phoneDigits = patient.phone.replace(/\D/g, '');
    if (phoneDigits.includes(digitsOnly)) return true;
  }

  return false;
}
