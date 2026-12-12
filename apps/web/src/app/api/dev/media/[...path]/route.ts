/**
 * Development only: serves public media renditions through the dev server,
 * so the Expo app on a phone can load them (#173).
 *
 * Locally the S3 store listens on `localhost` only, which a phone can't
 * reach. The app rewrites `localhost` media URLs in development builds to
 * this route on the API address it already uses. In production the route
 * doesn't exist (404) and media comes from MEDIA_PUBLIC_BASE_URL (a CDN).
 *
 * It is not a general proxy: it only fetches paths under
 * MEDIA_PUBLIC_BASE_URL (the public renditions bucket), only GET, and only
 * passes back images and video.
 */

export const dynamic = "force-dynamic";

const SEGMENT = /^[\w.-]+$/;
const PASSED_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"];

const notFound = () => new Response(null, { status: 404 });

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (process.env.NODE_ENV !== "development") return notFound();

  let base: URL;
  try {
    base = new URL(process.env.MEDIA_PUBLIC_BASE_URL ?? "");
  } catch {
    return notFound();
  }

  const { path } = await params;
  if (!path?.length || path.some((s) => s === "." || s === ".." || !SEGMENT.test(s))) return notFound();
  const requested = `/${path.join("/")}`;
  const basePath = base.pathname.replace(/\/+$/, "");
  if (!requested.startsWith(`${basePath}/`)) return notFound();

  const range = request.headers.get("range");
  let upstream: Response;
  try {
    upstream = await fetch(`${base.origin}${requested}`, {
      headers: range ? { range } : undefined,
      redirect: "error",
      cache: "no-store",
    });
  } catch {
    return new Response(null, { status: 502 });
  }
  if (upstream.status === 404 || upstream.status === 403) return notFound();
  if (!upstream.ok) return new Response(null, { status: 502 });

  const type = upstream.headers.get("content-type") ?? "";
  if (!/^(image|video)\//.test(type)) return notFound();

  const headers = new Headers({ "x-content-type-options": "nosniff", "cache-control": "no-store" });
  for (const name of PASSED_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
