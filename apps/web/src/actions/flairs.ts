"use server";

import { revalidatePath } from "next/cache";
import {
  createFlair,
  deleteFlair,
  getComposerFlairs,
  reorderFlairs,
  setFlairRequired,
  setPostFlair,
  updateFlair,
} from "@/lib/services/flairs";
import { toActionState, type ActionState, type ServiceResult } from "@/lib/services/result";
import type { CommunityFlairsResponse } from "@aresocial/shared/api";
import { getCommunityId } from "@/lib/services/communities";
import { requireViewer } from "@/lib/viewer";

/** Post flairs (#320) on the web: settings, the composer and moderators' changes. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NOT_SIGNED_IN = "Please log in to manage flairs.";

/** Refreshes the pages that show the community's flairs after a change. */
function refresh(result: ServiceResult<{ communityName: string }>): ActionState {
  if (result.ok) {
    const base = `/communities/${result.data.communityName}`;
    revalidatePath(`${base}/settings`);
    revalidatePath(base);
  }
  return toActionState(result);
}

export async function createFlairAction(communityId: string, input: { name: string; colorHex: string | null }) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await createFlair(userId, String(communityId), input));
}

export async function updateFlairAction(
  communityId: string,
  flairId: string,
  input: { name?: string; colorHex?: string | null; active?: boolean }
) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await updateFlair(userId, String(communityId), String(flairId), input));
}

export async function reorderFlairsAction(communityId: string, ids: string[]) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await reorderFlairs(userId, String(communityId), Array.isArray(ids) ? ids.map(String) : []));
}

export async function deleteFlairAction(communityId: string, flairId: string) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await deleteFlair(userId, String(communityId), String(flairId)));
}

export async function setFlairRequiredAction(communityId: string, required: boolean) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await setFlairRequired(userId, String(communityId), required === true));
}

/** A moderator changes any post's flair (`null` removes it). Logged. */
export async function setPostFlairAction(postId: string, communityId: string, flairId: string | null) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  const result = await setPostFlair(userId, String(postId), String(communityId), flairId ? String(flairId) : null);
  if (result.ok) revalidatePath("/");
  return refresh(result);
}

/** What the composer offers once a community is picked, by its id or (editing a post) its name. */
export async function getComposerFlairsAction(community: string, by: "id" | "name" = "id"): Promise<CommunityFlairsResponse> {
  const ref = String(community);
  const communityId = by === "name" ? await getCommunityId(ref) : UUID.test(ref) ? ref : null;
  return communityId ? getComposerFlairs(communityId) : { flairs: [], required: false };
}
