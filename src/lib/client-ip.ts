/** Fallback when no proxy header is present, e.g. in local development. */
export const LOCAL_IP = "127.0.0.1";

/**
 * The client's IP for rate limiting: the first `x-forwarded-for` entry,
 * then `x-real-ip`. Shared by server actions and route handlers.
 */
export function clientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwardedFor) return forwardedFor;
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return LOCAL_IP;
}
