"use server";

import { withWebOrigin } from "@/lib/web-origin";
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

/** Adds a comment; the new comment comes back, so the page can show it in place (#205). */
export async function createCommentAction(
  postId: string,
  content: unknown,
  parentCommentId?: string
): Promise<CommentActionResult & { comment?: CommentData }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to comment." };
  const limited = await limitAction("comment", session.user.id);
  if (limited) return toActionState(limited);
  const result = await withWebOrigin(() => createComment(session.user.id, { postId, content, parentCommentId }));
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

export async function editCommentAction(commentId: string, content: unknown): Promise<CommentActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in." };
  const limited = await limitAction("comment", session.user.id);
  if (limited) return toActionState(limited);
  return refreshPost(await withWebOrigin(() => editComment(session.user.id, commentId, { content })));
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
