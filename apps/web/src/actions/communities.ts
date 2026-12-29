"use server";

import { withWebOrigin } from "@/lib/web-origin";
import { revalidatePath } from "next/cache";
import { limitAction } from "@/lib/action-limits";
import {
  addRule,
  createCommunity,
  findCommunityName,
  listCommunitiesPage,
  type CommunityDirectorySort,
  joinCommunity,
  leaveCommunity,
  reorderRules,
  respondToInvite,
  sendInvite,
} from "@/lib/services/communities";
import { toActionState, type ActionState } from "@/lib/services/result";
import { optionalViewer, requireViewer } from "@/lib/viewer";

type CommunityActionResult = ActionState;

// ─── Story 1: Create Community ───────────────────────────────────────────────

/** `existing`: the community that has the name already, when there is one to open (#421). */
export async function createCommunityAction(formData: FormData): Promise<CommunityActionResult & { existing?: string }> {
  const session = await requireViewer("Please log in before creating a community.");
  if (session.refused) return session.refused;
  const limited = await limitAction("community", session.user.id);
  if (limited) return toActionState(limited);

  const result = await withWebOrigin(() => createCommunity(session.user.id, {
    name: formData.get("name"),
    description: formData.get("description"),
    isNsfw: formData.get("isNsfw"),
  }));
  if (result.ok) revalidatePath("/communities");
  else if (result.code === "CONFLICT") {
    const existing = await findCommunityName(String(formData.get("name")).trim());
    return { ...toActionState(result), existing: existing ?? undefined };
  }
  return toActionState(result);
}

/** The next page of the directory (#207). Guests can browse too. */
export async function loadCommunitiesAction(sort: CommunityDirectorySort, cursor: string) {
  const session = await optionalViewer();
  const result = await listCommunitiesPage(session?.user.id ?? null, sort, cursor);
  return result.ok ? { page: result.data } : { error: result.error };
}

// ─── Story 3: Join / Leave Community ─────────────────────────────────────────

export async function joinCommunityAction(
  communityId: string,
  communityName: string
): Promise<CommunityActionResult> {
  const session = await requireViewer("Please log in to join a community.");
  if (session.refused) return session.refused;
  const limited = await limitAction("membership", session.user.id);
  if (limited) return toActionState(limited);

  const result = await joinCommunity(session.user.id, communityId);
  if (result.ok) revalidatePath(`/communities/${communityName}`);
  return toActionState(result);
}

export async function leaveCommunityAction(
  communityId: string,
  communityName: string
): Promise<CommunityActionResult> {
  const session = await requireViewer("Please log in to leave a community.");
  if (session.refused) return session.refused;
  const limited = await limitAction("membership", session.user.id);
  if (limited) return toActionState(limited);

  const result = await leaveCommunity(session.user.id, communityId);
  if (result.ok) revalidatePath(`/communities/${communityName}`);
  return toActionState(result);
}

// ─── Story 2: Community Rules ────────────────────────────────────────────────

function refreshRules(communityName: string) {
  revalidatePath(`/communities/${communityName}/settings`);
  revalidatePath(`/communities/${communityName}`);
}

export async function addRuleAction(formData: FormData): Promise<CommunityActionResult> {
  const session = await requireViewer("Please log in to manage community rules.");
  if (session.refused) return session.refused;

  const result = await addRule(session.user.id, {
    communityId: formData.get("communityId"),
    communityName: formData.get("communityName"),
    title: formData.get("title"),
    description: formData.get("description"),
  });
  if (result.ok) refreshRules(result.data.communityName);
  return toActionState(result);
}

export async function reorderRulesAction(
  orderedIds: string[],
  communityId: string,
  communityName: string
): Promise<CommunityActionResult> {
  const session = await requireViewer("Please log in to manage community rules.");
  if (session.refused) return session.refused;

  const result = await reorderRules(session.user.id, communityId, orderedIds);
  if (result.ok) refreshRules(communityName);
  return toActionState(result);
}

// ─── Story 4: Invites ────────────────────────────────────────────────────────

export async function sendInviteAction(formData: FormData): Promise<CommunityActionResult> {
  const session = await requireViewer("Please log in to invite users.");
  if (session.refused) return session.refused;
  const limited = await limitAction("invite", session.user.id);
  if (limited) return toActionState(limited);

  const result = await withWebOrigin(() => sendInvite(session.user.id, {
    communityId: formData.get("communityId"),
    communityName: formData.get("communityName"),
    inviteeUsername: formData.get("inviteeUsername"),
  }));
  if (result.ok) revalidatePath(`/communities/${result.data.communityName}`);
  return toActionState(result);
}

export async function respondToInviteAction(
  inviteId: string,
  accept: boolean
): Promise<CommunityActionResult> {
  const session = await requireViewer("Please log in to respond to invites.");
  if (session.refused) return session.refused;
  const limited = await limitAction("membership", session.user.id);
  if (limited) return toActionState(limited);

  const result = await respondToInvite(session.user.id, inviteId, accept);
  // Layout too: the sidebar lists the communities you belong to.
  if (result.ok) revalidatePath("/", "layout");
  return toActionState(result);
}
