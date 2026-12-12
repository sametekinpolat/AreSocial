import { createApiClient } from "@aresocial/shared/client";
import { API_URL } from "@/lib/config";
import { secureTokens } from "@/lib/secure-tokens";

/** Listeners told when the server ends the session (refresh refused). */
const signedOutListeners = new Set<() => void>();

export function onSignedOut(listener: () => void) {
  signedOutListeners.add(listener);
  return () => {
    signedOutListeners.delete(listener);
  };
}

/** The one API client of the app (#162). */
export const api = createApiClient({
  baseUrl: API_URL,
  tokens: secureTokens,
  onSignedOut: () => signedOutListeners.forEach((listener) => listener()),
});
