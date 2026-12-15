"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { limitAction } from "@/lib/action-limits";
import { postPath } from "@/lib/utils";
import type { CommentReplies, CommentSort, CommentsPage, CommentData } from "@/lib/comments";
import { postAccess } from "@/lib/services/posts";
import {
  createComment,
  deleteComment,
  editComment,
  getComment,
  getCommentReplies,
  getPostComments,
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

/** Adds a comment; the new comment comes back, so the page can show it in place (#205). */
export async function createCommentAction(
  postId: string,
  body: string,
  parentCommentId?: string
): Promise<CommentActionResult & { comment?: CommentData }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to comment." };
  const limited = await limitAction("comment", session.user.id);
  if (limited) return toActionState(limited);
  const result = await createComment(session.user.id, { postId, body, parentCommentId });
  const state = refreshPost(result);
  if (!result.ok) return state;
  const comment = await getComment(result.data.commentId, session.user.id);
  return { ...state, comment: comment ?? undefined };
}

/** A page of a post's top-level comments in `sort` order (#205), for sorting and "Load more comments". */
export async function loadCommentsAction(
  postId: string,
  sort: CommentSort,
  cursor?: string
): Promise<{ error: string } | { page: CommentsPage }> {
  const viewerId = (await auth())?.user?.id ?? null;
  if ((await postAccess(postId, viewerId)) !== "visible") return { error: "This post isn't available." };
  const result = await getPostComments(postId, viewerId, { sort, cursor });
  return result.ok ? { page: result.data } : { error: result.error };
}

/** More replies to a comment (#205), after the reply `after`. */
export async function loadRepliesAction(
  commentId: string,
  after?: string
): Promise<{ error: string } | { replies: CommentReplies }> {
  const viewerId = (await auth())?.user?.id ?? null;
  const result = await getCommentReplies(commentId, viewerId, after);
  return result.ok ? { replies: result.data } : { error: result.error };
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

export async function voteCommentAction(commentId: string, voteValue: 1 | -1): Promise<CommentActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to vote." };
  const limited = await limitAction("vote", session.user.id);
  if (limited) return toActionState(limited);
  return refreshPost(await voteComment(session.user.id, commentId, voteValue));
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
