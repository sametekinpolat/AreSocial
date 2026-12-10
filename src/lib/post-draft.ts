import { POST_LIMITS } from "@/lib/validations/post";
import { MEDIA_LIMITS, MEDIA_UPLOADS_ENABLED } from "@/lib/validations/media";
import { normalizeHref, type RichTextDoc } from "@/lib/rich-text/schema";

/**
 * What a composer holds before a post is sent. Shared by the home and
 * community composers and the inline edit form, so limits and the payload
 * shape live in one place.
 */

/** A local file picked in the composer, shown through an object URL. */
export type LocalMediaFile = {
  id: string;
  name: string;
  /** `null` for mock items (styleguide) that only have a URL. */
  file: File | null;
  previewUrl: string;
};

export type MediaDraft =
  | { kind: "link"; url: string }
  | { kind: "photos"; photos: LocalMediaFile[] }
  | { kind: "video"; video: LocalMediaFile };

export type PostDraft = {
  title: string;
  /** `null` while the body is empty. */
  content: RichTextDoc | null;
  /** Plain-text length of the body, counted like the server counts it. */
  bodyLength: number;
  media: MediaDraft | null;
};

export const EMPTY_DRAFT: PostDraft = { title: "", content: null, bodyLength: 0, media: null };

export function isDraftEmpty(draft: PostDraft): boolean {
  return !draft.title.trim() && !draft.content && !draft.media;
}

/** Why the draft can't be posted yet, or `null` when it can. */
export function draftProblem(draft: PostDraft, { uploads = MEDIA_UPLOADS_ENABLED } = {}): string | null {
  if (draft.title.trim().length < POST_LIMITS.titleMin) {
    return `Give your post a title (at least ${POST_LIMITS.titleMin} characters).`;
  }
  if (draft.bodyLength > POST_LIMITS.bodyMax) return "Post content is too long.";
  const media = draft.media;
  if (media?.kind === "link" && !normalizeHref(media.url)) return "Enter a valid link to embed.";
  if (media?.kind === "photos" && media.photos.length > MEDIA_LIMITS.photosMax) {
    return `A post can have at most ${MEDIA_LIMITS.photosMax} photos.`;
  }
  if ((media?.kind === "photos" || media?.kind === "video") && !uploads) {
    return "Photo and video posts are coming soon.";
  }
  return null;
}

/**
 * FormData for createPostAction / updatePostAction. Photos and videos are
 * uploaded first by the media backend (#31), which turns them into upload
 * ids; until then only a link embed is sent.
 */
export function draftToFormData(draft: PostDraft, extra: Record<string, string | undefined> = {}): FormData {
  const fd = new FormData();
  fd.set("title", draft.title.trim());
  if (draft.content) fd.set("content", JSON.stringify(draft.content));
  if (draft.media?.kind === "link") {
    fd.set("media", JSON.stringify({ kind: "link", url: normalizeHref(draft.media.url) ?? draft.media.url }));
  }
  for (const [key, value] of Object.entries(extra)) if (value !== undefined) fd.set(key, value);
  return fd;
}

/** Releases the object URLs behind local previews. */
export function revokeMediaDraft(media: MediaDraft | null) {
  if (!media) return;
  const files = media.kind === "photos" ? media.photos : media.kind === "video" ? [media.video] : [];
  for (const f of files) if (f.file) URL.revokeObjectURL(f.previewUrl);
}
