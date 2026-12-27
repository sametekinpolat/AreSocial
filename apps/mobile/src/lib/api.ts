import { createApiClient, type FetchLike } from "@aresocial/shared/client";
import { buildRefused, refusedResponse, updateRequired } from "@/lib/app-update";
import { API_URL, BUILD_HEADERS } from "@/lib/config";
import { secureTokens } from "@/lib/secure-tokens";

/** Listeners told when the server ends the session (refresh refused), with its reason (#303). */
const signedOutListeners = new Set<(message: string) => void>();

export function onSignedOut(listener: (message: string) => void) {
  signedOutListeners.add(listener);
  return () => {
    signedOutListeners.delete(listener);
  };
}

/** What still works for a build that is too old, like `anyBuild` on the server (#432). */
const ALWAYS_WORKS = ["/api/v1/config", "/api/v1/auth/logout"];

/** Once this build is refused, nothing else leaves the phone, so no loop can keep asking behind the update screen. */
const guardedFetch: FetchLike = async (url, init) => {
  if (updateRequired() && !ALWAYS_WORKS.includes(url.slice(API_URL.length))) return refusedResponse();
  return fetch(url, init);
};

/** The one API client of the app (#162). */
export const api = createApiClient({
  baseUrl: API_URL,
  tokens: secureTokens,
  fetch: guardedFetch,
  headers: BUILD_HEADERS,
  onUpdateRequired: buildRefused,
  onSignedOut: (message) => signedOutListeners.forEach((listener) => listener(message)),
});
