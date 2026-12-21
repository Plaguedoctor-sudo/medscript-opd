/**
 * DEPRECATED — programmatic MFA activation is no longer permitted.
 *
 * A previous version of this script flipped `mfa_enabled = 1` with a freshly
 * generated secret and wrote the plaintext secret/recovery codes to disk. The
 * secret was never enrolled in any authenticator app, which locked doctors out
 * of the consultation desk and left the system in a state where no proper
 * activation was possible.
 *
 * 2FA is now activated only through the in-app enrollment flow:
 *   Settings → "Set Up Two-Factor (2FA)" → scan QR → confirm live TOTP + Doctor PIN
 *
 * The server keeps the pending enrollment state, binds it to the doctor session,
 * rate-limits verification and emits MFA_SETUP / MFA_ENABLED audit events.
 *
 * If this machine is currently stuck with an unenrolled programmatic secret,
 * recover it with `npm run security:reset-mfa-enrollment` (requires Doctor PIN)
 * and then enroll through Settings.
 */
console.error(
  '[REFUSED] npm run security:enable-mfa is deprecated. Programmatic activation ' +
    'creates an unenrolled 2FA secret and locks doctors out.\n' +
    'Activate 2FA from Settings → "Set Up Two-Factor (2FA)" instead.\n' +
    'If 2FA is already force-enabled without an authenticator, run ' +
    '`npm run security:reset-mfa-enrollment` with DOCTOR_PIN set, then enroll in Settings.'
);
process.exit(2);
