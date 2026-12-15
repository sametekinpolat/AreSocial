/**
 * Security headers for every page (#102), built from the environment when
 * the server starts (next.config.ts). Imported by next.config, so no path
 * aliases here.
 *
 * The Content-Security-Policy mainly limits where images, video and
 * uploads may go: the app itself, the public media domain and the storage
 * endpoint (presigned uploads, signed vault links). Scripts and styles
 * still allow inline code, which Next.js needs without per-request nonces;
 * nonce-based scripts are a later step.
 */

type Env = Record<string, string | undefined>;
export type Header = { key: string; value: string };

/** Avatars of accounts signed in with GitHub. */
const OAUTH_IMAGE_ORIGINS = ["https://avatars.githubusercontent.com"];
/** NextAuth's GitHub sign-in posts a form that redirects to GitHub. */
const OAUTH_FORM_ORIGINS = ["https://github.com"];

function origin(url: string | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    return new URL(url.trim()).origin;
  } catch {
    return null;
  }
}

/** Where presigned uploads and signed links point. AWS S3 (no endpoint) uses bucket subdomains. */
function storageOrigins(env: Env): string[] {
  const endpoint = origin(env.S3_PUBLIC_ENDPOINT) ?? origin(env.S3_ENDPOINT);
  return [endpoint ?? "https://*.amazonaws.com"];
}

export function contentSecurityPolicy(env: Env = process.env): string {
  const dev = env.NODE_ENV !== "production";
  const media = [origin(env.MEDIA_PUBLIC_BASE_URL), ...storageOrigins(env)].filter((o): o is string => !!o);
  const unique = (list: string[]) => [...new Set(list)].join(" ");

  const directives: Record<string, string> = {
    "default-src": "'self'",
    // 'unsafe-eval' only for the dev server's fast refresh.
    "script-src": unique(["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])]),
    "style-src": "'self' 'unsafe-inline'",
    "img-src": unique(["'self'", "data:", "blob:", ...media, ...OAUTH_IMAGE_ORIGINS]),
    "media-src": unique(["'self'", "blob:", ...media]),
    "font-src": "'self' data:",
    "connect-src": unique(["'self'", ...storageOrigins(env), ...(dev ? ["ws:"] : [])]),
    "frame-src": "'none'",
    "frame-ancestors": "'none'",
    "object-src": "'none'",
    "base-uri": "'self'",
    "form-action": unique(["'self'", ...OAUTH_FORM_ORIGINS]),
  };
  const policy = Object.entries(directives).map(([name, value]) => `${name} ${value}`);
  if (!dev) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

export function securityHeaders(env: Env = process.env): Header[] {
  const headers: Header[] = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(env) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ];
  if (env.NODE_ENV === "production") {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
  }
  // Staging and the closed beta stay out of search engines (#249).
  if (env.SITE_NOINDEX === "1") {
    headers.push({ key: "X-Robots-Tag", value: "noindex, nofollow" });
  }
  return headers;
}
