import { publicMediaUrl } from "@/lib/media/config";

/**
 * Drops public media from the Cloudflare cache when its object leaves the
 * public bucket (hidden, archived as evidence, deleted), so a removed image
 * stops being served right away instead of when the cache expires (#102).
 *
 * Off unless CLOUDFLARE_ZONE_ID and CLOUDFLARE_PURGE_TOKEN are set (a token
 * with only the Zone > Cache Purge permission). Purge-by-URL is free on every
 * Cloudflare plan. Best-effort: a failed purge is logged, never retried, and
 * never blocks the move or delete that triggered it.
 */

/** Cloudflare accepts at most this many URLs per purge request on the free plan. */
export const PURGE_URLS_PER_REQUEST = 100;

type Env = Record<string, string | undefined>;

export function isCdnPurgeEnabled(env: Env = process.env): boolean {
  return !!env.CLOUDFLARE_ZONE_ID?.trim() && !!env.CLOUDFLARE_PURGE_TOKEN?.trim();
}

/** Purges the public URLs of these media-bucket keys. Returns how many URLs were sent. */
export async function purgeMediaFromCdn(
  keys: string[],
  env: Env = process.env,
  fetchFn: typeof fetch = fetch
): Promise<number> {
  if (!isCdnPurgeEnabled(env)) return 0;
  const urls = keys.map(publicMediaUrl).filter((u): u is string => !!u);
  const zone = env.CLOUDFLARE_ZONE_ID!.trim();
  let sent = 0;
  for (let i = 0; i < urls.length; i += PURGE_URLS_PER_REQUEST) {
    const files = urls.slice(i, i + PURGE_URLS_PER_REQUEST);
    try {
      const res = await fetchFn(`https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zone)}/purge_cache`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.CLOUDFLARE_PURGE_TOKEN!.trim()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ files }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        console.warn(`CDN purge failed (${res.status}) for ${files.length} URLs`);
        continue;
      }
      sent += files.length;
    } catch (error) {
      console.warn(`CDN purge failed for ${files.length} URLs:`, error instanceof Error ? error.message : error);
    }
  }
  return sent;
}
