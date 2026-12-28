import { BODY_LOST_MESSAGE, POST_LIMITS } from "../validations/post";
import { MEDIA_LIMITS } from "../validations/media";
import { DEFAULT_UPLOAD_SWITCHES, uploadNotice, uploadsAllowed, type UploadSwitches } from "../upload-switches";
import { normalizeHref, type RichTextDoc } from "../rich-text/schema";
import type { LinkPreview, PostMedia } from "../posts";

/**
 * What a composer holds before a post is sent, on the web and in the app
 * (#180), so limits, messages and the payload shape live in one place. `F`
 * is a platform's picked file: a browser `File`, or a photo from the app's
 * library.
 */

/** Where a background upload is. */
export type UploadState =
  | { status: "uploading"; progress: number }
  | { status: "processing" }
  | { status: "ready"; mediaId: string; url: string | null }
  | { status: "failed"; error: string };

/** A file picked in the composer, shown through a local preview. */
export type LocalMediaFile<F = unknown> = {
  id: string;
  name: string;
  /** `null` for items that are already uploaded (editing) or mock items (styleguide). */
  file: F | null;
  previewUrl: string;
  /** Progress of the background upload; absent for mock items. */
  upload?: UploadState;
  /** Caption shown under the photo (see MEDIA_LIMITS.captionMax). */
  caption?: string;
};

export type MediaDraft<F = unknown> =
  | {
      kind: "link";
      url: string;
      /** Fetched while composing (#104); `null` when the link has none. */
      preview?: LinkPreview | null;
      /** The author removed the preview: the post shows the plain link. */
      noPreview?: boolean;
      /** A moderator hid the preview (#104): it stays off and can't be switched on. */
      previewLocked?: boolean;
    }
  | { kind: "photos"; photos: LocalMediaFile<F>[] }
  | { kind: "video"; video: LocalMediaFile<F> };

export type PostDraft<F = unknown> = {
  title: string;
  /** `null` while the body is empty. */
  content: RichTextDoc | null;
  /** Plain-text length of the body, counted like the server counts it. */
  bodyLength: number;
  media: MediaDraft<F> | null;
};

export const EMPTY_DRAFT: PostDraft<never> = { title: "", content: null, bodyLength: 0, media: null };

export function isDraftEmpty(draft: PostDraft): boolean {
  return !draft.title.trim() && !draft.content && !draft.media;
}

/** What of a draft's media its author can change. A photo counts from the moment it's picked, not once it's uploaded. */
function mediaSnapshot(media: MediaDraft | null) {
  switch (media?.kind) {
    case undefined:
      return null;
    case "link":
      return [media.kind, normalizeHref(media.url) ?? media.url.trim(), !media.noPreview];
    case "photos":
      return [media.kind, ...media.photos.map((p) => [p.id, p.caption?.trim() ?? ""])];
    case "video":
      return [media.kind, media.video.id];
  }
}

/** A draft's contents as text, to tell whether anything changed (#368). Upload progress and link previews don't count. */
export function draftSnapshot(draft: PostDraft): string {
  return JSON.stringify([draft.title.trim(), draft.content, mediaSnapshot(draft.media)]);
}

/** Fallback when the `uploads` override blocks a switch that is on. */
const NO_UPLOADS = "Uploads aren't available right now.";

/** A picked file whose upload hasn't started, or failed and would need a new one. */
const needsUpload = (f: LocalMediaFile) => f.file !== null && (!f.upload || f.upload.status === "failed");

/**
 * Why the draft can't be posted yet, or `null` when it can. `switches` are
 * the upload switches from the server (#331): while one isn't on, files that
 * still need uploading block the post, but uploads already under way may
 * finish. `uploads` overrides them (styleguide previews). A video can't be
 * sent yet (#101), so it blocks the post whatever its switch says (#445).
 */
export function draftProblem(
  draft: PostDraft,
  { uploads, switches = DEFAULT_UPLOAD_SWITCHES }: { uploads?: boolean; switches?: UploadSwitches } = {}
): string | null {
  if (draft.title.trim().length < POST_LIMITS.titleMin) {
    return `Give your post a title (at least ${POST_LIMITS.titleMin} characters).`;
  }
  if (draft.bodyLength > POST_LIMITS.bodyMax) return "Post content is too long.";
  if (draft.bodyLength > 0 && !draft.content) return BODY_LOST_MESSAGE;
  const media = draft.media;
  if (media?.kind === "link" && !normalizeHref(media.url)) return "Enter a valid link to embed.";
  if (media?.kind === "video" && !uploads) return uploadNotice(switches, "video") ?? uploadNotice(DEFAULT_UPLOAD_SWITCHES, "video");
  if (media?.kind === "photos") {
    if (!(uploads ?? uploadsAllowed(switches, "photos")) && media.photos.some(needsUpload)) return uploadNotice(switches, "photos") ?? NO_UPLOADS;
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
 * The post's `media` as the server takes it (`null`: none). Photos carry only
 * their upload ids. Throws for media that can't be sent, so it's never left
 * out of a post without anyone knowing (#445); `draftProblem` stops it earlier.
 */
export function mediaPayload(media: MediaDraft | null) {
  if (!media) return null;
  switch (media.kind) {
    case "link":
      return { kind: "link" as const, url: normalizeHref(media.url) ?? media.url, preview: !media.noPreview };
    case "photos":
      return { kind: "photos" as const, ...readyPhotos(media.photos) };
    case "video":
      throw new Error("Videos can't be sent yet (#101).");
    default:
      throw new Error(`Unknown media: ${JSON.stringify(media satisfies never)}`);
  }
}

export type PostPayload = {
  title: string;
  content?: RichTextDoc;
  bodyLength: number;
  media?: ReturnType<typeof mediaPayload>;
};

/** The body of a "create post" request. `bodyLength` lets the server refuse a body lost on the way (#141). */
export function draftPayload(draft: PostDraft): PostPayload {
  const media = mediaPayload(draft.media);
  return {
    title: draft.title.trim(),
    ...(draft.content ? { content: draft.content } : {}),
    bodyLength: draft.bodyLength,
    ...(media ? { media } : {}),
  };
}

/**
 * The body of an "edit post" request. `media` is sent only when it changed
 * from `initial` (`null` when it was removed), so a text-only edit never
 * touches the post's photos or a preview the author removed.
 */
export function editPayload(draft: PostDraft, initial: MediaDraft | null): PostPayload {
  const rest = draftPayload({ ...draft, media: null });
  const now = mediaPayload(draft.media);
  if (JSON.stringify(now) === JSON.stringify(mediaPayload(initial))) return rest;
  return { ...rest, media: now };
}

/** A posted post's media as an editable draft. Its photos count as uploaded. */
export function postMediaToDraft<F = unknown>(media: PostMedia | null): MediaDraft<F> | null {
  if (media?.kind === "link") {
    return media.previewHiddenByModerator
      ? { kind: "link", url: media.url, preview: null, noPreview: true, previewLocked: true }
      : { kind: "link", url: media.url, preview: media.preview };
  }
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
