import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";

/**
 * The database can't answer right now (#388): it can't be reached, it is
 * full, or it took too long. Trying again in a moment can work, so people
 * see UNAVAILABLE_MESSAGE instead of a general error.
 */

/**
 * Next.js hides a server error's message from the browser but keeps its
 * `digest`, so error pages and `callAction` recognise the case by it.
 */
export const UNAVAILABLE_DIGEST = "UNAVAILABLE";

export const RETRY_AFTER = { "Retry-After": "5" } as const;

/**
 * A session cookie that couldn't be checked. It isn't "signed out": the
 * request stops, and the cookie stays.
 */
export class SessionCheckError extends Error {
  readonly digest = UNAVAILABLE_DIGEST;
  constructor(cause: unknown) {
    super("The session couldn't be checked.", { cause });
    this.name = "SessionCheckError";
  }
}

export const hasUnavailableDigest = (error: unknown): boolean =>
  typeof error === "object" && error !== null && (error as { digest?: unknown }).digest === UNAVAILABLE_DIGEST;

/**
 * Prisma: can't reach the server, timed out, connection closed, no free
 * connection, a transaction that couldn't start or finish in time, too many
 * connections. Postgres: too many connections, query cancelled by a time
 * limit, shutting down, starting up, connection failures (class 08).
 */
const CODES = /^(P1001|P1002|P1008|P1017|P2024|P2028|P2037|53300|57014|57P01|57P02|57P03|08\w{3})$/;
/** The same connection failures as Prisma's database adapter names them; raw queries carry only these. */
const KINDS = new Set(["DatabaseNotReachable", "SocketTimeout", "ConnectionClosed", "TooManyConnections"]);
/** The pg driver's own errors carry no code. */
const DRIVER_MESSAGES = [
  "timeout exceeded when trying to connect",
  "Connection terminated",
  "Client has encountered a connection error",
];

/**
 * By shape rather than class: each copy of the Prisma client in a build has
 * its own error classes, and the database's code sits in different places.
 */
export function isUnavailable(error: unknown, depth = 0): boolean {
  if (typeof error !== "object" || error === null || depth > 4) return false;
  if (hasUnavailableDigest(error)) return true;
  const { code, originalCode, kind, message, cause, meta } = error as Record<string, unknown>;
  if ([code, originalCode].some((value) => typeof value === "string" && CODES.test(value))) return true;
  if (typeof kind === "string" && KINDS.has(kind)) return true;
  if (typeof message === "string" && DRIVER_MESSAGES.some((text) => message.startsWith(text))) return true;
  return isUnavailable(cause, depth + 1) || isUnavailable((meta as Record<string, unknown> | undefined)?.driverAdapterError, depth + 1);
}

type Handler<A extends unknown[]> = (...args: A) => Promise<Response>;

/** For the web's own API routes: a 503 that says to try again, instead of a bare 500. */
export function withUnavailable<A extends unknown[]>(handler: Handler<A>): Handler<A> {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (!isUnavailable(error)) throw error;
      console.error("[web api] unavailable:", error);
      return Response.json(
        { error: UNAVAILABLE_MESSAGE },
        { status: 503, headers: { "Cache-Control": "private, no-store", ...RETRY_AFTER } }
      );
    }
  };
}
