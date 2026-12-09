/**
 * Where to go after signing in. Only same-site paths are allowed, so a
 * crafted `?callbackUrl=https://evil.example` can't bounce people off-site.
 */
export function safeCallbackUrl(raw: string | string[] | null | undefined, fallback = "/") {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // Never send people back to the auth screens themselves.
  if (/^\/(login|register)(\/|\?|$)/.test(value)) return fallback;
  return value;
}

/** `/login?callbackUrl=<path>` for the given return path. */
export function loginHref(returnTo?: string | null) {
  const safe = safeCallbackUrl(returnTo, "");
  return safe && safe !== "/" ? `/login?callbackUrl=${encodeURIComponent(safe)}` : "/login";
}
