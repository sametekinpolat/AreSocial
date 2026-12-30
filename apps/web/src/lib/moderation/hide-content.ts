import { ModActionType, PostStatus, Prisma, RemovalLevel, ReportStatus } from "@/generated/prisma/client";
import { removalAccess, restrictMedia } from "@/lib/media/access";

/**
 * Hiding a post or comment as a moderator, and closing the reports that
 * answers (#456). Every removal goes through here, inside the caller's
 * transaction, whichever screen it came from.
 */

export type ContentTarget = { postId: string } | { commentId: string };

type Decision = {
  target: ContentTarget;
  actorId: string;
  /** The community the decision is made in. Null for a site-wide one about content outside communities. */
  communityId: string | null;
  isGlobalModerator: boolean;
};

/**
 * Locks the post, comment or direct message until the transaction ends. Call it before
 * changing a report about it: two moderators deciding different reports about
 * the same item would otherwise each wait for the other's.
 */
export async function lockContent(tx: Prisma.TransactionClient, target: ContentTarget | { messageId: string }): Promise<void> {
  if ("postId" in target) await tx.$queryRaw`SELECT id FROM "Post" WHERE id = ${target.postId}::uuid FOR NO KEY UPDATE`;
  else if ("messageId" in target) await tx.$queryRaw`SELECT id FROM "Message" WHERE id = ${target.messageId}::uuid FOR NO KEY UPDATE`;
  else await tx.$queryRaw`SELECT id FROM "Comment" WHERE id = ${target.commentId}::uuid FOR NO KEY UPDATE`;
}

/**
 * Resolves the pending reports about a post or comment that this moderator
 * may decide, and returns their ids. A community moderator closes their
 * community's side only; the global moderators keep their own status (#113)
 * and reports without a community. A global moderator closes both. Reports
 * about the moderator themself stay open (#142).
 */
export async function closeReports(
  tx: Prisma.TransactionClient,
  { target, actorId, communityId, isGlobalModerator }: Decision
): Promise<string[]> {
  const about: Prisma.ReportWhereInput = {
    ...target,
    OR: [{ reportedUserId: null }, { reportedUserId: { not: actorId } }],
  };
  if (!isGlobalModerator && communityId === null) return [];
  const closed = await tx.report.updateManyAndReturn({
    where: { ...about, status: ReportStatus.PENDING, ...(!isGlobalModerator && { communityId }) },
    data: { status: ReportStatus.RESOLVED },
    select: { id: true },
  });
  if (isGlobalModerator) {
    closed.push(
      ...(await tx.report.updateManyAndReturn({
        where: { ...about, platformStatus: ReportStatus.PENDING },
        data: { platformStatus: ReportStatus.RESOLVED },
        select: { id: true },
      }))
    );
  }
  return [...new Set(closed.map((r) => r.id))];
}

/**
 * Hides a post or comment, restricts its media, closes the reports about it
 * and logs the removal with their ids. Null, with nothing changed, when it was
 * already hidden: by its author or by another moderator.
 *
 * `byTeam` says whose decision it is, and so who can restore it (#454). With
 * `takeOver`, the team also makes a community's removal its own, so that the
 * community can't undo it; that counts as a removal.
 */
export async function hideContent(
  tx: Prisma.TransactionClient,
  { details, byTeam, takeOver = false, ...decision }: Decision & { details: Prisma.InputJsonObject; byTeam: boolean; takeOver?: boolean }
): Promise<{ hiddenMedia: number; closedReports: string[] } | null> {
  const { target, actorId, communityId } = decision;
  const isPost = "postId" in target;
  const removable = takeOver ? { OR: [{ isDeleted: false }, { removalLevel: RemovalLevel.COMMUNITY }] } : { isDeleted: false };
  const removal = {
    isDeleted: true,
    removalLevel: byTeam ? RemovalLevel.PLATFORM : RemovalLevel.COMMUNITY,
    removedAt: new Date(),
    removedById: actorId,
  };
  const { count } = isPost
    ? await tx.post.updateMany({ where: { id: target.postId, ...removable }, data: { ...removal, status: PostStatus.REMOVED } })
    : await tx.comment.updateMany({ where: { id: target.commentId, ...removable }, data: { ...removal, removedByMod: true } });
  if (count === 0) return null;

  const hiddenMedia = await restrictMedia(tx, target, removalAccess({ byTeam }));
  const closedReports = await closeReports(tx, decision);
  await tx.modLog.create({
    data: {
      communityId,
      moderatorId: actorId,
      action: isPost ? ModActionType.REMOVE_POST : ModActionType.REMOVE_COMMENT,
      ...(isPost ? { targetPostId: target.postId } : { targetCommentId: target.commentId }),
      details: { ...details, ...(closedReports.length > 0 && { closedReports }) },
    },
  });
  return { hiddenMedia, closedReports };
}
