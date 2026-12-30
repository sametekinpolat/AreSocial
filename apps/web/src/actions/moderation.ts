"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ModerationReportStatus } from "@aresocial/shared/api";
import { APP_UPDATED_MESSAGE } from "@aresocial/shared/request-errors";
import {
  ModerationCommentsQuerySchema,
  ModerationPostsQuerySchema,
  ModerationRemovedQuerySchema,
  ModerationReportsQuerySchema,
  type ModerationPostFilter,
  type ReportUserActionKey,
} from "@aresocial/shared/validations/api";
import {
  assignModerator,
  deleteCommunity,
  deleteRule,
  getCommunityReports,
  removeComment,
  removeModerator,
  removePost,
  resolveReportWithAction,
  restrictUser,
  reviewReport,
  revokeRestriction,
  setCommunityOpen,
  setPostPinned,
  setPostLinkPreviewHidden,
  removeLinkPreviewImage,
  transferOwnership,
  updateModeratorPermissions,
  updateRule,
} from "@/lib/services/moderation";
import { getModeratedComments, getModeratedPosts } from "@/lib/services/moderated-content";
import { restoreCommunity } from "@/lib/services/deleted-communities";
import { getRemovedComments, getRemovedPosts, restoreComment, restorePost } from "@/lib/services/removed-content";
import { getRemovedPostMedia, type HiddenMediaItem } from "@/lib/services/media";
import { fail, toActionState, type ActionState, type ServiceResult } from "@/lib/services/result";
import { requireViewer } from "@/lib/viewer";

type ModerationResult = ActionState;

const NOT_SIGNED_IN = "Please log in.";

/**
 * Refreshes the community's moderation page (and, with `alsoCommunity`, its
 * public page and the directory) after a successful change.
 */
function refresh(
  result: ServiceResult<{ communityName: string }>,
  { alsoCommunity = false } = {}
): ModerationResult {
  if (result.ok) {
    const base = `/communities/${result.data.communityName}`;
    revalidatePath(`${base}/moderation`);
    if (alsoCommunity) {
      revalidatePath(base);
      revalidatePath("/communities");
    }
  }
  return toActionState(result);
}

// ─── Reports ─────────────────────────────────────────────────────────────────

/** The next page of a community's reports (#410); the service checks access each time. */
export async function getCommunityReportsAction(communityId: string, status: ModerationReportStatus, cursor?: string | null) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  const query = ModerationReportsQuerySchema.safeParse({ status, cursor: cursor ?? undefined });
  if (!query.success || !z.uuid().safeParse(communityId).success) return fail("INVALID", APP_UPDATED_MESSAGE);
  return getCommunityReports(userId, communityId, query.data);
}

export async function resolveReportAction(reportId: string, communityId: string): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await reviewReport(userId, reportId, communityId, "resolve"));
}

export async function dismissReportAction(reportId: string, communityId: string): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await reviewReport(userId, reportId, communityId, "dismiss"));
}

export async function resolveReportWithActionAction(
  reportId: string,
  communityId: string,
  userAction: ReportUserActionKey,
  reason?: string
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await resolveReportWithAction(userId, reportId, communityId, userAction, reason), { alsoCommunity: true });
}

// ─── Post Moderation ──────────────────────────────────────────────────────────

export async function removePostAction(
  postId: string,
  communityId: string,
  reason?: string
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await removePost(userId, postId, communityId, reason), { alsoCommunity: true });
}

/** Signed URLs for a removed post's photos; the service checks the viewer may see them. */
export async function getRemovedPostMediaAction(
  postId: string
): Promise<{ items: HiddenMediaItem[]; withheld: number } | { error: string }> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  const result = await getRemovedPostMedia(userId, postId);
  return result.ok ? result.data : { error: result.error };
}

export async function removeCommentAction(
  commentId: string,
  communityId: string,
  reason?: string
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await removeComment(userId, commentId, communityId, reason));
}

/** A page of the community's posts, or of its pinned ones (#463); the service checks access each time. */
export async function getModeratedPostsAction(communityId: string, filter: ModerationPostFilter, cursor: string | null) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  const query = ModerationPostsQuerySchema.safeParse({ filter, cursor: cursor ?? undefined });
  if (!query.success || !z.uuid().safeParse(communityId).success) return fail("INVALID", APP_UPDATED_MESSAGE);
  return getModeratedPosts(userId, communityId, query.data);
}

export async function getModeratedCommentsAction(communityId: string, cursor: string | null) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  const query = ModerationCommentsQuerySchema.safeParse({ cursor: cursor ?? undefined });
  if (!query.success || !z.uuid().safeParse(communityId).success) return fail("INVALID", APP_UPDATED_MESSAGE);
  return getModeratedComments(userId, communityId, query.data.cursor);
}

/** A page of what moderators removed (#454); the service checks access each time. */
export async function getRemovedPostsAction(communityId: string, cursor: string | null) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  const query = ModerationRemovedQuerySchema.safeParse({ cursor: cursor ?? undefined });
  if (!query.success || !z.uuid().safeParse(communityId).success) return fail("INVALID", APP_UPDATED_MESSAGE);
  return getRemovedPosts(userId, communityId, query.data.cursor);
}

export async function getRemovedCommentsAction(communityId: string, cursor: string | null) {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  const query = ModerationRemovedQuerySchema.safeParse({ cursor: cursor ?? undefined });
  if (!query.success || !z.uuid().safeParse(communityId).success) return fail("INVALID", APP_UPDATED_MESSAGE);
  return getRemovedComments(userId, communityId, query.data.cursor);
}

/** Brings back a post or comment a moderator removed (#454). */
export async function restoreContentAction(
  what: "post" | "comment",
  id: string,
  communityId: string,
  reason?: string
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(communityId).success) return { error: APP_UPDATED_MESSAGE };
  const restore = what === "post" ? restorePost : restoreComment;
  return refresh(await restore(userId, id, communityId, reason), { alsoCommunity: true });
}

export async function pinPostAction(postId: string, communityId: string, pin: boolean): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await setPostPinned(userId, postId, communityId, pin), { alsoCommunity: true });
}

/** Hides or shows one post's link preview (#104). */
export async function setLinkPreviewHiddenAction(postId: string, communityId: string, hidden: boolean): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await setPostLinkPreviewHidden(userId, postId, communityId, hidden), { alsoCommunity: true });
}

/** Global moderators: removes a link preview's image from every post with that link (#104). */
export async function removeLinkPreviewImageAction(postId: string): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await removeLinkPreviewImage(userId, postId), { alsoCommunity: true });
}

// ─── User Restrictions ────────────────────────────────────────────────────────

export async function muteUserAction(
  targetUsername: string,
  communityId: string,
  reason?: string,
  days?: number
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  // A tab from before #416 sends an end date.
  if (typeof days === "string") return { error: APP_UPDATED_MESSAGE };
  return refresh(await restrictUser(userId, { targetUsername, communityId, type: "MUTE", reason, days }));
}

export async function banUserAction(
  targetUsername: string,
  communityId: string,
  reason?: string
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  // The member count and the team can change (#401).
  return refresh(await restrictUser(userId, { targetUsername, communityId, type: "BAN", reason }), { alsoCommunity: true });
}

export async function revokeRestrictionAction(
  restrictionId: string,
  communityId: string
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await revokeRestriction(userId, restrictionId, communityId));
}

// ─── Community Settings ───────────────────────────────────────────────────────

export async function deleteRuleAction(ruleId: string, communityId: string): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await deleteRule(userId, ruleId, communityId), { alsoCommunity: true });
}

/** Changes a rule's title and description (#677). The service checks `input`. */
export async function updateRuleAction(ruleId: string, communityId: string, input: unknown): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await updateRule(userId, ruleId, communityId, input), { alsoCommunity: true });
}

// ─── Governance: Moderator Roster ─────────────────────────────────────────────

export async function assignModeratorAction(
  targetUsername: string,
  communityId: string,
  permissions: unknown
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await assignModerator(userId, targetUsername, communityId, permissions));
}

export async function removeModeratorAction(targetUserId: string, communityId: string): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await removeModerator(userId, targetUserId, communityId));
}

export async function updateModeratorPermissionsAction(
  targetUserId: string,
  communityId: string,
  permissions: unknown
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await updateModeratorPermissions(userId, targetUserId, communityId, permissions));
}

// ─── Governance: Community Lifecycle ─────────────────────────────────────────

export async function closeCommunityAction(communityId: string, reason?: string): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await setCommunityOpen(userId, communityId, false, reason), { alsoCommunity: true });
}

export async function reopenCommunityAction(communityId: string): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await setCommunityOpen(userId, communityId, true), { alsoCommunity: true });
}

export async function transferOwnershipAction(
  communityId: string,
  newOwnerUsername: string
): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;
  return refresh(await transferOwnership(userId, communityId, newOwnerUsername), { alsoCommunity: true });
}

export async function deleteCommunityAction(communityId: string): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;

  const result = await deleteCommunity(userId, communityId);
  if (result.ok) revalidatePath("/communities");
  return toActionState(result);
}

/** Global moderators: brings a deleted community back (#399). */
export async function restoreCommunityAction(input: { communityId: string; reason: string }): Promise<ModerationResult> {
  const { userId, refused } = await requireViewer(NOT_SIGNED_IN);
  if (refused) return refused;

  const result = await restoreCommunity(userId, input);
  if (result.ok) {
    revalidatePath("/moderation");
    revalidatePath("/communities");
  }
  return toActionState(result);
}
