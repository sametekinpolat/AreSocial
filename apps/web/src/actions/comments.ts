"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { limitAction } from "@/lib/action-limits";
import { postPath } from "@/lib/utils";
import {
  createComment,
  deleteComment,
  editComment,
  setCommentVote,
  toggleSaveComment,
  type CommentLocation,
} from "@/lib/services/comments";
import { toActionState, type ActionState, type ServiceResult } from "@/lib/services/result";

export type CommentActionResult = ActionState;

/** Refreshes the comment's post page after a successful change. */
function refreshPost(result: ServiceResult<CommentLocation>): CommentActionResult {
  if (result.ok) {
    const { communityName, postId, postTitle } = result.data;
    revalidatePath(postPath(communityName, postId, postTitle));
  }
  return toActionState(result);
}

export async function createCommentAction(
  postId: string,
  body: string,
  parentCommentId?: string
): Promise<CommentActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to comment." };
  const limited = await limitAction("comment", session.user.id);
  if (limited) return toActionState(limited);
  return refreshPost(await createComment(session.user.id, { postId, body, parentCommentId }));
}

export async function editCommentAction(commentId: string, body: string): Promise<CommentActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in." };
  const limited = await limitAction("comment", session.user.id);
  if (limited) return toActionState(limited);
  return refreshPost(await editComment(session.user.id, commentId, body));
}

export async function deleteCommentAction(commentId: string): Promise<CommentActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in." };
  return refreshPost(await deleteComment(session.user.id, commentId));
}

/** Sets your vote on a comment (#201): 1, -1 or 0. Same rules as `votePostAction`; no page refresh. */
export async function voteCommentAction(
  commentId: string,
  value: 1 | -1 | 0
): Promise<{ error: string } | { upvotes: number; downvotes: number; myVote: 1 | -1 | null }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to vote." };
  if (value !== 1 && value !== -1 && value !== 0) return { error: "That vote isn't valid." };

  const result = await setCommentVote(session.user.id, commentId, value);
  return result.ok ? result.data : { error: result.error };
}

export async function saveCommentAction(
  commentId: string
): Promise<CommentActionResult & { saved?: boolean }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to save." };
  const limited = await limitAction("save", session.user.id);
  if (limited) return toActionState(limited);

  const result = await toggleSaveComment(session.user.id, commentId);
  return result.ok ? { success: result.message, saved: result.data.saved } : { error: result.error };
}
