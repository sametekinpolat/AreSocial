import { MEDIA_RULES, type MediaPurpose, type RenditionSpec } from "@/lib/validations/media";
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

/** Public rendition. No user id in public URLs. */
export function renditionKey(purpose: MediaPurpose, mediaId: string, name: RenditionSpec["name"], ext: string): string {
  return `${PUBLIC_DIR[purpose]}/${mediaId}/${name}.${ext}`;
}

/** Stored in Media.variants. */
export type MediaVariant = { key: string; width: number; height: number; bytes: number; mime: string };
export type MediaVariants = Partial<Record<RenditionSpec["name"], MediaVariant>>;

export function parseVariants(value: unknown): MediaVariants {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as MediaVariants;
}

export function variantKeys(value: unknown): string[] {
  return Object.values(parseVariants(value)).flatMap((v) => (v?.key ? [v.key] : []));
}

/** Main URL of a processed upload (see MediaRule.display), with fallbacks. */
export function displayVariant(purpose: MediaPurpose, value: unknown): MediaVariant | null {
  const variants = parseVariants(value);
  const order = [MEDIA_RULES[purpose].display, "lg", "md", "sm"] as const;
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
