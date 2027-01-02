import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";
import { reportError } from "@/lib/report-error";
import { isUnavailable, RETRY_AFTER } from "@/lib/unavailable";

type Handler<A extends unknown[]> = (...args: A) => Promise<Response>;

/** For the web's own API routes: a 503 that says to try again, instead of a bare 500. */
export function withUnavailable<A extends unknown[]>(handler: Handler<A>): Handler<A> {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (!isUnavailable(error)) throw error;
      reportError("web api", error, { log: "[web api] unavailable:" });
      return Response.json(
        { error: UNAVAILABLE_MESSAGE },
        { status: 503, headers: { "Cache-Control": "private, no-store", ...RETRY_AFTER } }
      );
    }
  };
}
