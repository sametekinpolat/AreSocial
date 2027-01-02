import { AsyncLocalStorage } from "node:async_hooks";
import type { Session } from "next-auth";
import { reportError } from "@/lib/report-error";
import { SessionCheckError } from "@/lib/unavailable";
import { UNCHECKED_SESSION } from "@/lib/unchecked-session";

/**
 * Tells "this session has ended" apart from "it couldn't be checked" (#388).
 *
 * Auth.js knows only the first: any error in its `jwt` callback counts as an
 * invalid session, and it deletes the cookie. So the callback reports a
 * failed check here and hands the token back unchanged, which keeps the
 * cookie, and whoever asked Auth.js throws its answer away. Every way into
 * Auth.js that checks a session goes through one of the wrappers below; a
 * callback running outside them must throw, so nothing is ever let in
 * unchecked.
 */
type Check = { failed?: { error: unknown } };

const checks = new AsyncLocalStorage<Check>();

/** Records that the session couldn't be checked. False outside the wrappers: throw then. */
export function reportFailedCheck(error: unknown): boolean {
  const check = checks.getStore();
  if (!check) return false;
  check.failed = { error };
  return true;
}

/** Runs `work`, which asks Auth.js for the session; throws SessionCheckError when that couldn't be checked. */
export async function checkedSession<T>(work: () => Promise<T>): Promise<T> {
  const check: Check = {};
  const result = await checks.run(check, work);
  if (check.failed) {
    reportError("session check", check.failed.error, { log: "[auth] session check failed:" });
    throw new SessionCheckError(check.failed.error);
  }
  return result;
}

/**
 * Wraps Auth.js's own routes. The browser reads its session from one of
 * them, and next-auth takes any failed response for "signed out". So this
 * answers 200 with a body that says it's unknown (see SessionProvider), and
 * without Auth.js's cookies.
 */
export function withSessionCheck<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await checkedSession(() => handler(...args));
    } catch (error) {
      if (!(error instanceof SessionCheckError)) throw error;
      return Response.json(UNCHECKED_SESSION satisfies Session, { headers: { "Cache-Control": "private, no-store" } });
    }
  };
}
