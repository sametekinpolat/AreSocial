import { BODY_LOST_MESSAGE, POST_LIMITS } from "@aresocial/shared/validations/post";
import { MEDIA_LIMITS, PHOTO_UPLOADS_ENABLED, VIDEO_UPLOADS_ENABLED } from "@aresocial/shared/validations/media";
import { normalizeHref, type RichTextDoc } from "@aresocial/shared/rich-text/schema";
import type { UploadState } from "@/lib/media/upload-client";
import type { LinkPreview, PostMedia } from "@aresocial/shared/posts";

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
  /** Progress of the background upload; absent for mock items. */
  upload?: UploadState;
  /** Caption shown under the photo (see MEDIA_LIMITS.captionMax). */
  caption?: string;
};

export type MediaDraft =
  | {
      kind: "link";
      url: string;
      /** Fetched while composing (#104); `null` when the link has none. */
      preview?: LinkPreview | null;
      /** The author removed the preview: the post shows the plain link. */
      noPreview?: boolean;
    }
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

/**
 * Why the draft can't be posted yet, or `null` when it can. `uploads`
 * overrides the photo/video feature flags (styleguide previews).
 */
export function draftProblem(draft: PostDraft, { uploads }: { uploads?: boolean } = {}): string | null {
  if (draft.title.trim().length < POST_LIMITS.titleMin) {
    return `Give your post a title (at least ${POST_LIMITS.titleMin} characters).`;
  }
  if (draft.bodyLength > POST_LIMITS.bodyMax) return "Post content is too long.";
  if (draft.bodyLength > 0 && !draft.content) return BODY_LOST_MESSAGE;
  const media = draft.media;
  if (media?.kind === "link" && !normalizeHref(media.url)) return "Enter a valid link to embed.";
  if (media?.kind === "video" && !(uploads ?? VIDEO_UPLOADS_ENABLED)) return "Video posts are coming soon.";
  if (media?.kind === "photos") {
    if (!(uploads ?? PHOTO_UPLOADS_ENABLED)) return "Photo posts are coming soon.";
    if (media.photos.length > MEDIA_LIMITS.photosMax) return `A post can have at most ${MEDIA_LIMITS.photosMax} photos.`;
    // Mock items (styleguide) have no file and nothing to upload.
    const real = media.photos.filter((p) => p.file);
    if (real.some((p) => p.upload?.status === "failed")) return "Some photos failed to upload. Retry or remove them to continue.";
    if (media.photos.some((p) => (p.caption?.trim().length ?? 0) > MEDIA_LIMITS.captionMax)) {
      return `A caption can be at most ${MEDIA_LIMITS.captionMax} characters.`;
    }
    if (real.some((p) => p.upload?.status !== "ready")) return "Wait for your photos to finish uploading.";
  }
  return null;
}

/** Upload ids and captions of a draft's photos, in order (only once all are ready). */
function readyPhotos(files: LocalMediaFile[]): { uploadIds: string[]; captions: string[] } {
  const ready = files.flatMap((f) =>
    f.upload?.status === "ready" ? [{ id: f.upload.mediaId, caption: f.caption?.trim() ?? "" }] : []
  );
  return { uploadIds: ready.map((p) => p.id), captions: ready.map((p) => p.caption) };
}

/**
 * FormData for createPostAction / updatePostAction. Photos were uploaded in
 * the background while the user wrote (see useMediaUploads); the post only
 * carries their upload ids.
 */
/** The `media` the server receives for a draft's media (`null`: none). */
function mediaPayload(media: MediaDraft | null) {
  if (media?.kind === "link") {
    return { kind: "link", url: normalizeHref(media.url) ?? media.url, preview: !media.noPreview };
  }
  if (media?.kind === "photos") return { kind: "photos", ...readyPhotos(media.photos) };
  return null;
}

export function draftToFormData(draft: PostDraft, extra: Record<string, string | undefined> = {}): FormData {
  const fd = new FormData();
  fd.set("title", draft.title.trim());
  if (draft.content) fd.set("content", JSON.stringify(draft.content));
  // Lets the server refuse a post whose body went missing on the way (#141).
  fd.set("bodyLength", String(draft.bodyLength));
  const media = mediaPayload(draft.media);
  if (media) fd.set("media", JSON.stringify(media));
  for (const [key, value] of Object.entries(extra)) if (value !== undefined) fd.set(key, value);
  return fd;
}

/**
 * FormData for editing a post. `media` is sent only when it changed from
 * `initial` ("null" when it was removed), so a text-only edit never touches
 * the post's photos or a preview the author removed.
 */
export function editToFormData(
  draft: PostDraft,
  initial: MediaDraft | null,
  extra: Record<string, string | undefined> = {}
): FormData {
  const fd = draftToFormData(draft, extra);
  const now = mediaPayload(draft.media);
  if (JSON.stringify(now) === JSON.stringify(mediaPayload(initial))) fd.delete("media");
  else if (!now) fd.set("media", "null");
  return fd;
}

/** A posted post's media as an editable draft. Its photos count as uploaded. */
export function postMediaToDraft(media: PostMedia | null): MediaDraft | null {
  if (media?.kind === "link") return { kind: "link", url: media.url, preview: media.preview };
  if (media?.kind === "photos") {
    return {
      kind: "photos",
      photos: media.photos.map((photo, i) => ({
        id: photo.id,
        name: photo.caption || `Photo ${i + 1}`,
        file: null,
        previewUrl: photo.url,
        upload: { status: "ready", mediaId: photo.id, url: photo.url },
        caption: photo.caption ?? "",
      })),
    };
  }
  return null; // videos aren't editable yet (#101)
}

/** Releases the object URLs behind local previews. */
export function revokeMediaDraft(media: MediaDraft | null) {
  if (!media) return;
  const files = media.kind === "photos" ? media.photos : media.kind === "video" ? [media.video] : [];
  for (const f of files) if (f.file) URL.revokeObjectURL(f.previewUrl);
}
