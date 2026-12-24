/**
 * The shape every service result takes, shared so web and mobile agree on it.
 * The helpers that build results (`ok`, `fail`, ...) live with the services
 * in the web app, because some of them need Prisma.
 *
 * `code` is stable and machine-readable (maps cleanly onto HTTP statuses);
 * `error` / `message` are user-facing text.
 */
export type ServiceErrorCode =
  | "INVALID" // 400 — input failed validation
  | "FORBIDDEN" // 403 — signed in, but not allowed
  | "HIDDEN_BY_USER" // 403 — the user hid this list on their profile (#317); not "no activity"
  | "NOT_FOUND" // 404
  | "CONFLICT" // 409 — duplicate, already done, wrong state
  | "RATE_LIMITED" // 429 — too many attempts; try again later
  | "INTERNAL" // 500 — unexpected failure (already logged)
  | "UNAVAILABLE"; // 503 — turned off for now, e.g. an upload switch (#331), or the database can't answer (#388); the message says why

export type ServiceOk<T> = { ok: true; message: string; data: T };
export type ServiceFail = { ok: false; code: ServiceErrorCode; error: string };
export type ServiceResult<T = undefined> = ServiceOk<T> | ServiceFail;
