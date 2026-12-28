"use server";

import { revalidatePath } from "next/cache";
import { limitAction } from "@/lib/action-limits";
import { APP_UPDATED_MESSAGE } from "@aresocial/shared/request-errors";
import { SaveBodySchema } from "@aresocial/shared/validations/api";
import { setCommentSaved } from "@/lib/services/comments";
import { getSavedCommentsPage, getSavedPostsPage } from "@/lib/services/saved";
import { type ServiceResult } from "@/lib/services/result";
import { datedPage, type Dated } from "@/lib/dated";
import type { SaveResult } from "@/hooks/use-optimistic-save";
import type { Page, SavedCommentItem } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { requireViewer } from "@/lib/viewer";

/** Your Saved list (#108), one batch at a time. Only ever your own. */

const SIGNED_OUT = "You must be logged in.";

export async function getSavedPostsAction(cursor?: string | null): Promise<ServiceResult<Page<FeedPostData & Dated>>> {
  const session = await requireViewer(SIGNED_OUT);
  if (session.refused) return session.refused;
  return datedPage(() => getSavedPostsPage(session.user.id, cursor));
}

export async function getSavedCommentsAction(cursor?: string | null): Promise<ServiceResult<Page<SavedCommentItem & Dated>>> {
  const session = await requireViewer(SIGNED_OUT);
  if (session.refused) return session.refused;
  return datedPage(() => getSavedCommentsPage(session.user.id, cursor));
}

/**
 * Sets whether a comment is saved; sending the same value twice changes
 * nothing. Like saving a post, it refreshes the pages kept for Back (#379),
 * so a comment saved since then is in the Saved list too.
 */
export async function setCommentSavedAction(commentId: string, saved: boolean): Promise<SaveResult> {
  const session = await requireViewer("You must be logged in to save.");
  if (session.refused) return session.refused;
  if (!SaveBodySchema.safeParse({ saved }).success) return { error: APP_UPDATED_MESSAGE };
  const limited = await limitAction("save", session.user.id);
  if (limited) return { error: limited.error };
  const result = await setCommentSaved(session.user.id, commentId, saved);
  if (result.ok) revalidatePath("/saved");
  return result.ok ? { saved, at: Date.now() } : { error: result.error };
}
