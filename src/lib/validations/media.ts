import { z } from "zod";
import { isSafeHref, normalizeHref } from "@/lib/rich-text/schema";

/**
 * Post media: one kind per post — a link embed, up to 20 photos, or a video.
 *
 * Photo and video uploads are stored by the media backend (issue #31). Until
 * it lands, `MEDIA_UPLOADS_ENABLED` is false: the composer shows those
 * buttons as "soon" and the server refuses photo/video payloads. Link embeds
 * already work, because they are just `Post.linkUrl`.
 *
 * Contract with #31: the client uploads each file first and receives an
 * upload id, then creates the post with `media: { kind: "photos", uploadIds }`
 * or `{ kind: "video", uploadId }`. Cards receive `PostMedia` (see
 * services/types.ts), with URLs the backend has already optimised and signed.
 */
export const MEDIA_UPLOADS_ENABLED = false;

export const MEDIA_LIMITS = {
  photosMax: 20,
  /** Client-side hints; #31 enforces the real limits on upload. */
  photoMaxBytes: 15 * 1024 * 1024,
  videoMaxBytes: 250 * 1024 * 1024,
  photoTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"],
  videoTypes: ["video/mp4", "video/webm", "video/quicktime"],
} as const;

export const MEDIA_KINDS = ["link", "photos", "video"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

const uploadId = z.string().uuid("Upload is not valid.");

export const PostMediaInputSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("link"),
    url: z
      .string()
      .trim()
      .transform((value) => normalizeHref(value) ?? value)
      .refine(isSafeHref, "Enter a valid http(s) link."),
  }),
  z.object({
    kind: z.literal("photos"),
    uploadIds: z
      .array(uploadId)
      .min(1, "Add at least one photo.")
      .max(MEDIA_LIMITS.photosMax, `A post can have at most ${MEDIA_LIMITS.photosMax} photos.`),
  }),
  z.object({ kind: z.literal("video"), uploadId }),
]);

export type PostMediaInput = z.infer<typeof PostMediaInputSchema>;
