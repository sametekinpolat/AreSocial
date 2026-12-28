import type { PostMedia } from "@aresocial/shared/posts";
import { sanitizeRichText, type RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { fromPlainText, toPlainText } from "@aresocial/shared/rich-text/plain-text";
import {
  draftPayload,
  editPayload,
  postMediaToDraft as sharedPostMediaToDraft,
  type LocalMediaFile as SharedLocalMediaFile,
  type MediaDraft as SharedMediaDraft,
  type PostDraft as SharedPostDraft,
} from "@aresocial/shared/composer";

/**
 * What a composer holds before a post is sent. The model, its checks and the
 * payload live in `@aresocial/shared/composer`, shared with the app (#180);
 * here the picked files are browser `File`s, previewed through object URLs.
 */

export { EMPTY_DRAFT, draftProblem, draftSnapshot, isDraftEmpty } from "@aresocial/shared/composer";

/** On a closed composer that kept a draft (#368). */
export const CONTINUE_DRAFT_LABEL = "Continue your draft";

export type LocalMediaFile = SharedLocalMediaFile<File>;
export type MediaDraft = SharedMediaDraft<File>;
export type PostDraft = SharedPostDraft<File>;

/** A posted post's media as an editable draft. Its photos count as uploaded. */
export const postMediaToDraft = (media: PostMedia | null): MediaDraft | null => sharedPostMediaToDraft<File>(media);

/** A posted post's body as an editable draft, in the form the editor reports it, so an untouched one counts as unchanged. */
export function savedBody({ content, body }: { content: RichTextDoc | null; body: string | null }): Pick<PostDraft, "content" | "bodyLength"> {
  let doc = content ?? fromPlainText(body ?? "");
  try {
    doc = sanitizeRichText(doc);
  } catch {
    // Older than today's limits: edit it as it is.
  }
  return { content: doc, bodyLength: toPlainText(doc).length };
}

/** The request body as FormData, for createPostAction / updatePostAction. */
function toFormData(payload: ReturnType<typeof draftPayload>, extra: Record<string, string | undefined>): FormData {
  const fd = new FormData();
  fd.set("title", payload.title);
  if (payload.content) fd.set("content", JSON.stringify(payload.content));
  // Lets the server refuse a post whose body went missing on the way (#141).
  fd.set("bodyLength", String(payload.bodyLength));
  if (payload.media !== undefined) fd.set("media", payload.media === null ? "null" : JSON.stringify(payload.media));
  for (const [key, value] of Object.entries(extra)) if (value !== undefined) fd.set(key, value);
  return fd;
}

export function draftToFormData(draft: PostDraft, extra: Record<string, string | undefined> = {}): FormData {
  return toFormData(draftPayload(draft), extra);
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
  return toFormData(editPayload(draft, initial), extra);
}

/**
 * FormData for saving a draft over the post an earlier try created (#369).
 * The saved media isn't known here, so the draft's is always sent.
 */
export function savedDraftToFormData(draft: PostDraft, extra: Record<string, string | undefined>): FormData {
  const payload = draftPayload(draft);
  return toFormData({ ...payload, media: payload.media ?? null }, extra);
}

/** Releases the object URLs behind local previews. */
export function revokeMediaDraft(media: MediaDraft | null) {
  if (!media) return;
  const files = media.kind === "photos" ? media.photos : media.kind === "video" ? [media.video] : [];
  for (const f of files) if (f.file) URL.revokeObjectURL(f.previewUrl);
}
