/**
 * Sanitizes client-side ephemeral storage and runtime caches upon Desk Lock or Logout.
 * Prevents post-session memory/cache extraction (CWE-312 / NIST SP 800-88 client guidance).
 */
export async function sanitizeClientSession(options: { clearDrafts?: boolean } = {}): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    // 1. Clear session storage completely
    window.sessionStorage.clear();

    // 2. On desk lock or full logout, clear sensitive prescription drafts and patient keys from localStorage
    if (options.clearDrafts) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && (key.startsWith('medscript_') || key.includes('draft_') || key.includes('patient_'))) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        window.localStorage.removeItem(key);
      }
    }

    // 3. Clear non-static caches (e.g. runtime or cached API data)
    if ('caches' in window) {
      const cacheNames = await window.caches.keys();
      for (const name of cacheNames) {
        if (name.includes('runtime') || name.includes('api') || name.includes('data')) {
          await window.caches.delete(name);
        }
      }
    }
  } catch (err) {
    console.warn('Failed to completely sanitize client session:', err);
  }
}
