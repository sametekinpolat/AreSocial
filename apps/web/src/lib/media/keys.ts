import { MEDIA_RULES, type MediaPurpose, type MediaRule, type RenditionSpec } from "@aresocial/shared/validations/media";
import { publicMediaUrl } from "@/lib/media/config";

/**
 * Object keys are generated here from server-side ids only. A client's file
 * name never reaches storage, so there is nothing to traverse or spoof.
 */

const PUBLIC_DIR: Record<MediaPurpose, string> = {
  POST_IMAGE: "posts",
  POST_VIDEO: "videos",
  AVATAR: "avatars",
  BANNER: "banners",
};

/** Private quarantine object the browser uploads to. */
export function sourceKey(userId: string, mediaId: string): string {
  return `uploads/${userId}/${mediaId}`;
}

/**
 * Link preview image (#104). Versioned, so a refreshed preview gets a new
 * URL instead of a cached old one. Not a media id: reconciliation skips it.
 */
export function linkPreviewKey(previewId: string, version: string, name: RenditionSpec["name"], ext: string): string {
  return `links/${previewId}/${version}/${name}.${ext}`;
}

/** Public rendition. No user id in public URLs. */
export function renditionKey(purpose: MediaPurpose, mediaId: string, name: RenditionSpec["name"], ext: string): string {
  return `${PUBLIC_DIR[purpose]}/${mediaId}/${name}.${ext}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_DIRS = new Set(Object.values(PUBLIC_DIR));

/**
 * The media id an object key belongs to, or `null` for a key this module
 * didn't make (those are never touched by reconciliation).
 */
export function mediaIdOfKey(bucket: "UPLOAD" | "MEDIA" | "VAULT", key: string): string | null {
  const parts = key.split("/");
  const id =
    bucket === "UPLOAD"
      ? parts.length === 3 && parts[0] === "uploads" && UUID.test(parts[1]) ? parts[2] : null
      : parts.length === 3 && PUBLIC_DIRS.has(parts[0]) ? parts[1] : null;
  return id && UUID.test(id) ? id.toLowerCase() : null;
}

/** Stored in Media.variants. Vault copies keep the same keys. */
export type MediaVariant = { key: string; width: number; height: number; bytes: number; mime: string };
export type MediaVariants = Partial<Record<RenditionSpec["name"], MediaVariant>>;

export function parseVariants(value: unknown): MediaVariants {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as MediaVariants;
}

/** Main URL of a processed upload (see MediaRule.display), with fallbacks. */
export function variantKeys(value: unknown): string[] {
  return Object.values(parseVariants(value)).flatMap((v) => (v?.key ? [v.key] : []));
}

export function displayVariant(purpose: MediaPurpose | MediaRule, value: unknown): MediaVariant | null {
  const variants = parseVariants(value);
  const rule = typeof purpose === "string" ? MEDIA_RULES[purpose] : purpose;
  const order = [rule.display, "lg", "md", "sm"] as const;
  for (const name of order) if (variants[name]) return variants[name]!;
  return null;
}

export function displayUrl(purpose: MediaPurpose, value: unknown): string | null {
  const variant = displayVariant(purpose, value);
  return variant ? publicMediaUrl(variant.key) : null;
}

/** `srcset` for responsive <img>, smallest first. */
export function srcSet(value: unknown): string | null {
  const variants = Object.values(parseVariants(value))
    .filter((v): v is MediaVariant => !!v)
    .sort((a, b) => a.width - b.width);
  const parts = variants.flatMap((v) => {
    const url = publicMediaUrl(v.key);
    return url ? [`${url} ${v.width}w`] : [];
  });
  return parts.length > 1 ? parts.join(", ") : null;
}
