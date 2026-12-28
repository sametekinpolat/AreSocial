import { canUseGlobalModeratorTools } from "@/lib/moderation/global-moderator";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { signalUnread } from "@/lib/realtime/bus";
import { notAbout, settleAlerts } from "@/lib/services/report-alerts";
import {
  CommunityStatus,
  MediaAccess,
  MediaBucket,
  MediaPurpose,
  MediaStatus,
  ModActionType,
  NotificationType,
  PostStatus,
  Prisma,
  type RemovalLevel,
  ReportStatus,
  RestrictionType,
} from "@/generated/prisma/client";
import type { ModerationContext } from "@/lib/moderation/permissions";
import { isFail, requirePermission, writeModLog, type InCommunity } from "@/lib/moderation/guard";
import { closeReports, hideContent, lockContent, type ContentTarget } from "@/lib/moderation/hide-content";
import { countReportQueue, INVALID_REPORT_CURSOR, listReportPage, listReportQueue } from "@/lib/moderation/report-queue";
import type { ModerationReportStatus } from "@aresocial/shared/api";
import type { GoneBy } from "@aresocial/shared/moderation";
import { requestMediaRelocation } from "@/lib/media/access";
import { ensureLinkPreview } from "@/lib/media/link-preview-store";
import { normalizeUsername } from "@/lib/username";
import { activeRestrictionWhere } from "@/lib/services/restrictions";
import { decidedByTeam, notifyModeration, notifyRole, parseReason } from "@/lib/services/moderation-notices";
import { findReplacement, handOverCommunity, isLeaving, lockOwnership } from "@/lib/services/community-handover";
import { endMembership, isBannedFrom, lockMembership } from "@/lib/services/community-access";
import { displayOrder } from "@/lib/services/community-lists";
import { fail, guard, invalid, ok, type ServiceFail, type ServiceResult } from "@/lib/services/result";
import { canReopenCommunity, COMMUNITY_CLOSURE, governsForPlatform } from "@aresocial/shared/communities";
import {
  LinkPreviewHiddenBodySchema,
  ModeratorPermissionsPatchSchema,
  ModeratorPermissionsSchema,
  PinBodySchema,
  ReportUserActionSchema,
  RestrictionBodySchema,
  RuleBodySchema,
  type ReportUserActionKey,
} from "@aresocial/shared/validations/api";
import { resolveBlockedReason } from "@aresocial/shared/reports/permissions";
import { seesRemovals } from "@/lib/services/removed-content";
import { ownReportError } from "@/lib/services/reports";
import { MAX_PINNED_POSTS, activePinWhere, visiblePostWhere } from "@/lib/queries/post-card";
import { liveCommunityWhere, realCommunity } from "@/lib/queries/community-visibility";


// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Resolves a typed username ("ada", "@ada", "u/ada") to the user. */
async function findUserByUsername(raw: string) {
  const username = normalizeUsername(raw);
  if (!username) return null;
  return prisma.user.findUnique({
    where: { username },
    select: { id: true, username: true },
  });
}

/** A pending report in this community, or why it can't be acted on. */
async function findPendingReport(reportId: string, communityId: string) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: { status: true, communityId: true, reportedUserId: true, commentId: true, postId: true },
  });
  if (!report) return fail("NOT_FOUND", "Report not found.");
  if (report.communityId !== communityId) return fail("INVALID", "Report does not belong to this community.");
  if (report.status !== ReportStatus.PENDING) return fail("CONFLICT", "This report has already been reviewed.");
  return report;
}

async function hasActiveRestriction(
  communityId: string,
  userId: string,
  type: RestrictionType,
  db: Prisma.TransactionClient | typeof prisma = prisma
) {
  const existing = await db.communityRestriction.findFirst({
    where: { communityId, userId, type, ...activeRestrictionWhere() },
    select: { id: true },
  });
  return existing !== null;
}

/**
 * Why this person can't be banned (#401), or `null`. The owner and global
 * moderators never can; a moderator only by someone who governs the
 * community. Call it inside the ban's transaction, after lockMembership.
 */
async function banTargetProblem(
  tx: Prisma.TransactionClient,
  targetUserId: string,
  communityId: string,
  actor: { canGovernCommunity: boolean }
): Promise<ServiceFail | null> {
  const community = await tx.community.findUnique({ where: { id: communityId }, select: { ownerId: true } });
  if (community?.ownerId === targetUserId) return fail("FORBIDDEN", "The community's owner can't be banned.");
  if (await tx.globalModerator.findUnique({ where: { userId: targetUserId }, select: { userId: true } })) {
    return fail("FORBIDDEN", "Global moderators can't be banned from a community.");
  }
  if (actor.canGovernCommunity) return null;
  const moderator = await tx.communityModerator.findUnique({
    where: { userId_communityId: { userId: targetUserId, communityId } },
    select: { userId: true },
  });
  return moderator ? fail("FORBIDDEN", "Only the owner or a global moderator can ban a moderator.") : null;
}

const bannedTarget = (username: string | null) => fail("CONFLICT", `u/${username} is banned from this community.`);
const leavingTarget = (username: string | null) =>
  fail("CONFLICT", `u/${username}'s account is being deleted, so they can't take this role.`);

// Someone else was faster (#367).
const postGone = () => fail("NOT_FOUND", "This post was already removed or deleted.");
const commentGone = () => fail("NOT_FOUND", "This comment was already removed or deleted.");
const restrictionGone = () => fail("NOT_FOUND", "This restriction was already lifted.");

// ─── Reads ────────────────────────────────────────────────────────────────────

const PANEL_LIMIT = 100;
const MOD_LOG_LIMIT = 200;

type ReportQuery = Pick<Prisma.ReportFindManyArgs, "where" | "orderBy" | "take">;

/** A community queue's reports; those about the viewer are marked `aboutYou`, without their reporter (#142). */
const findQueueReports = (viewerId: string) => async (query: ReportQuery) => {
  const reports = await prisma.report.findMany({
    ...query,
    select: {
      id: true,
      status: true,
      category: true,
      categoryDetail: true,
      platformStatus: true,
      aboutModerator: true,
      reportedUserId: true,
      customReason: true,
      createdAt: true,
      reporter: { select: { id: true, username: true } },
      reportedUser: { select: { id: true, username: true } },
      post: { select: { id: true, title: true, isDeleted: true, event: { select: { id: true } } } },
      comment: { select: { id: true, body: true, isDeleted: true, post: { select: { id: true, title: true } } } },
      rule: { select: { title: true } },
    },
  });
  return reports.map(({ reportedUserId, reporter, post, ...r }) => {
    const aboutYou = reportedUserId === viewerId;
    return {
      ...r,
      post: post && { id: post.id, title: post.title, isDeleted: post.isDeleted, isEvent: post.event !== null },
      aboutYou,
      reporter: aboutYou ? null : reporter,
    };
  });
};

/**
 * A page of the community's reports with one status, and the counts of all
 * (#410). For its moderators; access is checked on every page.
 */
export async function getCommunityReports(
  userId: string,
  communityId: string,
  query: { status: ModerationReportStatus; cursor?: string | null }
) {
  const ctx = await requirePermission(userId, communityId, "hasAnyAccess");
  if (isFail(ctx)) return ctx;
  const [page, counts] = await Promise.all([
    listReportPage(communityId, userId, query, findQueueReports(userId)),
    countReportQueue(communityId, userId),
  ]);
  return page === "invalid" ? fail("INVALID", INVALID_REPORT_CURSOR) : ok("", { ...page, counts });
}

export type CommunityReport = Extract<Awaited<ReturnType<typeof getCommunityReports>>, { ok: true }>["data"]["items"][number];

/** The panel's own report list (`listReportQueue`), for installed apps without pages. Callers check `ctx.hasAnyAccess` first. */
export const getPanelReports = (communityId: string, viewerId: string) =>
  listReportQueue(communityId, viewerId, findQueueReports(viewerId));

/** Who took a post or comment down (#454). */
const goneBy = (item: { isDeleted: boolean; removalLevel: RemovalLevel | null; removedByMod?: boolean }): GoneBy | null =>
  !item.isDeleted ? null : item.removalLevel ? "MODERATOR" : item.removedByMod ? "UNKNOWN" : "AUTHOR";

/** What decides which lists `getModerationPanel` loads. */
type PanelPermissions = Pick<ModerationContext, "canManagePosts" | "canRestrictUsers" | "canManageSettings" | "canGovernCommunity" | "isGlobalModerator">;

/**
 * What the moderation panel shows besides the reports. Lists the viewer's
 * permissions don't cover aren't loaded and come empty; the mod log is for
 * every moderator (#470). Callers check `ctx.hasAnyAccess` first.
 */
export async function getModerationPanel(communityId: string, viewer: PanelPermissions) {
  const [posts, comments, restrictions, modLogs, rules, moderators, flairs] = await Promise.all([
    viewer.canManagePosts ? prisma.post.findMany({
      where: { communityId, ...seesRemovals(viewer) },
      orderBy: { createdAt: "desc" },
      take: PANEL_LIMIT,
      select: {
        id: true,
        title: true,
        status: true,
        isPinned: true,
        isDeleted: true,
        removalLevel: true,
        createdAt: true,
        linkUrl: true,
        linkPreviewHiddenByMod: true,
        linkPreview: { select: { imageVariants: true } },
        flair: { select: { id: true, name: true, colorHex: true } },
        event: { select: { id: true } },
        user: { select: { id: true, username: true } },
      },
    }) : [],
    viewer.canManagePosts ? prisma.comment.findMany({
      where: { post: { communityId }, ...seesRemovals(viewer) },
      orderBy: { createdAt: "desc" },
      take: PANEL_LIMIT,
      select: {
        id: true,
        body: true,
        isDeleted: true,
        removalLevel: true,
        removedByMod: true,
        createdAt: true,
        user: { select: { id: true, username: true } },
        post: { select: { id: true, title: true } },
      },
    }) : [],
    viewer.canRestrictUsers ? prisma.communityRestriction.findMany({
      where: { communityId, ...activeRestrictionWhere() },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        type: true,
        reason: true,
        expiresAt: true,
        createdAt: true,
        user: { select: { id: true, username: true } },
        moderator: { select: { id: true, username: true } },
      },
    }) : [],
    prisma.modLog.findMany({
      where: { communityId },
      orderBy: { createdAt: "desc" },
      take: MOD_LOG_LIMIT,
      select: {
        id: true,
        action: true,
        details: true,
        createdAt: true,
        moderator: { select: { id: true, username: true } },
        targetUser: { select: { id: true, username: true } },
        targetPost: { select: { title: true } },
        targetComment: { select: { body: true } },
      },
    }),
    viewer.canManageSettings ? prisma.communityRule.findMany({
      where: { communityId },
      orderBy: displayOrder,
      select: { id: true, title: true, description: true, displayOrder: true },
    }) : [],
    viewer.canGovernCommunity ? prisma.communityModerator.findMany({
      where: { communityId },
      select: {
        userId: true,
        canManageSettings: true,
        canManagePosts: true,
        canRestrictUsers: true,
        user: { select: { id: true, username: true, deletionScheduledAt: true } },
      },
    }) : [],
    // Active flairs (#320): what a moderator can give a post.
    viewer.canManagePosts ? prisma.postFlair.findMany({
      where: { communityId, active: true },
      orderBy: displayOrder,
      select: { id: true, name: true, colorHex: true },
    }) : [],
  ]);

  // Counted for the listed posts only (#387).
  const media = posts.length === 0 ? [] : await prisma.media.groupBy({
    by: ["postId"],
    where: { postId: { in: posts.map((p) => p.id) }, status: MediaStatus.READY },
    _count: { _all: true },
  });
  const mediaCounts = new Map(media.map((m) => [m.postId, m._count._all]));

  return {
    posts: posts.map(({ linkPreview, removalLevel, event, ...p }) => ({
      ...p,
      isEvent: event !== null,
      goneBy: goneBy({ ...p, removalLevel }),
      status: p.status as string,
      mediaCount: mediaCounts.get(p.id) ?? 0,
      previewHasImage: !!linkPreview?.imageVariants,
    })),
    comments: comments.map(({ removalLevel, removedByMod, ...c }) => ({ ...c, goneBy: goneBy({ ...c, removalLevel, removedByMod }) })),
    restrictions: restrictions.map((r) => ({ ...r, type: r.type as string })),
    modLogs: modLogs.map((l) => ({ ...l, action: l.action as string })),
    rules,
    // Only that they're leaving (#409), not when.
    moderators: moderators.map(({ user: { deletionScheduledAt, ...user }, ...m }) => ({ ...m, user, isLeaving: deletionScheduledAt !== null })),
    flairs,
  };
}

/**
 * Header data for a community's moderation page; `null` if it doesn't exist.
 * A deleted one (#399) exists for global moderators only.
 */
export async function getModeratedCommunity(name: string, viewerId: string) {
  const community = await prisma.community.findUnique({
    where: { name },
    select: { id: true, name: true, ownerId: true, status: true, closedByPlatform: true, platformCloseReason: true, deletedAt: true },
  });
  if (!community) return null;
  const { deletedAt, ...data } = community;
  if (deletedAt && !(await canUseGlobalModeratorTools(viewerId))) return null;
  return { ...data, isDeleted: deletedAt !== null };
}

/**
 * Whether `userId` may use the global moderator tools: a global moderator
 * with an authenticator app (#348). Without one every tool refuses, and
 * `getTwoFactorStatus` reports `required` so the clients show the set-up
 * prompt. For the role itself (badges, who can message), read
 * GlobalModerator directly.
 */
export async function isGlobalModerator(userId: string): Promise<boolean> {
  return canUseGlobalModeratorTools(userId);
}

/**
 * Communities with the number of reports waiting for the viewer. Every one
 * with waiting reports comes first, most reports first (#410), then the
 * newest others. Global mods only.
 */
export async function getPlatformModerationOverview(viewerId: string) {
  const waiting = await prisma.report.groupBy({
    by: ["communityId"],
    where: { status: ReportStatus.PENDING, community: realCommunity, ...notAbout(viewerId) },
    _count: { _all: true },
  });
  const pending = new Map(waiting.map((r) => [r.communityId!, r._count._all]));
  const ids = [...pending.keys()];
  const list = (where: Prisma.CommunityWhereInput, take?: number) =>
    prisma.community.findMany({
      where: { ...realCommunity, ...where },
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, name: true, status: true, closedByPlatform: true, memberCount: true },
    });
  const [withReports, others] = await Promise.all([
    list({ id: { in: ids } }),
    list({ id: { notIn: ids } }, Math.max(0, PANEL_LIMIT - ids.length)),
  ]);
  return [...withReports, ...others]
    .map((c) => ({ ...c, status: c.status as string, pendingReports: pending.get(c.id) ?? 0 }))
    .sort((x, y) => y.pendingReports - x.pendingReports);
}

// ─── Reports ─────────────────────────────────────────────────────────────────

/** Closes a pending report as resolved or dismissed, with no further action. */
export async function reviewReport(
  userId: string,
  reportId: string,
  communityId: string,
  outcome: "resolve" | "dismiss"
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "hasAnyAccess");
  if (isFail(ctx)) return ctx;

  const report = await findPendingReport(reportId, communityId);
  if (isFail(report)) return report;
  if (report.reportedUserId === userId) return ownReportError();

  const resolve = outcome === "resolve";
  return guard(`${outcome}Report`, "Something went wrong.", async () => {
    const decided = await prisma.$transaction(async (tx) => {
      // Of two moderators at once, the first decision stands (#410).
      const { count } = await tx.report.updateMany({
        where: { id: reportId, status: ReportStatus.PENDING },
        data: { status: resolve ? ReportStatus.RESOLVED : ReportStatus.DISMISSED },
      });
      if (count === 0) return false;
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: resolve ? ModActionType.RESOLVE_REPORT : ModActionType.DISMISS_REPORT,
        details: { reportId },
      });
      return true;
    });
    if (!decided) return fail("CONFLICT", "This report has already been reviewed.");
    await settleAlerts(communityId);
    return ok(resolve ? "Report resolved." : "Report dismissed.", { communityName: ctx.communityName });
  });
}

const MUTE_DAYS: Record<Exclude<ReportUserActionKey, "none" | "ban">, number> = { mute_1d: 1, mute_2d: 2, mute_7d: 7 };
const DAY_MS = 24 * 60 * 60 * 1000;

const alreadyRestricted = (isBan: boolean) =>
  fail(
    "CONFLICT",
    isBan ? "This user is already banned from this community." : "This user already has an active mute in this community."
  );

/**
 * Resolves a report: removes the reported post or comment (if any) and
 * optionally mutes or bans the reported user, who gets one notice for all
 * of it (#537); a ban needs a reason. Other pending reports about
 * the post or comment are resolved with it, the site-wide side too when a
 * global moderator decides (#456). Removing needs "manage posts" (#407),
 * restricting needs "restrict users".
 */
export async function resolveReportWithAction(
  userId: string,
  reportId: string,
  communityId: string,
  rawAction: unknown,
  rawReason?: unknown
): Promise<ServiceResult<InCommunity>> {
  const parsedAction = ReportUserActionSchema.safeParse(rawAction);
  if (!parsedAction.success) return invalid(parsedAction.error, "Pick an action.");
  const userAction = parsedAction.data;

  const ctx = await requirePermission(userId, communityId, "hasAnyAccess");
  if (isFail(ctx)) return ctx;
  const restricting = userAction !== "none";
  if (restricting && !ctx.canRestrictUsers) {
    return fail("FORBIDDEN", "You don't have permission to restrict users.");
  }

  const report = await findPendingReport(reportId, communityId);
  if (isFail(report)) return report;
  // Checked before anything else about the report: nobody acts on reports about themself (#142).
  if (report.reportedUserId === userId) return ownReportError();
  const blocked = resolveBlockedReason(report.commentId ? "comment" : report.postId ? "post" : null, ctx.canManagePosts);
  if (blocked) return fail("FORBIDDEN", blocked);

  const isBan = userAction === "ban";
  const restrictionType = isBan ? RestrictionType.BAN : RestrictionType.MUTE;
  const targetUserId = report.reportedUserId;
  const target: ContentTarget | null = report.postId
    ? { postId: report.postId }
    : report.commentId
      ? { commentId: report.commentId }
      : null;

  if (restricting) {
    if (!targetUserId) return fail("INVALID", "No user associated with this report to restrict.");
    if (targetUserId === userId) return fail("INVALID", "You cannot restrict yourself.");
    if (await hasActiveRestriction(communityId, targetUserId, restrictionType)) {
      return alreadyRestricted(isBan);
    }
  }
  const checked = parseReason(rawReason, isBan);
  if (isFail(checked)) return checked;
  const { reason } = checked;

  const durationDays = userAction === "none" || userAction === "ban" ? null : MUTE_DAYS[userAction];
  const expiresAt = durationDays ? new Date(Date.now() + durationDays * DAY_MS) : null;

  return guard("resolveReportWithAction", "Something went wrong.", async () => {
    let hidden = 0;
    let told: string[] = [];
    const refused = await prisma.$transaction(async (tx) => {
      // Before any write, so a refused ban leaves the report pending (#401).
      if (restricting && targetUserId) {
        await lockMembership(tx, targetUserId, communityId);
        const problem = isBan ? await banTargetProblem(tx, targetUserId, communityId, ctx) : null;
        if (problem) return problem;
        if (await hasActiveRestriction(communityId, targetUserId, restrictionType, tx)) return alreadyRestricted(isBan);
      }
      // Every path locks the content before its reports, so two moderators can't block each other (#456).
      if (target) await lockContent(tx, target);
      // Only one of two moderators at once decides, so there is one notice (#537).
      const { count: decided } = await tx.report.updateMany({
        where: { id: reportId, status: ReportStatus.PENDING },
        data: { status: ReportStatus.RESOLVED },
      });
      if (decided === 0) return fail("CONFLICT", "This report has already been reviewed.");
      let removed: "post" | "comment" | null = null;

      if (target) {
        const decision = { target, actorId: userId, communityId, isGlobalModerator: ctx.isGlobalModerator };
        const done = await hideContent(tx, { ...decision, byTeam: decidedByTeam(ctx), details: { reason, via: "report_resolve" } });
        if (done) {
          removed = "postId" in target ? "post" : "comment";
          hidden = done.hiddenMedia;
        } else {
          // Already gone (by the author or another moderator): the other reports are answered all the same.
          await closeReports(tx, decision);
        }
      }

      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.RESOLVE_REPORT,
        details: { reportId, userAction },
      });

      if (restricting && targetUserId) {
        const restriction = await tx.communityRestriction.create({
          data: {
            communityId,
            userId: targetUserId,
            moderatorId: userId,
            type: restrictionType,
            reason,
            expiresAt: isBan ? null : expiresAt,
          },
          select: { id: true },
        });
        await writeModLog(tx, {
          communityId,
          moderatorId: userId,
          action: isBan ? ModActionType.BAN_USER : ModActionType.MUTE_USER,
          targetUserId,
          details: {
            reason,
            restrictionId: restriction.id,
            expiresAt: expiresAt?.toISOString() ?? null,
            ...(isBan ? await endMembership(tx, targetUserId, communityId) : {}),
          },
        });
      }
      if (removed || restricting) {
        told = await notifyModeration(tx, {
          userId: targetUserId,
          moderatorId: userId,
          communityId,
          postId: removed === "post" ? report.postId : null,
          commentId: removed === "comment" ? report.commentId : null,
          reason,
          removed,
          restriction: restricting ? { type: restrictionType, until: expiresAt?.toISOString() ?? null } : null,
          byTeam: decidedByTeam(ctx),
        });
      }
      return null;
    });
    if (refused) return refused;

    await signalUnread(told);
    requestMediaRelocation(hidden);
    await settleAlerts(communityId);
    const message = !restricting
      ? "Report resolved."
      : isBan
        ? "Report resolved and user permanently banned."
        : `Report resolved and user muted for ${durationDays} day${durationDays === 1 ? "" : "s"}.`;
    return ok(message, { communityName: ctx.communityName });
  });
}

// ─── Posts & comments ────────────────────────────────────────────────────────

/** "Post removed. 3 reports closed.", so the moderator knows the queue is done too (#456). */
const removedMessage = (what: string, reports: number) =>
  `${what} removed.${reports > 0 ? ` ${reports} report${reports === 1 ? "" : "s"} closed.` : ""}`;

export async function removePost(
  userId: string,
  postId: string,
  communityId: string,
  rawReason?: string
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(
    userId,
    communityId,
    "canManagePosts",
    "Unauthorized: post management permission required."
  );
  if (isFail(ctx)) return ctx;

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { status: true, isDeleted: true, communityId: true, userId: true },
  });
  if (!post || post.isDeleted) return postGone();
  if (post.communityId !== communityId) return fail("INVALID", "Post does not belong to this community.");
  if (post.status === PostStatus.REMOVED) return fail("CONFLICT", "Post has already been removed.");
  const checked = parseReason(rawReason);
  if (isFail(checked)) return checked;
  const { reason } = checked;

  return guard("removePost", "Something went wrong.", async () => {
    const done = await prisma.$transaction(async (tx) => {
      // Checked again in the write: two moderators at once log and send one removal (#537).
      const removal = await hideContent(tx, {
        target: { postId },
        actorId: userId,
        communityId,
        isGlobalModerator: ctx.isGlobalModerator,
        byTeam: decidedByTeam(ctx),
        details: { reason },
      });
      if (!removal) return null;
      const told = await notifyModeration(tx, {
        userId: post.userId,
        moderatorId: userId,
        communityId,
        postId,
        reason,
        removed: "post",
        byTeam: decidedByTeam(ctx),
      });
      return { ...removal, told };
    });
    if (!done) return fail("CONFLICT", "Post has already been removed.");
    await signalUnread(done.told);
    requestMediaRelocation(done.hiddenMedia);
    await settleAlerts(communityId);
    return ok(removedMessage("Post", done.closedReports.length), { communityName: ctx.communityName });
  });
}

export async function removeComment(
  userId: string,
  commentId: string,
  communityId: string,
  rawReason?: string
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canManagePosts");
  if (isFail(ctx)) return ctx;

  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { isDeleted: true, userId: true, post: { select: { communityId: true } } },
  });
  if (!comment || comment.isDeleted) return commentGone();
  if (comment.post.communityId !== communityId) {
    return fail("INVALID", "Comment does not belong to this community.");
  }
  const checked = parseReason(rawReason);
  if (isFail(checked)) return checked;
  const { reason } = checked;

  return guard("removeComment", "Something went wrong.", async () => {
    const done = await prisma.$transaction(async (tx) => {
      // Checked again in the write: two moderators at once log and send one removal (#537).
      const removal = await hideContent(tx, {
        target: { commentId },
        actorId: userId,
        communityId,
        isGlobalModerator: ctx.isGlobalModerator,
        byTeam: decidedByTeam(ctx),
        details: { reason },
      });
      if (!removal) return null;
      const told = await notifyModeration(tx, {
        userId: comment.userId,
        moderatorId: userId,
        communityId,
        commentId,
        reason,
        removed: "comment",
        byTeam: decidedByTeam(ctx),
      });
      return { ...removal, told };
    });
    if (!done) return commentGone();
    await signalUnread(done.told);
    requestMediaRelocation(done.hiddenMedia);
    await settleAlerts(communityId);
    return ok(removedMessage("Comment", done.closedReports.length), { communityName: ctx.communityName });
  });
}

export async function setPostPinned(
  userId: string,
  postId: string,
  communityId: string,
  rawPin: unknown
): Promise<ServiceResult<InCommunity>> {
  const parsed = PinBodySchema.safeParse({ pinned: rawPin });
  if (!parsed.success) return invalid(parsed.error, "Something went wrong.");
  const pin = parsed.data.pinned;

  const ctx = await requirePermission(userId, communityId, "canManagePosts");
  if (isFail(ctx)) return ctx;

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { isDeleted: true, communityId: true },
  });
  if (!post || post.isDeleted) return postGone();
  if (post.communityId !== communityId) return fail("INVALID", "Post does not belong to this community.");
  // Up to MAX_PINNED_POSTS at a time (#202), so pins can't fill the first page.
  if (pin) {
    const pinned = await prisma.post.count({
      where: { communityId, id: { not: postId }, ...visiblePostWhere, ...activePinWhere() },
    });
    if (pinned >= MAX_PINNED_POSTS) {
      return fail("CONFLICT", `A community can pin up to ${MAX_PINNED_POSTS} posts. Unpin one first.`);
    }
  }

  return guard("setPostPinned", "Something went wrong.", async () => {
    await prisma.$transaction(async (tx) => {
      await tx.post.update({ where: { id: postId }, data: { isPinned: pin } });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: pin ? ModActionType.PIN_POST : ModActionType.UNPIN_POST,
        targetPostId: postId,
      });
    });
    return ok(pin ? "Post pinned." : "Post unpinned.", { communityName: ctx.communityName });
  });
}

// ─── Link previews (#104) ────────────────────────────────────────────────────

/**
 * Hides or shows one post's link preview. Only this post changes: other
 * posts with the same link keep theirs. While hidden by a moderator the
 * author can't turn it back on; showing it again requests the preview.
 */
export async function setPostLinkPreviewHidden(
  userId: string,
  postId: string,
  communityId: string,
  rawHidden: unknown
): Promise<ServiceResult<InCommunity>> {
  const parsed = LinkPreviewHiddenBodySchema.safeParse({ hidden: rawHidden });
  if (!parsed.success) return invalid(parsed.error, "Something went wrong.");
  const { hidden } = parsed.data;

  const ctx = await requirePermission(userId, communityId, "canManagePosts");
  if (isFail(ctx)) return ctx;

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { isDeleted: true, communityId: true, linkUrl: true, linkPreviewHiddenByMod: true },
  });
  if (!post || post.isDeleted) return postGone();
  if (post.communityId !== communityId) return fail("INVALID", "Post does not belong to this community.");
  if (!post.linkUrl) return fail("INVALID", "This post has no link.");
  if (post.linkPreviewHiddenByMod === hidden) {
    return fail("CONFLICT", hidden ? "The preview is already hidden." : "The preview isn't hidden.");
  }

  return guard("setPostLinkPreviewHidden", "Something went wrong.", async () => {
    const linkUrl = post.linkUrl!;
    const previewId = hidden ? null : await ensureLinkPreview(linkUrl).then((row) => row.id, () => null);
    await prisma.$transaction(async (tx) => {
      await tx.post.update({ where: { id: postId }, data: { linkPreviewHiddenByMod: hidden, linkPreviewId: previewId } });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: hidden ? ModActionType.HIDE_LINK_PREVIEW : ModActionType.SHOW_LINK_PREVIEW,
        targetPostId: postId,
        details: { url: linkUrl },
      });
    });
    return ok(hidden ? "Link preview hidden." : "Link preview shown.", { communityName: ctx.communityName });
  });
}

/**
 * Global moderators only: removes a link preview's image from every post
 * with that link, in every community. The title and site stay. The image
 * is kept as evidence (moved into the vault by the worker), and later
 * refreshes of the preview never fetch an image again.
 */
export async function removeLinkPreviewImage(userId: string, postId: string): Promise<ServiceResult<InCommunity>> {
  if (!(await isGlobalModerator(userId))) return fail("FORBIDDEN", "Only global moderators can remove a preview image.");

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      isDeleted: true,
      userId: true,
      createdAt: true,
      community: { select: { name: true } },
      linkPreview: { select: { id: true, url: true, imageVariants: true, imageRemovedAt: true, fetchedAt: true, createdAt: true } },
    },
  });
  if (!post || post.isDeleted) return postGone();
  const preview = post.linkPreview;
  if (!preview) return fail("INVALID", "This post has no link preview.");
  if (preview.imageRemovedAt || !preview.imageVariants) return fail("CONFLICT", "This preview has no image.");

  return guard("removeLinkPreviewImage", "Something went wrong.", async () => {
    const removed = await prisma.$transaction(async (tx) => {
      // Only the holder of the image read above wins; a refresh meanwhile replaced it.
      const { count } = await tx.linkPreview.updateMany({
        where: { id: preview.id, imageRemovedAt: null, imageVariants: { equals: preview.imageVariants! } },
        data: { imageVariants: Prisma.DbNull, imageRemovedAt: new Date(), imageRemovedById: userId },
      });
      if (!count) return false;
      await tx.mediaEvidence.create({
        data: {
          id: randomUUID(),
          userId: post.userId,
          postId,
          purpose: MediaPurpose.LINK_PREVIEW,
          access: MediaAccess.ADMINS,
          location: MediaBucket.MEDIA,
          variants: preview.imageVariants!,
          caption: preview.url,
          uploadedAt: preview.fetchedAt ?? preview.createdAt,
          attachedAt: post.createdAt,
        },
      });
      await tx.modLog.create({
        data: {
          communityId: null,
          moderatorId: userId,
          action: ModActionType.REMOVE_LINK_PREVIEW_IMAGE,
          targetPostId: postId,
          details: { url: preview.url } as Prisma.InputJsonValue,
        },
      });
      return true;
    });
    if (!removed) return fail("CONFLICT", "The preview changed meanwhile. Reload and try again.");
    return ok("Preview image removed from every post with this link.", { communityName: post.community.name });
  });
}

// ─── User restrictions ───────────────────────────────────────────────────────

/** Mutes (for `days`, or until lifted) or permanently bans a user by username, and tells them (#537). A ban needs a reason. */
export async function restrictUser(
  userId: string,
  input: {
    targetUsername: unknown;
    communityId: string;
    type: unknown;
    reason?: unknown;
    /** Mutes only. */
    days?: unknown;
  }
): Promise<ServiceResult<InCommunity>> {
  const { communityId } = input;
  const parsed = RestrictionBodySchema.safeParse({ ...input, username: input.targetUsername });
  if (!parsed.success) return invalid(parsed.error, "Something went wrong.");
  const { username, days } = parsed.data;
  const isBan = parsed.data.type === "BAN";
  const type = isBan ? RestrictionType.BAN : RestrictionType.MUTE;

  const ctx = await requirePermission(
    userId,
    communityId,
    "canRestrictUsers",
    isBan ? "Unauthorized." : "Unauthorized: user restriction permission required."
  );
  if (isFail(ctx)) return ctx;

  const target = await findUserByUsername(username);
  if (!target) return fail("NOT_FOUND", "User not found.");
  if (target.id === userId) return fail("INVALID", "You cannot restrict yourself.");
  if (await hasActiveRestriction(communityId, target.id, type)) {
    return alreadyRestricted(isBan);
  }
  const checked = parseReason(parsed.data.reason, isBan);
  if (isFail(checked)) return checked;
  const { reason } = checked;
  const expiresAt = !isBan && days ? new Date(Date.now() + days * DAY_MS) : null;

  return guard(isBan ? "banUser" : "muteUser", "Something went wrong.", async () => {
    let told: string[] = [];
    const refused = await prisma.$transaction(async (tx) => {
      await lockMembership(tx, target.id, communityId);
      const problem = isBan ? await banTargetProblem(tx, target.id, communityId, ctx) : null;
      if (problem) return problem;
      // Again inside the lock: two moderators at once restrict, and tell, once.
      if (await hasActiveRestriction(communityId, target.id, type, tx)) return alreadyRestricted(isBan);
      const restriction = await tx.communityRestriction.create({
        data: {
          communityId,
          userId: target.id,
          moderatorId: userId,
          type,
          reason,
          expiresAt,
        },
        select: { id: true },
      });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: isBan ? ModActionType.BAN_USER : ModActionType.MUTE_USER,
        targetUserId: target.id,
        details: isBan
          ? { reason, restrictionId: restriction.id, ...(await endMembership(tx, target.id, communityId)) }
          : { reason, restrictionId: restriction.id, expiresAt: expiresAt?.toISOString() ?? null },
      });
      told = await notifyModeration(tx, {
        userId: target.id,
        moderatorId: userId,
        communityId,
        reason,
        restriction: { type, until: expiresAt?.toISOString() ?? null },
        byTeam: decidedByTeam(ctx),
      });
      return null;
    });
    if (refused) return refused;
    await signalUnread(told);
    return ok(isBan ? "User banned." : "User muted.", { communityName: ctx.communityName });
  });
}

/** Lifts a mute or ban, and tells the person if it was still in force (#537). */
export async function revokeRestriction(
  userId: string,
  restrictionId: string,
  communityId: string
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canRestrictUsers");
  if (isFail(ctx)) return ctx;

  const restriction = await prisma.communityRestriction.findUnique({
    where: { id: restrictionId },
    select: { communityId: true, userId: true, type: true, expiresAt: true },
  });
  if (!restriction) return restrictionGone();
  if (restriction.communityId !== communityId) {
    return fail("INVALID", "Restriction does not belong to this community.");
  }

  return guard("revokeRestriction", "Something went wrong.", async () => {
    const told = await prisma.$transaction(async (tx) => {
      const { count } = await tx.communityRestriction.deleteMany({ where: { id: restrictionId } });
      if (count === 0) return null;
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: restriction.type === RestrictionType.BAN ? ModActionType.UNBAN_USER : ModActionType.UNMUTE_USER,
        targetUserId: restriction.userId,
        details: { restrictionId },
      });
      // One that had already ended by itself: nothing changes for them.
      if (restriction.expiresAt && restriction.expiresAt <= new Date()) return [];
      return notifyModeration(tx, {
        userId: restriction.userId,
        moderatorId: userId,
        communityId,
        reason: null,
        lifted: restriction.type,
        byTeam: decidedByTeam(ctx),
      });
    });
    if (!told) return restrictionGone();
    await signalUnread(told);
    return ok("Restriction revoked.", { communityName: ctx.communityName });
  });
}

// ─── Community settings ──────────────────────────────────────────────────────

export async function deleteRule(
  userId: string,
  ruleId: string,
  communityId: string
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canManageSettings");
  if (isFail(ctx)) return ctx;

  const rule = await prisma.communityRule.findUnique({ where: { id: ruleId }, select: { communityId: true } });
  if (!rule) return fail("NOT_FOUND", "Rule not found.");
  if (rule.communityId !== communityId) return fail("INVALID", "Rule does not belong to this community.");

  return guard("deleteRule", "Something went wrong.", async () => {
    await prisma.$transaction(async (tx) => {
      await tx.communityRule.delete({ where: { id: ruleId } });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.UPDATE_SETTINGS,
        details: { ruleDeleted: ruleId },
      });
    });
    return ok("Rule deleted.", { communityName: ctx.communityName });
  });
}

/**
 * Changes a rule's title and description (#271). Same permission as adding
 * and deleting rules; the change is logged like other settings changes.
 */
export async function updateRule(
  userId: string,
  ruleId: string,
  communityId: string,
  input: unknown
): Promise<ServiceResult<InCommunity>> {
  const parsed = RuleBodySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Rule could not be saved.");
  const { title } = parsed.data;
  const description = parsed.data.description || null;

  const ctx = await requirePermission(userId, communityId, "canManageSettings");
  if (isFail(ctx)) return ctx;

  const rule = await prisma.communityRule.findUnique({ where: { id: ruleId }, select: { communityId: true } });
  if (!rule) return fail("NOT_FOUND", "Rule not found.");
  if (rule.communityId !== communityId) return fail("INVALID", "Rule does not belong to this community.");

  return guard("updateRule", "Something went wrong.", async () => {
    await prisma.$transaction(async (tx) => {
      await tx.communityRule.update({ where: { id: ruleId }, data: { title, description } });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.UPDATE_SETTINGS,
        details: { ruleUpdated: ruleId },
      });
    });
    return ok("Rule updated.", { communityName: ctx.communityName });
  });
}

// ─── Governance: moderator roster ────────────────────────────────────────────

export type ModeratorPermissions = {
  canManageSettings: boolean;
  canManagePosts: boolean;
  canRestrictUsers: boolean;
};

export type AssignedModerator = ModeratorPermissions & {
  userId: string;
  user: { id: string; username: string | null };
};

/** Checks what the caller sent and keeps only the three permissions. */
function parsePermissions(input: unknown): ModeratorPermissions | ServiceFail {
  const validated = ModeratorPermissionsSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Send the moderator's permissions.");
  const { canManagePosts, canRestrictUsers, canManageSettings } = validated.data;
  return { canManagePosts, canRestrictUsers, canManageSettings };
}

export async function assignModerator(
  userId: string,
  targetUsername: string,
  communityId: string,
  input: unknown
): Promise<ServiceResult<InCommunity & { moderator: AssignedModerator }>> {
  const ctx = await requirePermission(
    userId,
    communityId,
    "canGovernCommunity",
    "Unauthorized: only owners and global moderators can manage the moderator roster."
  );
  if (isFail(ctx)) return ctx;
  const permissions = parsePermissions(input);
  if (isFail(permissions)) return permissions;

  const target = await findUserByUsername(targetUsername);
  if (!target) return fail("NOT_FOUND", `No user called u/${normalizeUsername(targetUsername)}.`);
  if (target.id === userId) return fail("INVALID", "You cannot reassign your own moderator record this way.");

  return guard("assignModerator", "Something went wrong.", async () => {
    let told: string[] = [];
    const refused = await prisma.$transaction(async (tx) => {
      await lockMembership(tx, target.id, communityId);
      if (await isBannedFrom(target.id, communityId, tx)) return bannedTarget(target.username);
      const member = await tx.communityMember.findUnique({
        where: { userId_communityId: { userId: target.id, communityId } },
        select: { userId: true },
      });
      if (!member) {
        return fail("CONFLICT", `u/${target.username} needs to join the community before they can moderate it.`);
      }
      if (await isLeaving(target.id, tx)) return leavingTarget(target.username);
      const key = { userId_communityId: { userId: target.id, communityId } };
      const already = await tx.communityModerator.findUnique({ where: key, select: { userId: true } });
      await tx.communityModerator.upsert({
        where: key,
        update: permissions,
        create: { userId: target.id, communityId, ...permissions },
      });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.ASSIGN_MODERATOR,
        targetUserId: target.id,
        details: { permissions },
      });
      // Changed permissions alone aren't news (#537).
      if (!already) told = await notifyRole(tx, { userId: target.id, communityId, change: "MODERATOR_ADDED" });
      return null;
    });
    if (refused) return refused;
    await signalUnread(told);
    return ok(`u/${target.username} is now a moderator.`, {
      communityName: ctx.communityName,
      moderator: {
        userId: target.id,
        user: { id: target.id, username: target.username },
        ...permissions,
      },
    });
  });
}

export async function removeModerator(
  userId: string,
  targetUserId: string,
  communityId: string
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canGovernCommunity");
  if (isFail(ctx)) return ctx;

  const [community, modRecord] = await Promise.all([
    prisma.community.findUnique({ where: { id: communityId }, select: { ownerId: true } }),
    prisma.communityModerator.findUnique({
      where: { userId_communityId: { userId: targetUserId, communityId } },
      select: { userId: true },
    }),
  ]);
  if (community?.ownerId === targetUserId) {
    return fail("CONFLICT", "You cannot remove the community owner from the moderator roster.");
  }
  if (!modRecord) return fail("NOT_FOUND", "User is not a moderator of this community.");

  return guard("removeModerator", "Something went wrong.", async () => {
    const told = await prisma.$transaction(async (tx) => {
      const { count } = await tx.communityModerator.deleteMany({ where: { userId: targetUserId, communityId } });
      if (count === 0) return null;
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.REMOVE_MODERATOR,
        targetUserId,
      });
      return targetUserId === userId ? [] : notifyRole(tx, { userId: targetUserId, communityId, change: "MODERATOR_REMOVED" });
    });
    if (!told) return fail("NOT_FOUND", "User is not a moderator of this community.");
    await signalUnread(told);
    return ok("Moderator removed.", { communityName: ctx.communityName });
  });
}

/** Changes the permissions it is given and leaves the others as they are (#367). */
export async function updateModeratorPermissions(
  userId: string,
  targetUserId: string,
  communityId: string,
  input: unknown
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canGovernCommunity");
  if (isFail(ctx)) return ctx;
  const parsed = ModeratorPermissionsPatchSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Send the moderator's permissions.");
  const permissions = parsed.data;

  const key = { userId_communityId: { userId: targetUserId, communityId } };
  const modRecord = await prisma.communityModerator.findUnique({ where: key, select: { userId: true } });
  if (!modRecord) return fail("NOT_FOUND", "User is not a moderator of this community.");

  return guard("updateModeratorPermissions", "Something went wrong.", async () => {
    await prisma.$transaction(async (tx) => {
      await tx.communityModerator.update({ where: key, data: permissions });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.UPDATE_MODERATOR_PERMISSIONS,
        targetUserId,
        details: { permissions },
      });
    });
    return ok("Moderator permissions updated.", { communityName: ctx.communityName });
  });
}

// ─── Governance: community lifecycle ─────────────────────────────────────────

/**
 * Closes (`open = false`) or reopens a community. Owners and global mods only.
 * A global moderator who isn't the owner acts for AreSocial (#408): closing
 * needs a reason, also works on a community that is already closed, and only
 * global moderators other than the owner can undo it. The owner is told.
 * When its owner's account is gone or being deleted, reopening gives it to a
 * moderator or member, as restoring does; with nobody left it stays closed (#409).
 */
export async function setCommunityOpen(
  userId: string,
  communityId: string,
  open: boolean,
  reason?: unknown
): Promise<ServiceResult<InCommunity>> {
  const denied = open ? "Unauthorized." : "Unauthorized: only owners and global moderators can close communities.";
  const ctx = await requirePermission(userId, communityId, "canGovernCommunity", denied);
  if (isFail(ctx)) return ctx;

  return guard(open ? "reopenCommunity" : "closeCommunity", "Something went wrong.", async () => {
    let told: string[] = [];
    let takenOver = "";
    const refused = await prisma.$transaction(async (tx) => {
      // Two requests at once, or a transfer: the second waits here, then decides on what the first left (#408).
      await lockOwnership(tx);
      const { ownerId, status, closedByPlatform } = await tx.community.findUniqueOrThrow({
        where: { id: communityId },
        select: { ownerId: true, status: true, closedByPlatform: true },
      });
      const viewer = { isGlobalModerator: ctx.isGlobalModerator, isCommunityOwner: ownerId === userId };
      if (!viewer.isGlobalModerator && !viewer.isCommunityOwner) return fail("FORBIDDEN", denied);
      const byPlatform = governsForPlatform(viewer);

      if (!open) {
        if (status === CommunityStatus.CLOSED && (closedByPlatform || !byPlatform)) {
          return fail("CONFLICT", "Community is already closed.");
        }
        const parsed = parseReason(reason, byPlatform, COMMUNITY_CLOSURE.reasonRequired);
        if (isFail(parsed)) return parsed;
        await tx.community.update({
          where: { id: communityId },
          data: { status: CommunityStatus.CLOSED, closedByPlatform: byPlatform, platformCloseReason: byPlatform ? parsed.reason : null },
        });
        await writeModLog(tx, {
          communityId,
          moderatorId: userId,
          action: ModActionType.CLOSE_COMMUNITY,
          details: { reason: parsed.reason, ...(byPlatform && { byPlatform }) },
        });
        if (byPlatform) {
          told = await notifyModeration(tx, { userId: ownerId, moderatorId: userId, communityId, reason: parsed.reason, byTeam: true, community: "CLOSED" });
        }
        return null;
      }

      if (status === CommunityStatus.ACTIVE) return fail("CONFLICT", "Community is already active.");
      if (!canReopenCommunity({ closedByPlatform }, viewer)) return fail("FORBIDDEN", COMMUNITY_CLOSURE.byPlatform);
      const newOwner = await findReplacement(tx, communityId);
      if (newOwner === "nobody") {
        return fail("CONFLICT", "This community can't be reopened: its owner's account is gone and nobody else can take over.");
      }
      await tx.community.update({
        where: { id: communityId },
        data: { status: CommunityStatus.ACTIVE, closedByPlatform: false, platformCloseReason: null },
      });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.REOPEN_COMMUNITY,
        ...(byPlatform && { details: { byPlatform } }),
      });
      if (newOwner) {
        const { id: newOwnerId, username } = newOwner.user;
        told = await handOverCommunity(tx, { communityId, newOwnerId, moderatorId: userId, details: { reopened: true } });
        if (username) takenOver = ` u/${username} is its new owner.`;
      } else if (byPlatform) {
        told = await notifyModeration(tx, { userId: ownerId, moderatorId: userId, communityId, reason: null, byTeam: true, community: "REOPENED" });
      }
      return null;
    });
    if (refused) return refused;
    await signalUnread(told);
    return ok(open ? `Community reopened.${takenOver}` : "Community closed.", { communityName: ctx.communityName });
  });
}

/** Hands the community to another member. Only the current owner — global mods can't. */
export async function transferOwnership(
  userId: string,
  communityId: string,
  newOwnerUsername: string
): Promise<ServiceResult<InCommunity>> {
  const community = await prisma.community.findUnique({
    where: { id: communityId, ...liveCommunityWhere },
    select: { ownerId: true, name: true },
  });
  if (!community) return fail("NOT_FOUND", "Community not found.");
  if (community.ownerId !== userId) return fail("FORBIDDEN", "Only the current owner can transfer ownership.");

  const newOwner = await findUserByUsername(newOwnerUsername);
  if (!newOwner) return fail("NOT_FOUND", `No user called u/${normalizeUsername(newOwnerUsername)}.`);
  if (newOwner.id === userId) return fail("INVALID", "You are already the owner.");

  const fullPermissions = { canManageSettings: true, canManagePosts: true, canRestrictUsers: true };
  return guard("transferOwnership", "Something went wrong.", async () => {
    let told: string[] = [];
    const refused = await prisma.$transaction(async (tx) => {
      await lockOwnership(tx);
      await lockMembership(tx, newOwner.id, communityId);
      if (await isBannedFrom(newOwner.id, communityId, tx)) return bannedTarget(newOwner.username);
      const isMember = await tx.communityMember.findUnique({
        where: { userId_communityId: { userId: newOwner.id, communityId } },
        select: { userId: true },
      });
      if (!isMember) {
        return fail("CONFLICT", `u/${newOwner.username} needs to be a member of c/${community.name} first.`);
      }
      if (await isLeaving(newOwner.id, tx)) return leavingTarget(newOwner.username);
      // Checked again in the write: of two transfers at once, only one makes, and tells, a new owner (#537).
      const { count } = await tx.community.updateMany({
        where: { id: communityId, ownerId: userId, ...liveCommunityWhere },
        data: { ownerId: newOwner.id },
      });
      if (count === 0) return fail("CONFLICT", "The community changed meanwhile. Reload and try again.");
      await tx.communityModerator.upsert({
        where: { userId_communityId: { userId: newOwner.id, communityId } },
        update: fullPermissions,
        create: { userId: newOwner.id, communityId, ...fullPermissions },
      });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.TRANSFER_COMMUNITY_OWNERSHIP,
        targetUserId: newOwner.id,
      });
      told = await notifyRole(tx, { userId: newOwner.id, communityId, change: "OWNER" });
      return null;
    });
    if (refused) return refused;
    await signalUnread(told);
    return ok(`c/${community.name} now belongs to u/${newOwner.username}.`, { communityName: community.name });
  });
}

/**
 * Deletes the community. Owner only. It's hidden, not erased (#399): its
 * posts, reports and mod log stay for the global moderators, and it keeps
 * its name. Its other moderators are told, with a push; members aren't. See lib/queries/community-visibility.ts.
 */
export async function deleteCommunity(userId: string, communityId: string): Promise<ServiceResult> {
  const community = await prisma.community.findUnique({
    where: { id: communityId, ...realCommunity },
    select: { ownerId: true },
  });
  if (!community) return fail("NOT_FOUND", "Community not found.");
  if (community.ownerId !== userId) return fail("FORBIDDEN", "Only the owner can delete this community.");

  return guard("deleteCommunity", "Something went wrong.", async () => {
    const told = await prisma.$transaction(async (tx) => {
      // Checked again in the write: two deletes at once log one entry, and a new owner's community stays.
      const { count } = await tx.community.updateMany({
        where: { id: communityId, ownerId: userId, ...liveCommunityWhere },
        data: { deletedAt: new Date(), deletedById: userId },
      });
      if (count === 0) return null;
      await writeModLog(tx, { communityId, moderatorId: userId, action: ModActionType.DELETE_COMMUNITY });
      const moderators = await tx.communityModerator.findMany({
        where: { communityId, userId: { not: userId } },
        select: { userId: true },
      });
      const ids = moderators.map((m) => m.userId);
      await tx.notification.createMany({
        data: ids.map((id) => ({ userId: id, type: NotificationType.COMMUNITY_DELETED, communityId })),
      });
      return ids;
    });
    if (!told) return fail("NOT_FOUND", "Community not found.");
    await signalUnread(told);
    return ok("Community deleted.");
  });
}
