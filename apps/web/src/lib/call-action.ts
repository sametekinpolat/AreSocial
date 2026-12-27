import { unstable_rethrow } from "next/navigation";
import { NETWORK_MESSAGE, UNAVAILABLE_MESSAGE, UNEXPECTED_MESSAGE } from "@aresocial/shared/request-errors";
import { outdatedTabMessage } from "@/lib/outdated-tab";
import { hasUnavailableDigest } from "@/lib/unavailable";

/**
 * A server action whose request failed. `requestFailed` tells it apart from
 * an error the server answered with, e.g. to skip a `router.refresh()`: when
 * that can't reach the server, Next leaves the page with a full navigation.
 */
export type RequestFailure = {
  ok: false;
  code: "INTERNAL";
  error: string;
  requestFailed: true;
  /** Never set: lets callers read `success` from actions that answer `{ error, success }`. */
  success?: undefined;
};

/**
 * Calls a server action from the browser (#370). When the request itself
 * fails, the action's promise rejects, and inside a transition that replaces
 * the page with the error page. This returns an error result instead, which
 * callers handle like any error from the server. Redirects still pass through.
 */
export async function callAction<T>(call: () => Promise<T>): Promise<T | RequestFailure> {
  try {
    return await call();
  } catch (error) {
    unstable_rethrow(error);
    console.error("Server action failed", error);
    return { ok: false, code: "INTERNAL", error: failureMessage(error), requestFailed: true };
  }
}

function failureMessage(error: unknown) {
  const outdated = outdatedTabMessage(error);
  if (outdated) return outdated;
  if (hasUnavailableDigest(error)) return UNAVAILABLE_MESSAGE;
  // `fetch` rejects with a TypeError when there is no connection.
  return error instanceof TypeError ? NETWORK_MESSAGE : UNEXPECTED_MESSAGE;
}
