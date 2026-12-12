import { headers } from "next/headers";

/**
 * The caller's IP, for per-IP rate limits. Behind a proxy it comes from
 * `x-forwarded-for` (first hop) or `x-real-ip`; locally it is 127.0.0.1.
 */
export function ipFromHeaders(h: Headers): string {
  const forwardedFor = h.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  const realIp = h.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

/** The caller's IP in a server action or server component. */
export async function getRequestIp(): Promise<string> {
  return ipFromHeaders(await headers());
}
