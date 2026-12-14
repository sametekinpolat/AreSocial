import { headers } from "next/headers";

/**
 * How many reverse proxies in front of the app append to `X-Forwarded-For`
 * (#199). Each proxy appends the address it received the request from, so
 * the client's real address is that many entries from the **right**;
 * everything to its left was written by the client and can be anything.
 *
 * - 1 (default): one proxy, e.g. nginx with `$proxy_add_x_forwarded_for`,
 *   Caddy, or a platform load balancer.
 * - 2: a CDN in front of that proxy, and so on.
 * - 0: no proxy. Next.js fills the header with the socket address only when
 *   the client sent none, so it can't be trusted: every request counts as
 *   one address. Only for local development.
 */
export function trustedProxyHops(env: Record<string, string | undefined> = process.env): number {
  const raw = env.TRUSTED_PROXY_HOPS;
  if (raw === undefined || raw.trim() === "") return 1;
  const hops = Number(raw);
  return Number.isInteger(hops) && hops >= 0 ? hops : 1;
}

/** Fallback when no trustworthy address is known. */
export const UNKNOWN_IP = "127.0.0.1";

/** The caller's IP, for per-IP rate limits and the mobile Devices list. */
export function ipFromHeaders(h: Headers, hops = trustedProxyHops()): string {
  if (hops === 0) return UNKNOWN_IP;
  const forwardedFor = h.get("x-forwarded-for");
  if (forwardedFor) {
    const entries = forwardedFor.split(",").map((e) => e.trim()).filter(Boolean);
    if (entries.length > 0) {
      // Fewer entries than proxies: the request skipped one, so the
      // leftmost entry is the closest thing to the client we have.
      return entries[Math.max(0, entries.length - hops)];
    }
  }
  const realIp = h.get("x-real-ip");
  if (realIp) return realIp.trim();
  return UNKNOWN_IP;
}

/** The caller's IP in a server action or server component. */
export async function getRequestIp(): Promise<string> {
  return ipFromHeaders(await headers());
}
