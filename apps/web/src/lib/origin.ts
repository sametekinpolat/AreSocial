import { AsyncLocalStorage } from "node:async_hooks";
import type { OriginClient } from "@/generated/prisma/enums";
import { ipFromHeaders, trustedProxyHops, UNKNOWN_IP } from "@/lib/request-ip";
import { storedUserAgent } from "@/lib/user-agent";

/**
 * Where the current request came from (#267), for ContentOrigin rows.
 *
 * The transport sets it once: `withApi` for every `/api/v1` route (the
 * app's session), `withWebOrigin` (lib/web-origin.ts) around a server action (the browser's
 * session). Services read it with `currentOrigin()` while writing, so their
 * signatures don't carry it. A write with no origin set throws, which fails
 * the action: published content is never left without its origin.
 *
 * Scripts with no request (seeds) and the test suite set a fallback with
 * `setFallbackOrigin`.
 */

export type RequestOrigin = {
  client: OriginClient;
  webSessionId: string | null;
  mobileSessionId: string | null;
  ip: string | null;
  port: number | null;
  userAgent: string | null;
};

export class MissingOriginError extends Error {
  constructor() {
    super("No request origin is set: wrap the call in withWebOrigin or withApi (#267).");
  }
}

const storage = new AsyncLocalStorage<RequestOrigin>();
let fallback: RequestOrigin | null = null;

/** Runs `work` with `origin` as the current request's origin. */
export function runWithOrigin<T>(origin: RequestOrigin, work: () => T): T {
  return storage.run(origin, work);
}

/** The current request's origin. Throws when none is set. */
export function currentOrigin(): RequestOrigin {
  const origin = storage.getStore() ?? fallback;
  if (!origin) throw new MissingOriginError();
  return origin;
}

/** For scripts without a request (seeds) and tests. Never set by the app itself. */
export function setFallbackOrigin(origin: RequestOrigin | null) {
  fallback = origin;
}

export const SYSTEM_ORIGIN: RequestOrigin = {
  client: "SYSTEM",
  webSessionId: null,
  mobileSessionId: null,
  ip: null,
  port: null,
  userAgent: null,
};

/**
 * The client's source port, from the header the reverse proxy sets
 * (CLIENT_PORT_HEADER, default `x-client-port`). Trusted only behind a proxy
 * (TRUSTED_PROXY_HOPS above 0), and the proxy must overwrite whatever the
 * client sent: see docs/deployment.md.
 */
export function clientPort(h: Headers, env: Record<string, string | undefined> = process.env): number | null {
  if (trustedProxyHops(env) === 0) return null;
  const name = env.CLIENT_PORT_HEADER?.trim() || "x-client-port";
  const raw = h.get(name)?.split(",").at(-1)?.trim();
  if (!raw || !/^\d{1,5}$/.test(raw)) return null;
  const port = Number(raw);
  return port >= 1 && port <= 65535 ? port : null;
}

/** The address, port and user agent of a request. */
export function originFromHeaders(
  h: Headers,
  client: OriginClient,
  sessions: { webSessionId?: string | null; mobileSessionId?: string | null } = {}
): RequestOrigin {
  const ip = ipFromHeaders(h);
  return {
    client,
    webSessionId: sessions.webSessionId ?? null,
    mobileSessionId: sessions.mobileSessionId ?? null,
    ip: ip === UNKNOWN_IP ? null : ip,
    port: clientPort(h),
    userAgent: storedUserAgent(h.get("user-agent")),
  };
}
