"use server";

import { auth } from "@/auth";
import { limitAction } from "@/lib/action-limits";
import { APP_UPDATED_MESSAGE } from "@aresocial/shared/request-errors";
import { SaveBodySchema } from "@aresocial/shared/validations/api";
import { setCommentSaved } from "@/lib/services/comments";
import { getSavedCommentsPage, getSavedPostsPage } from "@/lib/services/saved";
import { fail, type ServiceResult, toActionState } from "@/lib/services/result";
import type { Page, SavedCommentItem } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";

/** Your Saved list (#108), one batch at a time. Only ever your own. */

const SIGNED_OUT = fail("FORBIDDEN", "You must be logged in.");

export async function getSavedPostsAction(cursor?: string | null): Promise<ServiceResult<Page<FeedPostData>>> {
  const session = await auth();
  if (!session?.user?.id) return SIGNED_OUT;
  return getSavedPostsPage(session.user.id, cursor);
}

export async function getSavedCommentsAction(cursor?: string | null): Promise<ServiceResult<Page<SavedCommentItem>>> {
  const session = await auth();
  if (!session?.user?.id) return SIGNED_OUT;
  return getSavedCommentsPage(session.user.id, cursor);
}

/** Sets whether a comment is saved; sending the same value twice changes nothing. */
export async function setCommentSavedAction(commentId: string, saved: boolean): Promise<{ error?: string }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to save." };
  if (!SaveBodySchema.safeParse({ saved }).success) return { error: APP_UPDATED_MESSAGE };
  const limited = await limitAction("save", session.user.id);
  if (limited) return toActionState(limited);
  const result = await setCommentSaved(session.user.id, commentId, saved);
  return result.ok ? {} : { error: result.error };
}
