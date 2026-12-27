/**
 * Client-side login UX helpers. These only reduce typos and accidental lockouts;
 * all authentication, policy and rate-limit decisions remain server-side.
 */

export function parseLockoutSeconds(error: string | null | undefined): number {
  if (!error) return 0;
  const seconds = error.match(/retry in (\d+)\s+second/i);
  if (seconds) return Math.min(3600, Math.max(1, Number(seconds[1])));
  const minutes = error.match(/locked for (\d+)\s+minute/i);
  if (minutes) return Math.min(3600, Math.max(1, Number(minutes[1]) * 60));
  return 0;
}

/** PINs are numeric; blocking stray printable keys avoids burning rate-limit attempts. */
export function isPinKeyAllowed(event: {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return true;
  if (event.key.length !== 1) return true; // navigation, Backspace, Tab, Enter, etc.
  return event.key >= '0' && event.key <= '9';
}

export function setupPasswordHints(password: string, confirmPassword: string) {
  const hasLength = password.length >= 8;
  const hasComplexity = /[a-zA-Z]/.test(password) && /\d/.test(password);
  const matches = Boolean(password) && password === confirmPassword;
  return [
    { label: 'At least 8 characters', met: hasLength },
    { label: 'Letters and numbers', met: hasComplexity },
    { label: 'Confirmation matches', met: matches },
  ];
}
