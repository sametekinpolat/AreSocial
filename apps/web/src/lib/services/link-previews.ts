import { z } from "zod";
import { checkRateLimit, linkPreviewRateLimit } from "@/lib/rate-limit";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import { isSafeHref, normalizeHref } from "@aresocial/shared/rich-text/schema";
import { LINK_URL_MAX } from "@aresocial/shared/validations/media";
import { ensureLinkPreview, findLinkPreview, toLinkPreviewState, type LinkPreviewState } from "@/lib/media/link-preview-store";

/**
 * Link previews for the composer (#104). The composer asks for a preview as
 * soon as a link is typed, then polls until the worker has fetched it. The
 * same row is attached to the post when it is created (services/posts).
 */

/** Normalized http(s) URL, or `null` when it can't be embedded. */
export function normalizeLinkUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > LINK_URL_MAX) return null;
  const url = normalizeHref(trimmed) ?? trimmed;
  return isSafeHref(url) && /^https?:\/\//i.test(url) ? url : null;
}

export async function requestLinkPreview(userId: string, rawUrl: unknown): Promise<ServiceResult<LinkPreviewState>> {
  const url = normalizeLinkUrl(rawUrl);
  if (!url) return fail("INVALID", "Enter a valid http(s) link.");
  const limit = await checkRateLimit(linkPreviewRateLimit, userId);
  if (!limit.success) return fail("RATE_LIMITED", "Too many link previews. Try again in a few minutes.");
  return ok("Preview requested.", toLinkPreviewState(await ensureLinkPreview(url)));
}

export async function getLinkPreviewState(previewId: unknown): Promise<ServiceResult<LinkPreviewState>> {
  const id = z.uuid().safeParse(previewId);
  if (!id.success) return fail("NOT_FOUND", "Preview not found.");
  const row = await findLinkPreview(id.data);
  return row ? ok("Preview.", toLinkPreviewState(row)) : fail("NOT_FOUND", "Preview not found.");
}
