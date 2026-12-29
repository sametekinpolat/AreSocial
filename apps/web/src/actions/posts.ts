"use server";

import { withWebOrigin } from "@/lib/web-origin";
import { revalidatePath } from "next/cache";
import { limitAction } from "@/lib/action-limits";
import { createPost, deletePost, getOwnPostBody, getPostForList, getPostLocation, setPostVote, updatePost } from "@/lib/services/posts";
import { setPostSaved } from "@/lib/services/saved";
import { toActionState, type ActionState } from "@/lib/services/result";
import type { SaveResult } from "@/hooks/use-optimistic-save";
import type { VoteResult } from "@/lib/votes";
import { requireViewer } from "@/lib/viewer";
import { readDated, type Dated } from "@/lib/dated";
import type { FeedPostData } from "@aresocial/shared/posts";

/** The post an earlier try had already saved, without the latest changes (#369): the composer goes on editing it. */
export type SavedPost = { id: string; community: { id: string; name: string }; flairId: string | null };
export type CreatePostState = ActionState & { saved?: SavedPost };
export type PostActionResult = ActionState;

export async function createPostAction(
  _prevState: CreatePostState,
  formData: FormData
): Promise<CreatePostState> {
  const session = await requireViewer("Please log in before creating a post.");
  if (session.refused) return session.refused;
  const limited = await limitAction("post", session.user.id);
  if (limited) return toActionState(limited);

  const result = await withWebOrigin(() => createPost(session.user.id, {
    title: formData.get("title"),
    content: formData.get("content") ?? undefined,
    body: formData.get("body") ?? undefined,
    bodyLength: formData.get("bodyLength") ?? undefined,
    media: formData.get("media") ?? undefined,
    communityId: formData.get("communityId") || undefined,
    flairId: formData.get("flairId") ?? undefined,
    clientKey: formData.get("clientKey") || undefined,
  }));
  if (result.ok) revalidatePath("/");
  if (result.ok && result.data.draftChanged) {
    const post = await getPostLocation(result.data.postId);
    return post ? { saved: { id: post.id, community: post.community, flairId: post.flairId } } : { error: "Post could not be found." };
  }
  return toActionState(result);
}

/** Answers the post as it is now, for the lists that show it (#362). */
export async function updatePostAction(formData: FormData): Promise<PostActionResult & { post?: FeedPostData & Dated }> {
  const session = await requireViewer("Please log in before editing a post.");
  if (session.refused) return session.refused;
  const limited = await limitAction("postEdit", session.user.id);
  if (limited) return toActionState(limited);

  const postId = String(formData.get("postId") || "");
  const result = await withWebOrigin(() => updatePost(session.user.id, postId, {
    title: formData.get("title"),
    content: formData.get("content") ?? undefined,
    body: formData.get("body") ?? undefined,
    bodyLength: formData.get("bodyLength") ?? undefined,
    // Absent: media unchanged. "null": remove it.
    media: formData.has("media") ? formData.get("media") : undefined,
    // Absent: flair unchanged. "": remove it.
    flairId: formData.has("flairId") ? formData.get("flairId") : undefined,
  }));
  if (!result.ok) return toActionState(result);
  revalidatePath("/");
  const { value: post, asOf } = await readDated(() => getPostForList(postId, session.user.id));
  return { ...toActionState(result), ...(post && { post: { ...post, asOf } }) };
}

export async function deletePostAction(formData: FormData): Promise<PostActionResult> {
  const session = await requireViewer("Please log in before deleting a post.");
  if (session.refused) return session.refused;

  const result = await deletePost(session.user.id, String(formData.get("postId") || ""));
  if (result.ok) {
    revalidatePath("/");
    // Its event leaves the community's panel (#411).
    revalidatePath(`/communities/${result.data.communityName}`);
  }
  return toActionState(result);
}

/**
 * Sets your vote on a post (#201): 1, -1 or 0 for none. Idempotent and
 * locked per user and post (`setPostVote`, same as the API). Answers the
 * stored counts; it doesn't revalidate any page, so a vote never re-runs
 * the feed or post query. `at` is when it was stored: the tab shows your
 * vote on older copies of the post, also after Back (#379).
 */
export async function votePostAction(
  postId: string,
  value: 1 | -1 | 0
): Promise<{ error: string } | VoteResult> {
  const session = await requireViewer("You must be logged in to vote.");
  if (session.refused) return session.refused;
  if (value !== 1 && value !== -1 && value !== 0) return { error: "That vote isn't valid." };
  const limited = await limitAction("vote", session.user.id);
  if (limited) return { error: limited.error };

  const result = await setPostVote(session.user.id, postId, value);
  return result.ok ? { ...result.data, at: Date.now() } : { error: result.error };
}

/** Saves or unsaves a post (#108). Sets rather than toggles, so a retry is safe. */
export async function savePostAction(postId: string, saved: boolean): Promise<SaveResult> {
  const session = await requireViewer("You must be logged in to save.");
  if (session.refused) return session.refused;
  const limited = await limitAction("save", session.user.id);
  if (limited) return { error: limited.error };

  const result = await setPostSaved(session.user.id, postId, saved);
  if (result.ok) revalidatePath("/saved");
  return result.ok ? { saved: result.data.saved, at: Date.now() } : { error: result.error };
}

/** The full body of your own post, to edit it from a feed card (#206). */
export async function getPostBodyAction(postId: string) {
  const session = await requireViewer("Please log in before editing a post.");
  if (session.refused) return session.refused;
  const result = await getOwnPostBody(session.user.id, postId);
  return result.ok ? result.data : { error: result.error };
}
