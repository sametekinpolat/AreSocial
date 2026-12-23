/** The signed-out screens. The route guard sends signed-in people on from them, and nobody is returned to them. */
export const AUTH_PAGES = ["/login", "/register", "/forgot-password"];

/** Only for parsing: a path that stays on this origin stays on ours. */
const PARSE_BASE = "http://internal.invalid";

/**
 * Where to go after signing in: a page of our own site, or `fallback`.
 *
 * The address is judged as the browser will read it, not by its text, and
 * the parsed version is returned. Whoever uses it parses it once more, so it
 * has to mean the same the second time: that's why a parsed path starting
 * with `//` is refused as well.
 */
export function safeCallbackUrl(raw: string | string[] | null | undefined, fallback = "/") {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value?.startsWith("/")) return fallback;
  let url: URL;
  try {
    // Not URL.canParse: this also runs in browsers that don't have it.
    url = new URL(value, PARSE_BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== PARSE_BASE || url.pathname.startsWith("//")) return fallback;
  // Never send people back to the auth screens themselves.
  if (AUTH_PAGES.some((page) => url.pathname === page || url.pathname.startsWith(`${page}/`))) return fallback;
  return url.pathname + url.search + url.hash;
}

/** `/login?callbackUrl=<path>` for the given return path. */
export function loginHref(returnTo?: string | null) {
  const safe = safeCallbackUrl(returnTo, "");
  return safe && safe !== "/" ? `/login?callbackUrl=${encodeURIComponent(safe)}` : "/login";
}
