import { timingSafeEqual } from "node:crypto";

/** Constant-time compare, so the token can't be guessed byte by byte. */
function sameToken(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Has the request `Authorization: Bearer <MEDIA_HEALTH_TOKEN>`? Never while that variable isn't set. */
export function hasHealthToken(request: Request): boolean {
  const token = process.env.MEDIA_HEALTH_TOKEN?.trim();
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return !!token && sameToken(given, token);
}
