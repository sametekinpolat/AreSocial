"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { limitAction } from "@/lib/action-limits";
import { postPath } from "@/lib/utils";
import { createPost, deletePost, getOwnPostBody, updatePost, votePost } from "@/lib/services/posts";
import { setPostSaved } from "@/lib/services/saved";
import { toActionState, type ActionState } from "@/lib/services/result";

export type CreatePostState = ActionState;
export type PostActionResult = ActionState;

export async function createPostAction(
  _prevState: CreatePostState,
  formData: FormData
): Promise<CreatePostState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please log in before creating a post." };
  const limited = await limitAction("post", session.user.id);
  if (limited) return toActionState(limited);

  const result = await createPost(session.user.id, {
    title: formData.get("title"),
    content: formData.get("content") ?? undefined,
    body: formData.get("body") ?? undefined,
    bodyLength: formData.get("bodyLength") ?? undefined,
    media: formData.get("media") ?? undefined,
    communityId: formData.get("communityId") || undefined,
  });
  if (result.ok) revalidatePath("/");
  return toActionState(result);
}

export async function updatePostAction(formData: FormData): Promise<PostActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please log in before editing a post." };
  const limited = await limitAction("postEdit", session.user.id);
  if (limited) return toActionState(limited);

  const result = await updatePost(session.user.id, String(formData.get("postId") || ""), {
    title: formData.get("title"),
    content: formData.get("content") ?? undefined,
    body: formData.get("body") ?? undefined,
    bodyLength: formData.get("bodyLength") ?? undefined,
    // Absent: media unchanged. "null": remove it.
    media: formData.has("media") ? formData.get("media") : undefined,
  });
  if (result.ok) revalidatePath("/");
  return toActionState(result);
}

export async function deletePostAction(formData: FormData): Promise<PostActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please log in before deleting a post." };

  const result = await deletePost(session.user.id, String(formData.get("postId") || ""));
  if (result.ok) revalidatePath("/");
  return toActionState(result);
}

export async function votePostAction(postId: string, voteValue: 1 | -1): Promise<PostActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to vote." };
  const limited = await limitAction("vote", session.user.id);
  if (limited) return toActionState(limited);

  const result = await votePost(session.user.id, postId, voteValue);
  if (result.ok) {
    const { communityName, title } = result.data;
    revalidatePath(`/communities/${communityName}`);
    revalidatePath(postPath(communityName, postId, title));
  }
  return toActionState(result);
}

/** Saves or unsaves a post (#108). Sets rather than toggles, so a retry is safe. */
export async function savePostAction(postId: string, saved: boolean): Promise<PostActionResult & { saved?: boolean }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be logged in to save." };
  const limited = await limitAction("save", session.user.id);
  if (limited) return toActionState(limited);

  const result = await setPostSaved(session.user.id, postId, saved);
  if (result.ok) revalidatePath("/saved");
  return result.ok ? { success: result.message, saved: result.data.saved } : { error: result.error };
}

/** The full body of your own post, to edit it from a feed card (#206). */
export async function getPostBodyAction(postId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please log in before editing a post." };
  const result = await getOwnPostBody(session.user.id, postId);
  return result.ok ? result.data : { error: result.error };
}
