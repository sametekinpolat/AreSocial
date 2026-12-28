"use server";

import { withWebOrigin } from "@/lib/web-origin";
import { revalidatePath } from "next/cache";
import {
  applyProfileImages,
  completeUpload,
  createUpload,
  getUploadStatuses,
  type UploadStatus,
  type UploadTicket,
} from "@/lib/services/media";
import type { CreateUploadInput } from "@aresocial/shared/validations/media";
import { getLinkPreviewState, requestLinkPreview } from "@/lib/services/link-previews";
import type { LinkPreviewState } from "@/lib/media/link-preview-store";
import { getUploadSwitches } from "@/lib/services/upload-switches";
import type { UploadSwitches } from "@aresocial/shared/upload-switches";
import { requireViewer } from "@/lib/viewer";

/**
 * Upload endpoints for the web app. Server actions get Next's origin check
 * (CSRF) for free; file bytes never pass through here, only small JSON.
 * The services behind them are transport-agnostic for a future mobile API.
 */

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const SIGNED_OUT = "Please log in to upload.";

/** Which uploads are on right now (#331); public, like `GET /api/v1/config`. */
export async function getUploadSwitchesAction(): Promise<UploadSwitches> {
  return getUploadSwitches();
}

export async function createUploadAction(input: CreateUploadInput): Promise<Result<UploadTicket>> {
  const { userId: id, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const result = await withWebOrigin(() => createUpload(id, input));
  return result.ok ? { ok: true, data: result.data } : { ok: false, error: result.error };
}

export async function completeUploadAction(mediaId: string): Promise<Result<UploadStatus>> {
  const { userId: id, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const result = await completeUpload(id, mediaId);
  return result.ok ? { ok: true, data: result.data } : { ok: false, error: result.error };
}

export async function getUploadStatusesAction(mediaIds: string[]): Promise<Result<UploadStatus[]>> {
  const { userId: id, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const result = await getUploadStatuses(id, mediaIds);
  return result.ok ? { ok: true, data: result.data } : { ok: false, error: result.error };
}

export async function applyProfileImagesAction(input: {
  avatarId?: string;
  bannerId?: string;
}): Promise<{ error?: string; success?: string }> {
  const session = await requireViewer("Please log in to change your profile.");
  if (session.refused) return session.refused;
  const result = await applyProfileImages(session.user.id, input);
  if (!result.ok) return { error: result.error };
  revalidatePath("/settings/profile");
  if (session.user.username) revalidatePath(`/u/${session.user.username}`);
  return { success: result.message };
}

/** Asks for a link preview while composing (#104); poll with getLinkPreviewAction. */
export async function requestLinkPreviewAction(url: string): Promise<Result<LinkPreviewState>> {
  const { userId: id, refused } = await requireViewer("Please log in.");
  if (refused) return refused;
  const result = await requestLinkPreview(id, url);
  return result.ok ? { ok: true, data: result.data } : { ok: false, error: result.error };
}

export async function getLinkPreviewAction(previewId: string): Promise<Result<LinkPreviewState>> {
  const { refused } = await requireViewer("Please log in.");
  if (refused) return refused;
  const result = await getLinkPreviewState(previewId);
  return result.ok ? { ok: true, data: result.data } : { ok: false, error: result.error };
}
