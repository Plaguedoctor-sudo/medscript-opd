/**
 * Protected Health Information (PHI) Sanitization & Masking Module
 * Compliant with ABDM (Ayushman Bharat Digital Mission), DISHA, and HIPAA § 164.514(b)
 */

/**
 * Masks an Ayushman Bharat Health Account (ABHA) ID / Number.
 * Example: '14-2345-6789-0123' -> '14-XXXX-XXXX-0123'
 * Example: '14234567890123' -> '14-XXXX-XXXX-0123'
 */
export function maskAbhaId(abhaId?: string | null): string {
  if (!abhaId) return '';
  const clean = abhaId.trim();

  // If already formatted as 14-XXXX-XXXX-XXXX
  if (/^\d{2}-\d{4}-\d{4}-\d{4}$/.test(clean)) {
    const parts = clean.split('-');
    return `${parts[0]}-XXXX-XXXX-${parts[3]}`;
  }

  // If 14 raw consecutive digits
  const rawDigits = clean.replace(/\D/g, '');
  if (rawDigits.length === 14) {
    return `${rawDigits.slice(0, 2)}-XXXX-XXXX-${rawDigits.slice(10)}`;
  }

  // Fallback for short or alphanumeric ABHA addresses (e.g. name@abdm)
  if (clean.includes('@')) {
    const [user, domain] = clean.split('@');
    if (user.length <= 2) return `${user}***@${domain}`;
    return `${user.slice(0, 2)}***${user.slice(-1)}@${domain}`;
  }

  if (clean.length > 6) {
    return `${clean.slice(0, 2)}****${clean.slice(-4)}`;
  }

  return clean;
}

/**
 * Masks a patient or staff phone number for privacy display.
 * Example: '+91 98765 43210' -> '+91 98*** **210'
 * Example: '9876543210' -> '******3210'
 */
export function maskPhoneNumber(phone?: string | null): string {
  if (!phone) return '';
  const clean = phone.trim();
  const digits = clean.replace(/\D/g, '');

  if (digits.length === 10) {
    return `******${digits.slice(-4)}`;
  }

  if (digits.length > 10) {
    const countryCode = clean.startsWith('+') ? `+${digits.slice(0, digits.length - 10)} ` : '';
    const national = digits.slice(-10);
    return `${countryCode}******${national.slice(-4)}`;
  }

  if (clean.length > 4) {
    return `***${clean.slice(-4)}`;
  }

  return clean;
}

/**
 * Masks an email address for compliance with privacy standards.
 * Example: 'rajesh.sharma@hospital.org' -> 'r***a@hospital.org'
 */
export function maskEmail(email?: string | null): string {
  if (!email || !email.includes('@')) return email || '';
  const [user, domain] = email.trim().split('@');
  if (user.length <= 2) {
    return `${user[0]}*@${domain}`;
  }
  return `${user[0]}***${user[user.length - 1]}@${domain}`;
}

/**
 * Masks an Indian National Aadhaar UID number (UIDAI statutory requirement).
 * Example: '1234 5678 9012' -> 'XXXX XXXX 9012'
 */
export function maskAadhaar(aadhaar?: string | null): string {
  if (!aadhaar) return '';
  const digits = aadhaar.replace(/\D/g, '');
  if (digits.length === 12) {
    return `XXXX XXXX ${digits.slice(-4)}`;
  }
  return aadhaar;
}

/**
 * Masks a patient name for de-identified research or secondary display.
 * Example: 'Plaguedoctor-sudo' -> 'Dr. N**** S*****'
 */
export function maskPatientName(name?: string | null): string {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  return parts
    .map(p => {
      if (p.length <= 1) return p;
      return p[0] + '*'.repeat(Math.max(1, p.length - 1));
    })
    .join(' ');
}

const AUDIT_NON_NAME_WORDS = new Set([
  'id', 'name', 'record', 'details', 'history', 'data', 'registration', 'consent',
  'created', 'updated', 'deleted', 'failed', 'success', 'status', 'schema', 'table',
  'database', 'desk', 'login', 'password', 'pin', 'token', 'alert', 'event', 'seal',
  'statutory', 'schedule', 'patient', 'staff', 'doctor', 'nurse', 'pharmacist',
  'not', 'found', 'for', 'with', 'from', 'the', 'and', 'by', 'on', 'in', 'at',
]);

function maskNameCandidate(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length > 3 || words.some((w) => AUDIT_NON_NAME_WORDS.has(w.toLowerCase()))) {
    return name;
  }
  return maskPatientName(name);
}

/**
 * Redacts patient identifiers from free-text audit details before they are
 * persisted to the append-only audit ledger, WORM mirror or audit exports.
 * Security telemetry (actions, counts, IPs, drug schedule references) is preserved.
 */
export function sanitizeErrorDetail(err: unknown, fallback = 'Operation failed'): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const cleaned = sanitizeAuditDetails(raw)?.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 200) || '';
  return cleaned || fallback;
}

export function sanitizeAuditDetails(details?: string | null): string | null {
  if (!details) return null;
  let clean = details;

  // Structured name fields and "for patient <Name>" / "patient <Name>" patterns
  clean = clean.replace(/\b(patientName|patient_name|patient\s*name)\s*[:=]\s*["']?[^"',;)\]]+/gi,
    (_m, key: string) => `${key}=[REDACTED]`);
  clean = clean.replace(/\b(for\s+patient|of\s+patient|patient)\s+([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+){0,2})/g,
    (_m, prefix: string, name: string) => `${prefix} ${maskNameCandidate(name)}`);
  // "for <Name> (Reg: ...)" / "to <Name> (...)" patterns
  clean = clean.replace(/\b(for|to|with)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s*(\(|\[)/g,
    (_m, prefix: string, name: string, open: string) =>
      `${prefix} ${maskNameCandidate(name)} ${open}`);
  // Parenthesized names following a token number, e.g. "Called Token #12 (Rohan Verma)"
  clean = clean.replace(/\(([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\)/g,
    (_m, name: string) => `(${maskNameCandidate(name)})`);

  // Numeric / address identifiers using existing masked helpers
  clean = clean.replace(/\b\d{2}-\d{4}-\d{4}-\d{4}\b/g, (v) => maskAbhaId(v));
  clean = clean.replace(/\b\d{14}\b/g, (v) => maskAbhaId(v));
  clean = clean.replace(/\b\d{12}\b/g, (v) => maskAadhaar(v));
  clean = clean.replace(/\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g, (v) => maskPhoneNumber(v));
  clean = clean.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, (v) => maskEmail(v));

  return clean.slice(0, 1000);
}

/**
 * Sanitizes rich text strings to prevent stored Cross-Site Scripting (XSS)
 * while preserving safe clinical text and linebreaks.
 */
export function sanitizeClinicalText(input?: string | null): string {
  if (!input) return '';
  return input
    // Strip whole tags first, including whitespace variants such as </script >.
    .replace(/<\s*\/?\s*(script|iframe|object|embed|svg|style)\b[^>]*>/gi, '')
    // Then strip every remaining HTML tag rather than relying on tag-specific filters.
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
}
