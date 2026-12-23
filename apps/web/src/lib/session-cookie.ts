const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

/** The session cookie, or one of the chunks Auth.js splits a long one into. */
export const isSessionCookie = (name: string): boolean =>
  SESSION_COOKIES.some((cookie) => name === cookie || name.startsWith(`${cookie}.`));

/** A Set-Cookie that writes a session token (or one of its chunks), rather than clearing it. */
export function writesSessionCookie(setCookie: string): boolean {
  const [pair] = setCookie.split(";");
  const at = pair.indexOf("=");
  if (at < 0) return false;
  const name = pair.slice(0, at).trim();
  const value = pair.slice(at + 1).trim();
  return isSessionCookie(name) && value !== "" && !/;\s*max-age=0\s*(;|$)/i.test(setCookie);
}

/**
 * Takes out of a proxy response every Set-Cookie that writes the session
 * token, keeping the ones that clear it and every other cookie.
 *
 * Auth.js decodes the session in the proxy and, on every response, writes
 * the same token back with a later expiry. The proxy can't see that a
 * session has ended (#266, #303, #144: that check needs the database), so
 * the response to a request sent before a sign-out (a link prefetch, say)
 * would put the ended session's cookie back after the sign-out cleared it,
 * and /login would send the user to / until the next session refetch.
 * Only the Node side writes the session cookie: sign-in, the session
 * refetch (which also keeps it from expiring), actions and route handlers.
 */
export function withoutSessionRefresh<T extends Response>(response: T): T {
  const cookies = response.headers.getSetCookie();
  if (!cookies.some(writesSessionCookie)) return response;
  response.headers.delete("set-cookie");
  for (const cookie of cookies) if (!writesSessionCookie(cookie)) response.headers.append("set-cookie", cookie);
  return response;
}
