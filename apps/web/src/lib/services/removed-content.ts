import { MediaStatus, ModActionType, PostStatus, Prisma, RemovalLevel } from "@/generated/prisma/client";
import { requestMediaRelocation, releaseMedia } from "@/lib/media/access";
import { isFail, requirePermission, writeModLog, type InCommunity } from "@/lib/moderation/guard";
import { lockContent, type ContentTarget } from "@/lib/moderation/hide-content";
import type { ModerationContext } from "@/lib/moderation/permissions";
import { decodeCursor, encodeCursor } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { signalUnread } from "@/lib/realtime/bus";
import { resumeEventNotifications } from "@/lib/services/events";
import { decidedByTeam, notifyModeration, parseReason } from "@/lib/services/moderation-notices";
import { fail, guard, ok, type ServiceResult } from "@/lib/services/result";
import type { ModerationRemovedComment, ModerationRemovedPost, Page } from "@aresocial/shared/api";
import { RESTORE_WINDOW_DAYS } from "@aresocial/shared/moderation";
import { REPORT_LIMITS } from "@aresocial/shared/validations/report";

/**
 * What moderators removed, and bringing it back (#454). Only something with a
 * `removalLevel` counts: what its author deleted never shows here and can't
 * be restored.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

type Db = Prisma.TransactionClient | typeof prisma;

type Removed = { userId: string; removalLevel: RemovalLevel | null; removedAt: Date | null; removedById: string | null };

type Viewer = {
  userId: string;
  isGlobalModerator: boolean;
  /** The owner, with nobody else on the team who manages posts. */
  isOnlyModerator: boolean;
  communityDeleted: boolean;
};

async function loadViewer(db: Db, userId: string, communityId: string, ctx: ModerationContext): Promise<Viewer> {
  const [community, others] = await Promise.all([
    db.community.findUnique({ where: { id: communityId }, select: { deletedAt: true } }),
    ctx.isCommunityOwner ? db.communityModerator.count({ where: { communityId, canManagePosts: true, userId: { not: userId } } }) : 1,
  ]);
  return { userId, isGlobalModerator: ctx.isGlobalModerator, isOnlyModerator: others === 0, communityDeleted: community?.deletedAt != null };
}

const restorableSince = () => new Date(Date.now() - RESTORE_WINDOW_DAYS * DAY_MS);

/** Leaves out what was removed too long ago for a community's moderators to restore. Global moderators see everything. */
export const seesRemovals = (viewer: { isGlobalModerator: boolean }) =>
  viewer.isGlobalModerator ? {} : { OR: [{ removedAt: null }, { removedAt: { gte: restorableSince() } }] };

/** Why this viewer, who manages the community's posts, can't restore this removal, or null. */
function restoreBlocked(item: Removed, viewer: Viewer, what: "post" | "comment"): string | null {
  const isTeams = item.removalLevel === RemovalLevel.PLATFORM;
  if (viewer.communityDeleted) return "Restore the community first.";
  if (isTeams && !viewer.isGlobalModerator) return "Removed by the AreSocial team. Only they can restore it.";
  if (!viewer.isGlobalModerator && item.removedAt! < restorableSince()) {
    return `Removed more than ${RESTORE_WINDOW_DAYS} days ago, so it can't be restored.`;
  }
  // Someone else's decision about your own content isn't yours to undo, unless there is nobody else to ask.
  const ownDecision = item.removedById === viewer.userId || (viewer.isOnlyModerator && !isTeams);
  if (item.userId === viewer.userId && !ownDecision) return `This is your own ${what}, so another moderator has to restore it.`;
  return null;
}

// ─── The Removed lists ───────────────────────────────────────────────────────

export const INVALID_CURSOR = "That page link is not valid. Reload the page and try again.";

const removedSelect = { id: true, userId: true, createdAt: true, removalLevel: true, removedAt: true, removedById: true, user: { select: { id: true, username: true } } } as const;

/** One page of removals, latest first. `find` runs the query for posts or for comments. */
async function listRemoved<T extends Removed & { id: string; createdAt: Date }>(
  userId: string,
  communityId: string,
  what: "post" | "comment",
  rawCursor: string | null | undefined,
  find: (args: {
    where: { removalLevel: { not: null }; AND: [ReturnType<typeof seesRemovals>, { OR?: [{ removedAt: { lt: Date } }, { removedAt: Date; id: { lt: string } }] }] };
    orderBy: [{ removedAt: "desc" }, { id: "desc" }];
    take: number;
  }) => Promise<T[]>
) {
  const ctx = await requirePermission(userId, communityId, "canManagePosts");
  if (isFail(ctx)) return ctx;
  const scope = `removed:${what}:${communityId}`;
  const after = decodeCursor(rawCursor, scope, "date");
  if (after === "invalid") return fail("INVALID", INVALID_CURSOR);

  const size = REPORT_LIMITS.contentPageSize;
  const [viewer, rows] = await Promise.all([
    loadViewer(prisma, userId, communityId, ctx),
    find({
      where: {
        removalLevel: { not: null },
        AND: [seesRemovals(ctx), after ? { OR: [{ removedAt: { lt: after.value } }, { removedAt: after.value, id: { lt: after.id } }] } : {}],
      },
      orderBy: [{ removedAt: "desc" }, { id: "desc" }],
      take: size + 1,
    }),
  ]);
  const items = rows.slice(0, size);
  const last = rows.length > size ? items.at(-1) : undefined;
  const people = await prisma.user.findMany({
    where: { id: { in: [...new Set(items.flatMap((r) => r.removedById ?? []))] } },
    select: { id: true, username: true },
  });
  return ok("", {
    nextCursor: last ? encodeCursor({ scope, value: last.removedAt!.toISOString(), id: last.id }) : null,
    items: items.map((row) => ({
      row,
      createdAt: row.createdAt.toISOString(),
      removal: {
        at: row.removedAt!.toISOString(),
        by: people.find((p) => p.id === row.removedById) ?? null,
        byTeam: row.removalLevel === RemovalLevel.PLATFORM,
        blocked: restoreBlocked(row, viewer, what),
      },
    })),
  });
}

/** Posts moderators removed from the community, with their text (#454). Needs "manage posts". */
export async function getRemovedPosts(userId: string, communityId: string, cursor?: string | null): Promise<ServiceResult<Page<ModerationRemovedPost>>> {
  const page = await listRemoved(userId, communityId, "post", cursor, ({ where, ...args }) =>
    prisma.post.findMany({
      ...args,
      where: { ...where, communityId },
      select: { ...removedSelect, title: true, body: true, linkUrl: true, _count: { select: { media: { where: { status: MediaStatus.READY } } } } },
    })
  );
  if (!page.ok) return page;
  return ok("", {
    nextCursor: page.data.nextCursor,
    items: page.data.items.map(({ row, ...rest }) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      linkUrl: row.linkUrl,
      user: row.user,
      mediaCount: row._count.media,
      ...rest,
    })),
  });
}

/** Comments moderators removed from the community (#454). Needs "manage posts". */
export async function getRemovedComments(userId: string, communityId: string, cursor?: string | null): Promise<ServiceResult<Page<ModerationRemovedComment>>> {
  const page = await listRemoved(userId, communityId, "comment", cursor, ({ where, ...args }) =>
    prisma.comment.findMany({
      ...args,
      where: { ...where, post: { communityId } },
      select: { ...removedSelect, body: true, post: { select: { id: true, title: true } } },
    })
  );
  if (!page.ok) return page;
  return ok("", {
    nextCursor: page.data.nextCursor,
    items: page.data.items.map(({ row, ...rest }) => ({ id: row.id, body: row.body, user: row.user, post: row.post, ...rest })),
  });
}

// ─── Restoring ───────────────────────────────────────────────────────────────

const CLEARED = { isDeleted: false, removalLevel: null, removedAt: null, removedById: null };

/**
 * Brings back a post or comment a moderator removed, with its photos, and
 * tells its author. A post comes back unpinned, so a community can't end up
 * over its pin limit. An announcement brings its event back (#411). Reports
 * stay resolved, and a ban or mute given with the removal stays.
 */
async function restoreContent(
  userId: string,
  target: ContentTarget,
  communityId: string,
  rawReason: unknown
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canManagePosts", "You don't have permission to manage posts.");
  if (isFail(ctx)) return ctx;
  const checked = parseReason(rawReason);
  if (isFail(checked)) return checked;
  const { reason } = checked;
  const what = "postId" in target ? "post" : "comment";
  const select = { userId: true, isDeleted: true, removalLevel: true, removedAt: true, removedById: true } as const;

  return guard("restoreContent", "Something went wrong.", async () => {
    const done = await prisma.$transaction(async (tx) => {
      // Read after the lock: of two moderators at once, the second finds it restored.
      await lockContent(tx, target);
      const item =
        "postId" in target
          ? await tx.post.findUnique({ where: { id: target.postId, communityId }, select })
          : await tx.comment.findUnique({ where: { id: target.commentId, post: { communityId } }, select });
      if (!item) return fail("NOT_FOUND", `This ${what} doesn't exist.`);
      if (!item.isDeleted) return fail("CONFLICT", `This ${what} was already restored.`);
      if (!item.removalLevel) return fail("FORBIDDEN", `Only a ${what} that a moderator removed can be restored.`);
      const blocked = restoreBlocked(item, await loadViewer(tx, userId, communityId, ctx), what);
      if (blocked) return fail("FORBIDDEN", blocked);

      if ("postId" in target) {
        await tx.post.update({ where: { id: target.postId }, data: { ...CLEARED, status: PostStatus.PUBLISHED, isPinned: false } });
      } else {
        await tx.comment.update({ where: { id: target.commentId }, data: { ...CLEARED, removedByMod: false } });
      }
      const media = await releaseMedia(tx, target);
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: "postId" in target ? ModActionType.RESTORE_POST : ModActionType.RESTORE_COMMENT,
        ...("postId" in target ? { targetPostId: target.postId } : { targetCommentId: target.commentId }),
        details: { reason },
      });
      const told = await notifyModeration(tx, {
        userId: item.userId,
        moderatorId: userId,
        communityId,
        ...target,
        reason,
        restored: what,
        byTeam: decidedByTeam(ctx),
      });
      return { media, told };
    });
    if ("ok" in done) return done;
    await signalUnread(done.told);
    requestMediaRelocation(done.media);
    if ("postId" in target) await resumeEventNotifications(target.postId);
    return ok(what === "post" ? "Post restored." : "Comment restored.", { communityName: ctx.communityName });
  });
}

export const restorePost = (userId: string, postId: string, communityId: string, reason?: unknown) =>
  restoreContent(userId, { postId }, communityId, reason);

export const restoreComment = (userId: string, commentId: string, communityId: string, reason?: unknown) =>
  restoreContent(userId, { commentId }, communityId, reason);
