import { prisma } from "@/lib/prisma";
import { commentPath, postPath } from "@/lib/utils";
import { displayName } from "@/lib/format";
import { previewTextOf } from "@/lib/preview-text";
import { DELETED_AUTHOR, authorState, authorStateSelect } from "@/lib/queries/account-visibility";
import { isPostVisible, postVisibilitySelect } from "@/lib/queries/post-card";
import { NotificationType, Prisma } from "@/generated/prisma/client";
import { noBlockWith } from "@/lib/services/blocks";
import { waitingReportCounts } from "@/lib/services/report-alerts";
import { NOTIFICATION_TEXT } from "@/lib/services/notification-text";
import { ModerationNoticeSchema, RoleNoticeSchema, type ModerationNotice, type RoleNotice } from "@aresocial/shared/moderation";
import { SPOILER_MARKER } from "@aresocial/shared/rich-text/plain-text";
import { typesInFilter } from "@aresocial/shared/notifications";
import type { NotificationFilter, NotificationsQuery } from "@aresocial/shared/validations/api";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import { decodeCursor, encodeCursor, type DecodedCursor } from "@/lib/pagination";
import { signalUnread } from "@/lib/realtime/bus";
import { liveCommunityWhere } from "@/lib/queries/community-visibility";

/** Longest reply / mention excerpt sent to the client. */
const EXCERPT_MAX = 280;

/**
 * The start of a comment, with its spoilers hidden (#418). Clients read it as
 * Markdown, where "[spoiler]: word" disappears and "[spoiler](x)" is a link,
 * so the markers are escaped; the cut never leaves half of one.
 */
function commentExcerpt(comment: { body: string; previewText: string | null }): string {
  const text = previewTextOf(comment);
  if (comment.previewText === null) return text.slice(0, EXCERPT_MAX);
  const last = text.lastIndexOf(SPOILER_MARKER, EXCERPT_MAX - 1);
  const end = last >= 0 && last + SPOILER_MARKER.length > EXCERPT_MAX ? last : EXCERPT_MAX;
  return text.slice(0, end).replaceAll(SPOILER_MARKER, "\\[spoiler\\]");
}

const INVALID_CURSOR = "That page link is not valid. Load your notifications again.";
/** Notifications in a batch. */
const LIST_LIMIT = 50;
/** Most that load again at once, for a list with older ones loaded (#475). */
const RELOAD_LIMIT = 500;

export type SerializedNotification = {
  id: string;
  type:
    | "REPLY"
    | "MENTION"
    | "DIRECT_MESSAGE"
    | "COMMUNITY_INVITE"
    | "COMMUNITY_EVENT"
    | "REPORTS"
    | "URGENT_REPORT"
    | "BADGE_REVOKED"
    | "MALWARE_BLOCKED"
    | "COMMUNITY_DELETED"
    | "MODERATION"
    | "COMMUNITY_ROLE";
  /** One general sentence for the type, for apps that don't know it yet (#444). */
  summary: string;
  isRead: boolean;
  createdAt: string;
  actorHandle: string | null;
  /** For "u/"; `null` when the actor has no username (#183). */
  actorUsername: string | null;
  /** The actor's profile photo; `null` without one, or while their account waits for deletion (#563). */
  actorImage: string | null;
  postId: string | null;
  postTitle: string | null;
  /** The post was removed or deleted (#472): nothing from it is sent, and `href` is its community. */
  postUnavailable: boolean;
  communityName: string | null;
  commentId: string | null;
  inviteCommunityName: string | null;
  inviteId: string | null;
  inviteStatus: "PENDING" | "ACCEPTED" | "REJECTED" | null;
  /** Start of the reply / mention text, if any. */
  excerpt: string | null;
  /** REPORTS (#146): reports still waiting for the viewer there, read now. */
  reportCount: number | null;
  /** URGENT_REPORT (#146): the report's category, e.g. "VIOLENCE". Never who reported. */
  reportCategory: string | null;
  /** REPORTS / URGENT_REPORT: false for a community's alerts, true for site-wide ones. */
  siteWide: boolean;
  /**
   * BADGE_REVOKED (#138): the badge's name (null once it's deleted) and the moderator's reason.
   * MALWARE_BLOCKED (#102, global moderators): `note` is the antivirus signature, the actor the uploader.
   */
  badgeName: string | null;
  note: string | null;
  /** MODERATION (#537): what was done; `note` is the reason. Null if it can't be read. */
  moderation: ModerationNotice | null;
  /** COMMUNITY_ROLE (#537): what changed. Null if it can't be read. */
  role: RoleNotice | null;
  /** DIRECT_MESSAGE (#59): the conversation it's about. */
  conversationId: string | null;
  href: string | null;
};

/**
 * The user's notifications, minus any about someone they blocked or who
 * blocked them (#89): sent by that person, or about their post. Filtered
 * when read rather than deleted, so they come back if the block is undone.
 * The same for anything in a deleted community (#399), except the news that
 * it was deleted.
 */
export function visibleNotificationWhere(userId: string) {
  return {
    userId,
    AND: [
      { OR: [{ actorId: null }, { actor: noBlockWith(userId) }] },
      { OR: [{ postId: null }, { post: { user: noBlockWith(userId), community: liveCommunityWhere } }] },
      { OR: [{ communityId: null }, { community: liveCommunityWhere }, { type: NotificationType.COMMUNITY_DELETED }] },
      { OR: [{ inviteId: null }, { invite: { community: liveCommunityWhere } }] },
    ],
  } satisfies Prisma.NotificationWhereInput;
}

/** SQL: no block between the notification's owner and this user. */
const noBlockSql = (user: Prisma.Sql) => Prisma.sql`NOT EXISTS (
  SELECT 1 FROM "UserBlock" b
  WHERE (b."blockerId" = n."userId" AND b."blockedId" = ${user}) OR (b."blockerId" = ${user} AND b."blockedId" = n."userId")
)`;

/**
 * `visibleNotificationWhere` for a raw query over "Notification" n, for many
 * users at once (#391). Change both together; a test compares them.
 */
export const visibleNotificationSql = Prisma.sql`(
  (n."actorId" IS NULL OR ${noBlockSql(Prisma.sql`n."actorId"`)})
  AND (n."postId" IS NULL OR EXISTS (
    SELECT 1 FROM "Post" np JOIN "Community" nc ON nc.id = np."communityId"
    WHERE np.id = n."postId" AND nc."deletedAt" IS NULL AND ${noBlockSql(Prisma.sql`np."userId"`)}))
  AND (n."communityId" IS NULL OR n.type = 'COMMUNITY_DELETED' OR EXISTS (
    SELECT 1 FROM "Community" nc WHERE nc.id = n."communityId" AND nc."deletedAt" IS NULL))
  AND (n."inviteId" IS NULL OR EXISTS (
    SELECT 1 FROM "CommunityInvite" ni JOIN "Community" nc ON nc.id = ni."communityId"
    WHERE ni.id = n."inviteId" AND nc."deletedAt" IS NULL))
)`;

/** The ones a filter shows (#475), of those the user can see. */
function filteredWhere(userId: string, filter: NotificationFilter): Prisma.NotificationWhereInput {
  const visible = visibleNotificationWhere(userId);
  if (filter === "all") return visible;
  return { ...visible, ...(filter === "unread" ? { isRead: false } : { type: { in: typesInFilter(filter) } }) };
}

/** A batch of notifications, and how many are unread in total, under any filter. */
export type NotificationPage = {
  items: SerializedNotification[];
  unread: number;
  /** For the next older batch; null at the end. */
  nextCursor: string | null;
  /** `createdAt` of the newest one under any filter: the `upTo` for "Mark all read". */
  newest: string | null;
};

/**
 * The newest notifications under `filter`, or the batch after `cursor` (#475).
 * With `since`, a list loads again as far back as it was shown: at least a
 * batch, at most `RELOAD_LIMIT`.
 */
export async function getNotificationPage(
  userId: string,
  { filter = "all", cursor: rawCursor, since }: NotificationsQuery = {}
): Promise<ServiceResult<NotificationPage>> {
  const scope = `notifications:${userId}:${filter}`;
  const after = decodeCursor(rawCursor, scope, "date");
  if (after === "invalid") return fail("INVALID", INVALID_CURSOR);

  let take = LIST_LIMIT;
  if (since && !after) {
    const shown = { ...filteredWhere(userId, filter), createdAt: { gte: new Date(since) } };
    take = Math.max(LIST_LIMIT, await prisma.notification.count({ where: shown, take: RELOAD_LIMIT }));
  }
  const [rows, unread, latest] = await Promise.all([
    listNotifications(userId, { filter, after, take: take + 1 }),
    countUnreadNotifications(userId),
    prisma.notification.findFirst({ where: visibleNotificationWhere(userId), orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  const items = rows.slice(0, take);
  const last = items.at(-1);
  return ok("Notifications loaded.", {
    items,
    unread,
    nextCursor: rows.length > take && last ? encodeCursor({ scope, value: last.createdAt, id: last.id }) : null,
    // The list's own where it can be: one that arrived between the two queries wasn't shown.
    newest: (filter === "all" && !after ? items[0]?.createdAt : latest?.createdAt.toISOString()) ?? null,
  });
}

/** The user's latest notifications, or those after a cursor, newest first, with a link for each. */
export async function listNotifications(
  userId: string,
  { filter = "all", after = null, take = LIST_LIMIT }: { filter?: NotificationFilter; after?: DecodedCursor<"date"> | null; take?: number } = {}
): Promise<SerializedNotification[]> {
  const notifications = await prisma.notification.findMany({
    where: {
      ...filteredWhere(userId, filter),
      ...(after && { OR: [{ createdAt: { lt: after.value } }, { createdAt: after.value, id: { lt: after.id } }] }),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    include: {
      actor: { select: { id: true, username: true, name: true, image: true, ...authorStateSelect } },
      post: {
        select: { ...postVisibilitySelect, id: true, title: true, community: { select: { name: true, isUserProfile: true, deletedAt: true } } },
      },
      comment: { select: { id: true, body: true, previewText: true, isDeleted: true, user: { select: authorStateSelect } } },
      invite: { select: { id: true, status: true, community: { select: { name: true } } } },
      community: { select: { name: true } },
      report: { select: { category: true } },
      badge: { select: { name: true } },
    },
  });
  const reportAlerts = notifications.filter((n) => n.type === "REPORTS").map((n) => n.communityId);
  const waiting = reportAlerts.length ? await waitingReportCounts(userId, reportAlerts) : new Map<string | null, number>();

  return notifications.map((n) => {
    // Their own removed content: its title and text, but no link to it, since its page is gone.
    const isModeration = n.type === "MODERATION";
    // Anyone else's view of a post that's gone (#472): only that it was in this community.
    const postUnavailable = !isModeration && !!n.post && !isPostVisible(n.post);
    const postId = isModeration || postUnavailable ? null : (n.post?.id ?? null);
    const postTitle = postUnavailable ? null : (n.post?.title ?? null);
    const communityName = (isModeration ? null : n.post?.community?.name) ?? n.community?.name ?? null;
    const isReportAlert = n.type === "REPORTS" || n.type === "URGENT_REPORT";
    const commentId = isModeration || postUnavailable ? null : (n.comment?.id ?? null);
    const inviteCommunityName = n.invite?.community?.name ?? null;

    let href: string | null = null;
    if (postId && postTitle && communityName) {
      href = commentId ? commentPath(communityName, postId, postTitle, commentId) : postPath(communityName, postId, postTitle);
    } else if (postUnavailable) {
      // A profile isn't a community to open.
      href = n.post?.community.isUserProfile ? null : `/communities/${communityName}`;
    } else if (inviteCommunityName) {
      href = `/communities/${inviteCommunityName}`;
    }
    // Report alerts open the reports queue they're about.
    if (isReportAlert) href = n.communityId ? `/communities/${communityName}/moderation` : "/moderation";
    if (isModeration) href = communityName ? `/communities/${communityName}` : null;
    // A new role opens the moderation tools it comes with.
    const role = n.type === "COMMUNITY_ROLE" ? (RoleNoticeSchema.safeParse(n.details).data ?? null) : null;
    if (n.type === "COMMUNITY_ROLE" && communityName) {
      const moderates = role && role.change !== "MODERATOR_REMOVED";
      href = `/communities/${communityName}${moderates ? "/moderation" : ""}`;
    }
    // Antivirus alerts open the uploader's profile, while it's listed.
    const actorListed = n.actor && authorState(n.actor) === "listed" ? n.actor.username : null;
    if (n.type === "MALWARE_BLOCKED") href = actorListed ? `/u/${actorListed}` : null;
    if (n.type === "DIRECT_MESSAGE") href = n.conversationId ? `/messages/${n.conversationId}` : "/messages";

    return {
      id: n.id,
      type: n.type as SerializedNotification["type"],
      summary: NOTIFICATION_TEXT[n.type].body,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
      // An actor waiting for deletion (#144) shows as [deleted], with no link or photo.
      actorHandle: n.actor ? (authorState(n.actor) === "listed" ? displayName(n.actor, "someone") : DELETED_AUTHOR) : null,
      actorUsername: n.actor && authorState(n.actor) === "listed" ? n.actor.username : null,
      actorImage: n.actor && authorState(n.actor) === "listed" ? n.actor.image : null,
      postId,
      postTitle,
      postUnavailable,
      communityName,
      commentId,
      inviteCommunityName,
      inviteId: n.invite?.id ?? null,
      inviteStatus: n.invite?.status ?? null,
      excerpt:
        n.comment && !postUnavailable && (isModeration || (!n.comment.isDeleted && authorState(n.comment.user) !== "removed"))
          ? commentExcerpt(n.comment)
          : null,
      reportCount: n.type === "REPORTS" ? (waiting.get(n.communityId) ?? 0) : null,
      reportCategory: n.report?.category ?? null,
      siteWide: isReportAlert && !n.communityId,
      badgeName: n.badge?.name ?? null,
      note: n.type === "BADGE_REVOKED" || n.type === "MALWARE_BLOCKED" || isModeration ? n.note : null,
      moderation: isModeration ? (ModerationNoticeSchema.safeParse(n.details).data ?? null) : null,
      role,
      conversationId: n.conversationId,
      href,
    };
  });
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  return prisma.notification.count({ where: { ...visibleNotificationWhere(userId), isRead: false } });
}

/** Marks one of the user's notifications read; other users' ids are ignored. */
export async function markNotificationRead(userId: string, id: string): Promise<void> {
  await prisma.notification.updateMany({ where: { id, userId }, data: { isRead: true } });
  await signalUnread([userId]);
}

/**
 * Marks all the user can see read. With `upTo`, the `createdAt` of the newest
 * one they were shown, anything newer stays unread (#380). Hidden ones, such
 * as those from someone they blocked, stay unread for when they come back.
 */
export async function markAllNotificationsRead(userId: string, upTo?: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { ...visibleNotificationWhere(userId), isRead: false, createdAt: upTo ? { lte: new Date(upTo) } : undefined },
    data: { isRead: true },
  });
  await signalUnread([userId]);
}

/** How long notifications are kept: NOTIFICATION_RETENTION_DAYS, 90 by default. */
export function notificationRetentionDays(): number {
  const days = Number(process.env.NOTIFICATION_RETENTION_DAYS);
  return Number.isFinite(days) && days > 0 ? days : 90;
}

const PRUNE_BATCH = 5_000;

/**
 * Deletes notifications older than the retention period (#62), read or
 * not, in batches until none are left. Unread report alerts (#146) stay
 * however old they are: they stand for reports still waiting, and
 * `settleReportAlerts` marks them read once handled. Runs daily in the
 * media worker.
 */
export async function pruneOldNotifications(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - notificationRetentionDays() * 24 * 60 * 60 * 1000);
  const where: Prisma.NotificationWhereInput = {
    createdAt: { lt: cutoff },
    NOT: { isRead: false, type: { in: [NotificationType.REPORTS, NotificationType.URGENT_REPORT] } },
  };
  let pruned = 0;
  for (;;) {
    const batch = await prisma.notification.findMany({ where, select: { id: true }, take: PRUNE_BATCH });
    if (!batch.length) break;
    const { count } = await prisma.notification.deleteMany({ where: { id: { in: batch.map((n) => n.id) } } });
    pruned += count;
    if (batch.length < PRUNE_BATCH) break;
  }
  return pruned;
}
