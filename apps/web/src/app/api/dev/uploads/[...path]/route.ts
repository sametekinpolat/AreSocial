/**
 * Development only: lets the Expo app on a phone upload photos to the local
 * S3 store, by forwarding the presigned PUT through the dev server.
 *
 * Locally the store listens on `localhost`, so the presigned upload URL the
 * API hands out (`http://localhost:8333/arel-uploads/...?X-Amz-...`) can't be
 * reached from a phone, and the upload fails with a network error. In
 * development builds the app sends the same PUT to this route on the API
 * address instead (`/api/dev/uploads/arel-uploads/...?X-Amz-...`), and this
 * route sends it on, unchanged, to the store the URL was signed for. The
 * signature still covers the host, type and size, so the store checks the
 * upload exactly as it would a direct one. In production the route doesn't
 * exist (404): uploads go straight to the store.
 *
 * It is not a general proxy: only PUT, only presigned URLs, only to the
 * endpoint uploads are signed for (S3_PUBLIC_ENDPOINT, else S3_ENDPOINT),
 * and only into the upload bucket.
 */

export const dynamic = "force-dynamic";

const PREFIX = "/api/dev/uploads";
const SEGMENT = /^[\w.-]+$/;

const notFound = () => new Response(null, { status: 404 });

function uploadEndpoint(): URL | null {
  const raw = process.env.S3_PUBLIC_ENDPOINT?.trim() || process.env.S3_ENDPOINT?.trim();
  if (!raw) return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

export async function PUT(request: Request) {
  if (process.env.NODE_ENV !== "development") return notFound();

  const endpoint = uploadEndpoint();
  const bucket = process.env.S3_UPLOAD_BUCKET?.trim();
  if (!endpoint || !bucket) return notFound();

  const url = new URL(request.url);
  if (!url.pathname.startsWith(`${PREFIX}/`)) return notFound();
  const path = url.pathname.slice(PREFIX.length);
  const segments = path.split("/").slice(1);
  if (segments.length < 2 || segments.some((s) => s === "." || s === ".." || !SEGMENT.test(s))) return notFound();
  if (segments[0] !== bucket) return notFound();
  if (!url.searchParams.get("X-Amz-Signature")) return notFound();

  const type = request.headers.get("content-type");
  let upstream: Response;
  try {
    upstream = await fetch(`${endpoint.origin}${path}${url.search}`, {
      method: "PUT",
      headers: type ? { "content-type": type } : undefined,
      body: await request.arrayBuffer(),
      redirect: "error",
      cache: "no-store",
    });
  } catch {
    return new Response(null, { status: 502 });
  }
  // The store's answer (200, or 403 for a bad signature or size), without its body.
  return new Response(null, { status: upstream.status, headers: { "cache-control": "no-store" } });
}
