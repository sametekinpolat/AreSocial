import { PixelRatio } from "react-native";
import type { PostPhoto } from "@aresocial/shared/posts";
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

const LOOPBACK_UPLOAD = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/[^#]*)/i;

/**
 * Where the app sends a photo's bytes. In development the presigned upload
 * URL points at the local store on `localhost`, which a phone can't reach
 * (the upload fails with a network error), so the same PUT goes through the
 * web dev server's passthrough (`/api/dev/uploads`) on the API address,
 * query and signature included. Release builds upload straight to the store.
 */
export function uploadUrl(url: string, dev = __DEV__): string {
  if (!dev || !API_URL) return url;
  const match = LOOPBACK_UPLOAD.exec(url);
  return match ? `${API_URL}/api/dev/uploads${match[1]}` : url;
}

type PhotoFiles = Pick<PostPhoto, "url" | "srcSet" | "width" | "height">;
type Box = { width: number; height: number };

/**
 * A photo's stored files ("url 640w, url 1280w"), smallest first. We choose
 * between them ourselves (#431): expo-image compares pixel counts, and
 * `srcSet` has no heights, so it would always take the first one.
 */
function photoFiles(photo: PhotoFiles): { uri: string; width: number | null }[] {
  const files = (photo.srcSet ?? "")
    .split(",")
    .map((part) => part.trim().split(/\s+/))
    .filter(([uri, w]) => uri && /^\d+w$/.test(w ?? ""))
    .map(([uri, w]) => ({ uri: mediaUrl(uri), width: Number.parseInt(w, 10) }))
    .sort((a, b) => a.width - b.width);
  return files.length ? files : [{ uri: mediaUrl(photo.url), width: photo.width }];
}

/** The smallest stored file, for a quick preview. */
export const previewFile = (photo: PhotoFiles): string => photoFiles(photo)[0].uri;

/**
 * The smallest file that looks sharp when the whole photo is shown inside
 * `box` (in points), or the largest if none does.
 */
export function fittingFile(photo: PhotoFiles, box: Box): string {
  const drawn = photo.width && photo.height ? Math.min(box.width, (box.height * photo.width) / photo.height) : box.width;
  const pixels = PixelRatio.getPixelSizeForLayoutSize(drawn);
  const files = photoFiles(photo);
  return (files.find((file) => (file.width ?? 0) >= pixels) ?? files[files.length - 1]).uri;
}

/** Android can't draw a bitmap over 100 MB, at 4 bytes a pixel. */
const MAX_FULL_SIZE_PIXELS = (100 * 1024 * 1024) / 4;

/**
 * The largest file that is safe to show without downscaling, for zooming in.
 * `null` when none is known to be.
 */
export function fullSizeFile(photo: PhotoFiles): string | null {
  if (!photo.width || !photo.height) return null;
  const ratio = photo.height / photo.width;
  const safe = photoFiles(photo).filter(({ width }) => width && width * width * ratio <= MAX_FULL_SIZE_PIXELS);
  return safe.at(-1)?.uri ?? null;
}
