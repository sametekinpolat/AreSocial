"use server";

import { withWebOrigin } from "@/lib/web-origin";
import { revalidatePath } from "next/cache";
import { limitAction } from "@/lib/action-limits";
import type { DraftChanged } from "@aresocial/shared/client-key";
import { postPath } from "@/lib/utils";
import { dated, datedPage, readDated, type Dated } from "@/lib/dated";
import type { VoteResult } from "@/lib/votes";
import type { CommentSort, CommentData, DatedCommentsPage } from "@/lib/comments";
import { postAccess } from "@/lib/services/posts";
import {
  createComment,
  deleteComment,
  editComment,
  getComment,
  getCommentReplies,
  getPostComments,
  setCommentVote,
  type CommentLocation,
} from "@/lib/services/comments";
import { toActionState, type ActionState, type ServiceResult } from "@/lib/services/result";
import { optionalViewer, requireViewer } from "@/lib/viewer";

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
  parentCommentId?: string,
  clientKey?: string
): Promise<CommentActionResult & { comment?: CommentData & Dated } & DraftChanged> {
  const session = await requireViewer("You must be logged in to comment.");
  if (session.refused) return session.refused;
  const limited = await limitAction("comment", session.user.id);
  if (limited) return toActionState(limited);
  const result = await withWebOrigin(() => createComment(session.user.id, { postId, content, parentCommentId, clientKey }));
  const state = refreshPost(result);
  if (!result.ok) return state;
  const { value: comment, asOf } = await readDated(() => getComment(result.data.commentId, session.user.id));
  return { ...state, comment: comment ? { ...comment, asOf } : undefined, draftChanged: result.data.draftChanged };
}

/** A page of a post's top-level comments in `sort` order (#205), for sorting and scrolling. */
export async function loadCommentsAction(
  postId: string,
  sort: CommentSort,
  cursor?: string
): Promise<{ error: string } | { page: DatedCommentsPage }> {
  const viewerId = (await optionalViewer())?.user.id ?? null;
  if ((await postAccess(postId, viewerId)) !== "visible") return { error: "This post isn't available." };
  const result = await datedPage(() => getPostComments(postId, viewerId, { sort, cursor }));
  return result.ok ? { page: result.data } : { error: result.error };
}

/** More replies to a comment (#205), after the reply `after`. */
export async function loadRepliesAction(
  commentId: string,
  after?: string
): Promise<{ error: string } | { replies: { items: (CommentData & Dated)[] } }> {
  const viewerId = (await optionalViewer())?.user.id ?? null;
  const { value: result, asOf } = await readDated(() => getCommentReplies(commentId, viewerId, after));
  return result.ok ? { replies: { items: dated(result.data.items, asOf) } } : { error: result.error };
}

export async function editCommentAction(commentId: string, content: unknown): Promise<CommentActionResult> {
  const session = await requireViewer("You must be logged in.");
  if (session.refused) return session.refused;
  const limited = await limitAction("comment", session.user.id);
  if (limited) return toActionState(limited);
  return refreshPost(await withWebOrigin(() => editComment(session.user.id, commentId, { content })));
}

export async function deleteCommentAction(commentId: string): Promise<CommentActionResult> {
  const session = await requireViewer("You must be logged in.");
  if (session.refused) return session.refused;
  return refreshPost(await deleteComment(session.user.id, commentId));
}

/** Sets your vote on a comment (#201): 1, -1 or 0. Same rules as `votePostAction`: no page refresh, and `at` for older copies. */
export async function voteCommentAction(
  commentId: string,
  value: 1 | -1 | 0
): Promise<{ error: string } | VoteResult> {
  const session = await requireViewer("You must be logged in to vote.");
  if (session.refused) return session.refused;
  if (value !== 1 && value !== -1 && value !== 0) return { error: "That vote isn't valid." };
  const limited = await limitAction("vote", session.user.id);
  if (limited) return { error: limited.error };

  const result = await setCommentVote(session.user.id, commentId, value);
  return result.ok ? { ...result.data, at: Date.now() } : { error: result.error };
}
