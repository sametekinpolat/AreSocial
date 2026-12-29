/**
 * Email addresses one sign-in page leaves for the next, instead of in the
 * page's address, where the browser's history and server logs would keep them
 * (#487). Kept for this tab only: in memory, and in `sessionStorage` for a
 * reload. A browser that blocks storage only loses them on a reload.
 *
 * `verify`: waiting for its confirmation link. `login`: to fill in at login.
 */
type Purpose = "verify" | "login";
const storageKey = (purpose: Purpose) => `aresocial.email.${purpose}`;
const memory = new Map<Purpose, string>();

/** Only from the browser: on the server, `memory` would be shared by everyone. */
export function savePendingEmail(purpose: Purpose, email: string) {
  memory.set(purpose, email);
  try {
    sessionStorage.setItem(storageKey(purpose), email);
  } catch {
    // Blocked or full: memory has it.
  }
}

export function pendingEmail(purpose: Purpose): string | null {
  const kept = memory.get(purpose);
  if (kept) return kept;
  try {
    return sessionStorage.getItem(storageKey(purpose));
  } catch {
    return null;
  }
}

export function clearPendingEmail(...purposes: Purpose[]) {
  for (const purpose of purposes) {
    memory.delete(purpose);
    try {
      sessionStorage.removeItem(storageKey(purpose));
    } catch {
      // Blocked: nothing was stored.
    }
  }
}
