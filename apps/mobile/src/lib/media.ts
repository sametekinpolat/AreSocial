import { API_URL } from "@/lib/config";

const LOOPBACK = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/[^?#]*)/i;

/**
 * Where the app loads a media file from. In development the local media store
 * answers on `localhost` only, which a phone can't reach, so those addresses
 * go through the web dev server's passthrough (`/api/dev/media`) on the API
 * address instead. Release builds use the addresses as given (a CDN).
 */
export function mediaUrl(url: string, dev = __DEV__): string {
  if (!dev || !API_URL) return url;
  const match = LOOPBACK.exec(url);
  return match ? `${API_URL}/api/dev/media${match[1]}` : url;
}
