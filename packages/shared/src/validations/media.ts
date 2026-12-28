import { z } from "zod";
import { isSafeHref, normalizeHref } from "../rich-text/schema";

/** A lowercase SHA-256 file hash, as stored and as blocked files are matched (#102). */
export const SHA256_PATTERN = /^[0-9a-f]{64}$/;

/**
 * Media rules shared by the client (pickers, hints) and the server (upload
 * tickets, the processing worker), so limits never drift. See
 * docs/media/README.md for the whole pipeline.
 *
 * Post media: one kind per post — a link embed, up to 20 photos, or a video.
 * The client uploads each file first and receives an upload id, then creates
 * the post with `media: { kind: "photos", uploadIds }`. Whether photos or
 * video can be uploaded right now is a runtime switch (../upload-switches.ts, #331).
 */

export const MEDIA_PURPOSES = ["POST_IMAGE", "POST_VIDEO", "AVATAR", "BANNER"] as const;
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];

/** A processed rendition the worker writes to the public bucket. */
export type RenditionSpec = {
  name: "sm" | "md" | "lg";
  width: number;
  /** Set for fixed-shape crops (avatar, banner); photos keep their aspect ratio. */
  height?: number;
};

export type AnimationLimits = {
  /** Frames kept at most; longer animations are cut. */
  maxFrames: number;
  /**
   * Total of the kept frames (width × height × frames). Bounds the time one
   * animation keeps the worker busy, so it is a separate limit from `maxPixels`.
   */
  maxPixels: number;
  /** Widest rendition made: every size costs a full encode of all frames. */
  maxWidth: number;
};

export type MediaRule = {
  kind: "image" | "video";
  /** Types a client may declare, and that the file's bytes must match. */
  types: readonly string[];
  maxBytes: number;
  /** Largest decoded image, or single frame, the worker accepts (width × height). Stops decompression bombs. */
  maxPixels: number;
  /** Limits for animated GIF/WebP. `null` flattens them to the first frame. */
  animation: AnimationLimits | null;
  renditions: readonly RenditionSpec[];
  /** Rendition used as the main URL (cards, avatars). */
  display: RenditionSpec["name"];
};

const STILL_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;

export const MEDIA_RULES: Record<MediaPurpose, MediaRule> = {
  POST_IMAGE: {
    kind: "image",
    types: [...STILL_IMAGE_TYPES, "image/gif"],
    maxBytes: 15 * 1024 * 1024,
    maxPixels: 50_000_000,
    animation: { maxFrames: 300, maxPixels: 100_000_000, maxWidth: 1280 },
    renditions: [
      { name: "sm", width: 640 },
      { name: "md", width: 1280 },
      { name: "lg", width: 2048 },
    ],
    display: "lg",
  },
  POST_VIDEO: {
    kind: "video",
    types: ["video/mp4", "video/webm", "video/quicktime"],
    // One presigned PUT per file, and Cloudflare (free plan) refuses request
    // bodies over 100 MB (#249). Going higher needs multipart uploads.
    maxBytes: 90 * 1024 * 1024,
    maxPixels: 0,
    animation: null,
    renditions: [],
    display: "lg",
  },
  AVATAR: {
    kind: "image",
    types: STILL_IMAGE_TYPES,
    maxBytes: 8 * 1024 * 1024,
    maxPixels: 40_000_000,
    animation: null,
    renditions: [
      { name: "sm", width: 96, height: 96 },
      { name: "md", width: 256, height: 256 },
      { name: "lg", width: 512, height: 512 },
    ],
    display: "md",
  },
  BANNER: {
    kind: "image",
    types: STILL_IMAGE_TYPES,
    maxBytes: 8 * 1024 * 1024,
    maxPixels: 40_000_000,
    animation: null,
    renditions: [
      { name: "md", width: 960, height: 320 },
      { name: "lg", width: 1920, height: 640 },
    ],
    display: "lg",
  },
};

/**
 * Preview image of a link embed (#104). Not an upload purpose: the media
 * worker downloads it from the linked page, then re-encodes it like a photo.
 */
export const LINK_PREVIEW_IMAGE_RULE: MediaRule = {
  kind: "image",
  types: STILL_IMAGE_TYPES,
  maxBytes: 5 * 1024 * 1024,
  maxPixels: 40_000_000,
  animation: null,
  renditions: [
    { name: "sm", width: 640 },
    { name: "md", width: 1200 },
  ],
  display: "md",
};

/** Client- and server-side pre-check of a picked file. `null` when it is fine. */
export function checkMediaFile(purpose: MediaPurpose, file: { type: string; size: number }): string | null {
  const rule = MEDIA_RULES[purpose];
  if (!rule.types.includes(file.type)) return `That file type isn't supported (${describeTypes(purpose)}).`;
  if (file.size <= 0) return "That file is empty.";
  if (file.size > rule.maxBytes) return `That file is over ${formatMb(rule.maxBytes)}.`;
  return null;
}

export function formatMb(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/** "JPG, PNG, WebP, AVIF or GIF" */
export function describeTypes(purpose: MediaPurpose): string {
  const names = MEDIA_RULES[purpose].types.map((t) =>
    t === "image/jpeg" ? "JPG" : t === "image/webp" ? "WebP" : t === "video/quicktime" ? "MOV" : t.split("/")[1].toUpperCase()
  );
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names[0];
}

/** Kept for the composer: the photo/video limits it shows and checks. */
export const MEDIA_LIMITS = {
  photosMax: 20,
  /** Caption per photo, shown under it and in the full-screen viewer. */
  captionMax: 180,
  photoMaxBytes: MEDIA_RULES.POST_IMAGE.maxBytes,
  videoMaxBytes: MEDIA_RULES.POST_VIDEO.maxBytes,
  photoTypes: MEDIA_RULES.POST_IMAGE.types,
  videoTypes: MEDIA_RULES.POST_VIDEO.types,
} as const;

/** Longest link a post can embed (and that previews are fetched for). */
export const LINK_URL_MAX = 2048;

export const MEDIA_KINDS = ["link", "photos", "video"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

const uploadId = z.string().uuid("Upload is not valid.");

export const PostMediaInputSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("link"),
    url: z
      .string()
      .trim()
      .max(LINK_URL_MAX, "That link is too long.")
      .transform((value) => normalizeHref(value) ?? value)
      .refine(isSafeHref, "Enter a valid http(s) link."),
    /** `false` when the author removed the preview in the composer. */
    preview: z.boolean().optional(),
  }),
  z
    .object({
      kind: z.literal("photos"),
      /** In display order: the composer's order becomes Media.position. */
      uploadIds: z
        .array(uploadId)
        .min(1, "Add at least one photo.")
        .max(MEDIA_LIMITS.photosMax, `A post can have at most ${MEDIA_LIMITS.photosMax} photos.`)
        .refine((ids) => new Set(ids).size === ids.length, "Each photo can only be added once."),
      /** One per upload id, same order; blank means none. */
      captions: z
        .array(
          z
            .string()
            .trim()
            .max(MEDIA_LIMITS.captionMax, `A caption can be at most ${MEDIA_LIMITS.captionMax} characters.`)
        )
        .optional(),
    })
    .refine((m) => !m.captions || m.captions.length === m.uploadIds.length, {
      message: "Captions don't match the photos.",
      path: ["captions"],
    }),
  z.object({ kind: z.literal("video"), uploadId }),
]);

export type PostMediaInput = z.infer<typeof PostMediaInputSchema>;

/** Request for an upload ticket. The declared type and size are signed into the upload URL. */
export const CreateUploadSchema = z.object({
  purpose: z.enum(MEDIA_PURPOSES, { message: "Unknown upload type." }),
  mimeType: z.string().trim().toLowerCase().max(100),
  size: z.number().int().positive("That file is empty."),
});

export type CreateUploadInput = z.input<typeof CreateUploadSchema>;

export const UploadIdsSchema = z.array(uploadId).min(1).max(MEDIA_LIMITS.photosMax);

export const ApplyProfileImagesSchema = z
  .object({ avatarId: uploadId.optional(), bannerId: uploadId.optional() })
  .refine((v) => v.avatarId || v.bannerId, "Pick an image first.");
