import { createApiClient } from "@aresocial/shared/client";
import { API_URL } from "@/lib/config";
import { secureTokens } from "@/lib/secure-tokens";

/** Listeners told when the server ends the session (refresh refused), with its reason (#303). */
const signedOutListeners = new Set<(message: string) => void>();

export function onSignedOut(listener: (message: string) => void) {
  signedOutListeners.add(listener);
  return () => {
    signedOutListeners.delete(listener);
  };
}

/** The one API client of the app (#162). */
export const api = createApiClient({
  baseUrl: API_URL,
  tokens: secureTokens,
  onSignedOut: (message) => signedOutListeners.forEach((listener) => listener(message)),
});
