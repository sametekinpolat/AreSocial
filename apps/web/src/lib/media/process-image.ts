import { createHash } from "node:crypto";
import sharp, { type Metadata, type OutputInfo } from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { MEDIA_RULES, type MediaPurpose, type MediaRule, type RenditionSpec } from "@aresocial/shared/validations/media";

/**
 * Turns an untrusted upload into safe renditions. Pure: bytes in, bytes out,
 * no storage or database, so it's unit-tested directly.
 *
 * Why this is the main defence against malicious images:
 *  - The type comes from the file's magic bytes, never from the client's
 *    Content-Type or file name. SVG (scriptable) is never accepted.
 *  - Every image is fully decoded to pixels and encoded again as WebP. What
 *    is served is bytes we produced: EXIF/GPS, ICC payloads, comments,
 *    trailing data and polyglot tricks (an image that is also HTML/JS/ZIP)
 *    do not survive the round trip.
 *  - Pixel and frame limits are checked from the header before decoding, and
 *    libvips enforces them again while decoding (decompression bombs).
 */

export class MediaRejectedError extends Error {
  /** User-safe reason, stored in Media.failureReason. */
  constructor(public readonly reason: string) {
    super(reason);
    this.name = "MediaRejectedError";
  }
}

export type ProcessedRendition = {
  name: RenditionSpec["name"];
  body: Buffer;
  width: number;
  height: number;
  mime: "image/webp";
  ext: "webp";
};

export type ProcessedImage = {
  detectedMime: string;
  sha256: string;
  /** Size of the source after orientation is applied. */
  width: number;
  height: number;
  renditions: ProcessedRendition[];
};

/** Mime from the file's leading bytes, or `null` when it isn't recognised. */
export async function detectMime(input: Buffer): Promise<string | null> {
  const type = await fileTypeFromBuffer(input);
  return type?.mime ?? null;
}

/** `purpose` is an upload purpose, or a rule of its own (link previews). */
export async function processImage(purpose: MediaPurpose | MediaRule, input: Buffer): Promise<ProcessedImage> {
  const rule = typeof purpose === "string" ? MEDIA_RULES[purpose] : purpose;
  if (rule.kind !== "image") throw new Error("processImage called for a non-image rule");

  const detectedMime = await detectMime(input);
  if (!detectedMime || !rule.types.includes(detectedMime)) {
    throw new MediaRejectedError("That file isn't a supported image.");
  }

  const base = { limitInputPixels: rule.maxPixels, failOn: "error" as const, sequentialRead: true };

  let meta: Metadata;
  try {
    meta = await sharp(input, base).metadata();
  } catch {
    throw new MediaRejectedError("That image couldn't be read.");
  }
  if (!meta.width || !meta.height) throw new MediaRejectedError("That image couldn't be read.");
  if (meta.width * meta.height > rule.maxPixels) throw new MediaRejectedError("That image is too large.");

  const pages = meta.pages ?? 1;
  const animation = pages > 1 ? rule.animation : null;
  const frames = animation ? Math.min(pages, animation.maxFrames) : 1;
  // The metadata was read without `animated`, so its height is one frame's.
  if (animation && meta.width * meta.height * frames > animation.maxPixels) {
    throw new MediaRejectedError("That animation is too long or too large. Try a shorter or smaller one.");
  }
  // While decoding, libvips counts all loaded frames together.
  const decode = { ...base, limitInputPixels: animation?.maxPixels ?? rule.maxPixels, animated: !!animation, pages: frames };

  // EXIF orientation 5–8 swaps width and height once applied.
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = rotated ? meta.height : meta.width;
  const height = rotated ? meta.width : meta.height;

  const renditions: ProcessedRendition[] = [];
  for (const spec of rule.renditions) {
    // Skip upscaled duplicates of small photos, but always keep one rendition.
    if (!spec.height && spec.width > width && renditions.length > 0) continue;
    if (animation && spec.width > animation.maxWidth) continue;

    let pipeline = sharp(input, decode)
      // Applies EXIF orientation; the output carries no metadata at all.
      .rotate();
    pipeline = spec.height
      ? pipeline.resize(spec.width, spec.height, { fit: "cover", position: "attention", withoutEnlargement: false })
      : pipeline.resize({ width: spec.width, withoutEnlargement: true });

    let out: { data: Buffer; info: OutputInfo };
    try {
      out = await pipeline
        .webp({ quality: spec.width <= 256 ? 85 : 80, effort: 4, smartSubsample: true })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new MediaRejectedError("That image couldn't be processed.");
    }
    renditions.push({
      name: spec.name,
      body: out.data,
      width: out.info.width,
      height: animation ? (out.info.pageHeight ?? out.info.height) : out.info.height,
      mime: "image/webp",
      ext: "webp",
    });
  }

  return {
    detectedMime,
    sha256: createHash("sha256").update(input).digest("hex"),
    width,
    height,
    renditions,
  };
}
