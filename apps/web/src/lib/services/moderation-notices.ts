import type { Prisma } from "@/generated/prisma/client";
import { NotificationType } from "@/generated/prisma/client";
import { fail, invalid, type ServiceFail } from "@/lib/services/result";
import { ModReasonSchema, REASON_REQUIRED_MESSAGE, type ModerationNotice, type RoleNotice } from "@aresocial/shared/moderation";

/**
 * Telling people about moderation decisions (#537). One notice per decision,
 * whatever it did. It never says who decided or that there was a report.
 */

/** Checks a moderator's reason, for every caller: web actions don't go through the API's schemas. */
export function parseReason(input: unknown, required = false, requiredMessage: string = REASON_REQUIRED_MESSAGE): { reason: string | null } | ServiceFail {
  const parsed = ModReasonSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "That reason isn't valid.");
  if (required && !parsed.data) return fail("INVALID", requiredMessage);
  return { reason: parsed.data ?? null };
}

/** The AreSocial team decided, unless the global moderator is also on the community's own team. */
export const decidedByTeam = (ctx: { isGlobalModerator: boolean; isCommunityOwner: boolean; isCommunityModerator: boolean }) =>
  ctx.isGlobalModerator && !ctx.isCommunityOwner && !ctx.isCommunityModerator;

/**
 * Writes the notice in the decision's own transaction. Returns who to pass
 * to `signalUnread` after the commit: nobody when it's about the
 * moderator's own content or a deleted account.
 *
 * `postId` is only for a removed or restored post of theirs. For a comment, pass just
 * `commentId`: a notification about a post is hidden when its author and
 * the reader have blocked each other.
 */
export async function notifyModeration(
  tx: Prisma.TransactionClient,
  notice: {
    userId: string | null;
    moderatorId: string;
    communityId: string | null;
    postId?: string | null;
    commentId?: string | null;
    reason: string | null;
  } & Pick<ModerationNotice, "byTeam"> &
    Partial<ModerationNotice>
): Promise<string[]> {
  const { userId, moderatorId, communityId, postId, commentId, reason, byTeam, removed, restriction, lifted, community: closure, restored } = notice;
  if (!userId || userId === moderatorId) return [];
  const user = await tx.user.findUnique({ where: { id: userId }, select: { deletedAt: true } });
  if (!user || user.deletedAt) return [];
  // A profile's posts live in a hidden community with no page of its own.
  const community = communityId
    ? await tx.community.findUnique({ where: { id: communityId }, select: { isUserProfile: true } })
    : null;

  const details: ModerationNotice = { removed: removed ?? null, restriction: restriction ?? null, lifted: lifted ?? null, byTeam, ...(closure && { community: closure }), ...(restored && { restored }) };
  await tx.notification.create({
    data: {
      userId,
      type: NotificationType.MODERATION,
      communityId: community && !community.isUserProfile ? communityId : null,
      postId: postId ?? null,
      commentId: commentId ?? null,
      note: reason,
      details,
    },
  });
  return [userId];
}

/** Tells someone about their new role in a community, or its end, in the same transaction. Returns who to pass to `signalUnread`. */
export async function notifyRole(
  tx: Prisma.TransactionClient,
  notice: { userId: string; communityId: string; change: RoleNotice["change"] }
): Promise<string[]> {
  const { userId, communityId, change } = notice;
  const details: RoleNotice = { change };
  await tx.notification.create({ data: { userId, type: NotificationType.COMMUNITY_ROLE, communityId, details } });
  return [userId];
}
