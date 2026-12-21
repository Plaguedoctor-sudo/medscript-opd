/**
 * DEPRECATED one-off recovery script.
 *
 * It disabled a force-enabled MFA secret and then immediately re-enabled MFA
 * with another generated secret that was never confirmed by a live TOTP code
 * from an authenticator app. That recreated the exact "2FA enabled but not
 * properly activated" state it was intended to repair.
 *
 * Safe recovery path:
 *   1. DOCTOR_PIN='<doctor pin>' npm run security:reset-mfa-enrollment
 *   2. Sign in, then Settings → "Set Up Two-Factor (2FA)" → scan QR → confirm
 *      the live 6-digit code and Doctor PIN.
 */
console.error(
  '[REFUSED] This legacy recovery script performs unenrolled programmatic MFA activation. ' +
    'Run `DOCTOR_PIN=<pin> npm run security:reset-mfa-enrollment`, then enroll 2FA in Settings.'
);
process.exit(2);
