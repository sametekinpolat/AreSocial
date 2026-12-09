"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { postPath } from "@/lib/utils";
import {
  createComment,
  deleteComment,
  editComment,
  reportComment,
  toggleSaveComment,
  voteComment,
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
  return refreshPost(await createComment(session.user.id, { postId, body, parentCommentId }));
}

export async function editCommentAction(commentId: string, body: string): Promise<CommentActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in." };
  return refreshPost(await editComment(session.user.id, commentId, body));
}

export async function deleteCommentAction(commentId: string): Promise<CommentActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in." };
  return refreshPost(await deleteComment(session.user.id, commentId));
}

export async function voteCommentAction(commentId: string, voteValue: 1 | -1): Promise<CommentActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to vote." };
  return refreshPost(await voteComment(session.user.id, commentId, voteValue));
}

export async function saveCommentAction(
  commentId: string
): Promise<CommentActionResult & { saved?: boolean }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to save." };

  const result = await toggleSaveComment(session.user.id, commentId);
  return result.ok ? { success: result.message, saved: result.data.saved } : { error: result.error };
}

export async function reportCommentAction(commentId: string, reason: string): Promise<CommentActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to report." };
  return toActionState(await reportComment(session.user.id, commentId, reason));
}
