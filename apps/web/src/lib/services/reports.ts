import { canUseGlobalModeratorTools } from "@/lib/moderation/global-moderator";
import { recordOrigin } from "@/lib/services/content-origin";
import { ModActionType, ReportStatus, type Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { alertModerators, settleAlerts } from "@/lib/services/report-alerts";
import { requestMediaRelocation } from "@/lib/media/access";
import { closeReports, hideContent, lockContent, type ContentTarget } from "@/lib/moderation/hide-content";
import { countReportQueue, INVALID_REPORT_CURSOR, listReportPage } from "@/lib/moderation/report-queue";
import type { ModerationReportStatus } from "@aresocial/shared/api";
import { checkRateLimit, reportRateLimit } from "@/lib/rate-limit";
import { COMMUNITY_RULE } from "@aresocial/shared/reports/categories";
import { displayOrder } from "@/lib/services/community-lists";
import { reportError } from "@/lib/report-error";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { notifyModeration, parseReason } from "@/lib/services/moderation-notices";
import { signalUnread } from "@/lib/realtime/bus";
import { announceRemoval, removeMessage } from "@/lib/services/messages";
import { ReportInputSchema, type ReportInput } from "@aresocial/shared/validations/report";
import { liveCommunityWhere } from "@/lib/queries/community-visibility";

/**
 * Reports (#113): posts, comments, users and direct messages (#59).
 *
 * A report gives a reason: one of the community's own rules, or a site-wide
 * category (harassment, hate, personal information…). Who reviews it:
 *
 * - community rule: that community's moderators only;
 * - site-wide category on a post or comment: the community's moderators and
 *   the global moderators, each with their own status, so a community
 *   moderator can't close a report the global moderators still need to see;
 * - site-wide category with no community (a profile, or a post on someone's
 *   own profile): the global moderators only;
 * - a direct message: the global moderators only, and only the person in the
 *   conversation who received it can report it, for as long as its text is
 *   kept (#461).
 *
 * Reports about the community's own owner or moderators (#142) also go to
 * the global moderators, whatever the reason, so someone independent always
 * sees them. The reported moderator can't resolve, dismiss or act on them.
 *
 * The reporter is shown to whoever reviews the report, never to the
 * reported user, even when that user is a moderator who can see the report.
 */

export type ReportTarget =
  | { kind: "post"; postId: string }
  | { kind: "comment"; commentId: string }
  | { kind: "user"; userId: string }
  | { kind: "message"; messageId: string };

type Resolved = {
  /** Null when no community's moderators should see it. */
  community: { id: string; name: string } | null;
  reportedUserId: string;
  postId: string | null;
  commentId: string | null;
  messageId: string | null;
};

const NOUN = { post: "post", comment: "comment", user: "user", message: "message" } as const;

/**
 * A profile's posts live in a community owned by that user. Its "moderator"
 * is the person being reported, so those reports go to global moderators only.
 */
const communitySelect = { id: true, name: true, isUserProfile: true } as const;
const moderatedCommunity = (c: { id: string; name: string; isUserProfile: boolean }) =>
  c.isUserProfile ? null : { id: c.id, name: c.name };

async function resolveTarget(target: ReportTarget, reporterId: string): Promise<ServiceResult<Resolved>> {
  switch (target.kind) {
    case "post": {
      const post = await prisma.post.findUnique({
        where: { id: target.postId, isDeleted: false, community: liveCommunityWhere },
        select: { userId: true, community: { select: communitySelect } },
      });
      if (!post) return fail("NOT_FOUND", "Post not found.");
      return ok("", {
        community: moderatedCommunity(post.community),
        reportedUserId: post.userId,
        postId: target.postId,
        commentId: null,
        messageId: null,
      });
    }
    case "comment": {
      const comment = await prisma.comment.findUnique({
        where: { id: target.commentId, isDeleted: false, post: { community: liveCommunityWhere } },
        select: { userId: true, post: { select: { community: { select: communitySelect } } } },
      });
      if (!comment) return fail("NOT_FOUND", "Comment not found.");
      return ok("", {
        community: moderatedCommunity(comment.post.community),
        reportedUserId: comment.userId,
        postId: null,
        commentId: target.commentId,
        messageId: null,
      });
    }
    case "user": {
      const user = await prisma.user.findUnique({ where: { id: target.userId }, select: { id: true } });
      if (!user) return fail("NOT_FOUND", "User not found.");
      return ok("", { community: null, reportedUserId: user.id, postId: null, commentId: null, messageId: null });
    }
    case "message": {
      // Only someone in the conversation can report a message, whether or not they can still read it (#461).
      const message = await prisma.message.findFirst({
        where: { id: target.messageId, conversation: { participants: { some: { userId: reporterId } } } },
        select: { senderId: true, body: true, removedAt: true },
      });
      if (!message) return fail("NOT_FOUND", "Message not found.");
      // Before the message's state, which would tell its sender about a moderator's decision.
      if (message.senderId === reporterId) return selfReportError(target);
      if (message.removedAt) return fail("CONFLICT", "A moderator already removed this message.");
      if (message.body === null) return fail("CONFLICT", "This message is no longer kept, so it can't be reported.");
      return ok("", {
        community: null,
        reportedUserId: message.senderId,
        postId: null,
        commentId: null,
        messageId: target.messageId,
      });
    }
  }
}

/** Owns or moderates the community, so can't review reports about themself neutrally. */
async function isCommunityStaff(communityId: string, userId: string) {
  const [owned, moderator] = await Promise.all([
    prisma.community.count({ where: { id: communityId, ownerId: userId } }),
    prisma.communityModerator.count({ where: { communityId, userId } }),
  ]);
  return owned + moderator > 0;
}

/** Refusal for reviewing a report about yourself (#142). */
export const ownReportError = () =>
  fail("FORBIDDEN", "This report is about you, so another moderator or the AreSocial team will handle it.");

const selfReportError = (target: ReportTarget) =>
  fail("INVALID", target.kind === "user" ? "You can't report yourself." : `You can't report your own ${NOUN[target.kind]}.`);

/** The item a report is about, for finding other reports about it. */
function itemWhere(r: {
  reportedUserId: string | null;
  postId: string | null;
  commentId: string | null;
  messageId: string | null;
}) {
  if (r.postId) return { postId: r.postId };
  if (r.commentId) return { commentId: r.commentId };
  if (r.messageId) return { messageId: r.messageId };
  return { reportedUserId: r.reportedUserId, postId: null, commentId: null, messageId: null };
}

/** Still waiting for someone: the community's moderators or the global ones. */
export const OPEN_REPORT: Prisma.ReportWhereInput = {
  OR: [{ communityId: { not: null }, status: ReportStatus.PENDING }, { platformStatus: ReportStatus.PENDING }],
};

/** Files a report. Repeating one that is still open changes nothing. */
export async function createReport(
  reporterId: string,
  target: ReportTarget,
  input: ReportInput
): Promise<ServiceResult<{ duplicate: boolean }>> {
  const parsed = ReportInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Pick what's wrong.");
  const { category, ruleId, detail, note } = parsed.data;

  const resolved = await resolveTarget(target, reporterId);
  if (!resolved.ok) return resolved;
  const { community, reportedUserId, postId, commentId, messageId } = resolved.data;
  if (reportedUserId === reporterId) return selfReportError(target);

  const isRule = category === COMMUNITY_RULE;
  if (isRule) {
    if (!community) return fail("INVALID", "There are no community rules to report this under.");
    const rule = await prisma.communityRule.findFirst({ where: { id: ruleId!, communityId: community.id }, select: { id: true } });
    if (!rule) return fail("INVALID", `That isn't one of c/${community.name}'s rules.`);
  }

  // Reports about a moderator also reach the global moderators (#142).
  const aboutModerator = community ? await isCommunityStaff(community.id, reportedUserId) : false;

  const open = await prisma.report.findFirst({
    where: { reporterId, ...itemWhere(resolved.data), ...OPEN_REPORT },
    select: { id: true },
  });
  if (open) return ok("You already reported this. It's being reviewed.", { duplicate: true });

  const { success: allowed } = await checkRateLimit(reportRateLimit, reporterId);
  if (!allowed) return fail("RATE_LIMITED", "You've sent a lot of reports. Please wait a few minutes and try again.");

  return guard("createReport", "Couldn't send the report. Please try again.", async () => {
    const report = await prisma.$transaction(async (tx) => {
      const created = await tx.report.create({
        select: { id: true, communityId: true, category: true, platformStatus: true, reporterId: true, reportedUserId: true },
        data: {
          reporterId,
          communityId: community?.id ?? null,
          reportedUserId,
          postId,
          commentId,
          messageId,
          ruleId: isRule ? ruleId : null,
          category: isRule ? null : category,
          categoryDetail: isRule ? null : (detail ?? null),
          customReason: note || null,
          platformStatus: isRule && !aboutModerator ? null : ReportStatus.PENDING,
          aboutModerator,
        },
      });
      await recordOrigin(tx, "REPORT_CREATE", created.id, reporterId);
      return created;
    });
    // The report is saved either way; a failed alert is only logged and reported.
    await alertModerators(report).catch((error) => reportError("Report alert", error));
    return ok(
      isRule && !aboutModerator ? "Report sent to the community's moderators." : "Report sent. Thanks for keeping AreSocial safe.",
      { duplicate: false }
    );
  });
}

export const reportPost = (reporterId: string, postId: string, input: ReportInput) =>
  createReport(reporterId, { kind: "post", postId }, input);

export const reportComment = (reporterId: string, commentId: string, input: ReportInput) =>
  createReport(reporterId, { kind: "comment", commentId }, input);

export const reportUser = (reporterId: string, userId: string, input: ReportInput) =>
  createReport(reporterId, { kind: "user", userId }, input);

export const reportMessage = (reporterId: string, messageId: string, input: ReportInput) =>
  createReport(reporterId, { kind: "message", messageId }, input);

// ─── What the report form offers ─────────────────────────────────────────────

export type ReportRule = { id: string; title: string; description: string | null };
export type ReportOptions = { community: { name: string; rules: ReportRule[] } | null };

/**
 * The community whose rules the form can offer, if any. Site-wide categories
 * are always offered; they come from `REPORT_CATEGORIES`.
 */
export async function getReportOptions(reporterId: string, target: ReportTarget): Promise<ServiceResult<ReportOptions>> {
  const resolved = await resolveTarget(target, reporterId);
  if (!resolved.ok) return resolved;
  if (resolved.data.reportedUserId === reporterId) return selfReportError(target);

  const { community } = resolved.data;
  if (!community) return ok("", { community: null });
  const rules = await prisma.communityRule.findMany({
    where: { communityId: community.id },
    orderBy: displayOrder,
    select: { id: true, title: true, description: true },
  });
  // Without rules there is nothing to pick under "breaks the community's rules".
  return ok("", { community: rules.length > 0 ? { name: community.name, rules } : null });
}

// ─── Global moderators' queue ────────────────────────────────────────────────

/** Global moderators with an authenticator app (#348). */
async function requireGlobalModerator(userId: string) {
  return canUseGlobalModeratorTools(userId);
}

export type PlatformStatusFilter = "PENDING" | "RESOLVED" | "DISMISSED";

/**
 * A page of the site-wide reports and reports about a community's moderators
 * with one status, in the queue's order (`listReportPage`), and the counts of
 * all. Global moderators only, checked on every page. A report about
 * the viewer comes without its reporter, and can't be acted on (#142).
 * Reports from a deleted community (#399) stay, with the post's text, since
 * its page is gone.
 */
export async function getPlatformReports(
  userId: string,
  query: { status: ModerationReportStatus; cursor?: string | null } = { status: "PENDING" }
) {
  if (!(await requireGlobalModerator(userId))) return fail("FORBIDDEN", "Only global moderators can see this.");

  const find = (args: Pick<Prisma.ReportFindManyArgs, "where" | "orderBy" | "take">) => prisma.report.findMany({
    ...args,
    select: {
      id: true,
      category: true,
      categoryDetail: true,
      customReason: true,
      status: true,
      platformStatus: true,
      aboutModerator: true,
      reportedUserId: true,
      createdAt: true,
      community: { select: { name: true, deletedAt: true } },
      rule: { select: { title: true } },
      reporter: { select: { id: true, username: true } },
      reportedUser: { select: { id: true, username: true } },
      post: { select: { id: true, title: true, body: true, linkUrl: true, isDeleted: true, removalLevel: true, event: { select: { id: true } }, community: { select: { name: true } }, _count: { select: { media: { where: { status: "READY" } } } } } },
      comment: {
        select: {
          id: true,
          body: true,
          isDeleted: true,
          removalLevel: true,
          post: { select: { id: true, title: true, community: { select: { name: true } } } },
        },
      },
      // Never the text: moderators open it with its context, and that view is logged (#59).
      message: { select: { id: true, createdAt: true, deletedAt: true, removedAt: true } },
    },
  });
  const [page, counts] = await Promise.all([listReportPage(null, userId, query, find), countReportQueue(null, userId)]);
  if (page === "invalid") return fail("INVALID", INVALID_REPORT_CURSOR);
  return ok("", {
    nextCursor: page.nextCursor,
    counts,
    items: page.items.map(({ reportedUserId, reporter, community, post, ...r }) => {
      const aboutYou = reportedUserId === userId;
      const communityDeleted = community?.deletedAt != null;
      return {
        ...r,
        community: community && { name: community.name },
        communityDeleted,
        post: post && {
          id: post.id,
          title: post.title,
          isDeleted: post.isDeleted,
          isEvent: post.event !== null,
          removalLevel: post.removalLevel,
          community: post.community,
          body: communityDeleted ? post.body : null,
          linkUrl: communityDeleted ? post.linkUrl : null,
          photoCount: communityDeleted ? post._count.media : 0,
        },
        platformStatus: r.platformStatus!,
        aboutYou,
        reporter: aboutYou ? null : reporter,
      };
    }),
  });
}

export type PlatformReport = Extract<Awaited<ReturnType<typeof getPlatformReports>>, { ok: true }>["data"]["items"][number];

export type PlatformDecision = "dismiss" | "resolve" | "remove";

/**
 * A global moderator's decision on a site-wide report: dismiss it, resolve
 * it, or resolve it and remove the post, comment or message, with a reason
 * its author is told (#537). Only the global status
 * changes, except for reports that belong to no community, whose community
 * status has no one else to set it.
 */
export async function reviewPlatformReport(
  userId: string,
  reportId: string,
  decision: PlatformDecision,
  rawReason?: string
): Promise<ServiceResult> {
  if (!(await requireGlobalModerator(userId))) return fail("FORBIDDEN", "Only global moderators can do this.");

  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: {
      platformStatus: true,
      communityId: true,
      reportedUserId: true,
      postId: true,
      commentId: true,
      messageId: true,
    },
  });
  if (!report || report.platformStatus === null) return fail("NOT_FOUND", "Report not found.");
  if (report.reportedUserId === userId) return ownReportError();
  if (report.platformStatus !== ReportStatus.PENDING) return fail("CONFLICT", "This report has already been reviewed.");
  if (decision === "remove" && !report.postId && !report.commentId && !report.messageId) {
    return fail("INVALID", "There's no post, comment or message to remove in this report.");
  }
  const checked = parseReason(rawReason, decision === "remove");
  if ("ok" in checked) return checked;
  const { reason } = checked;

  const outcome = decision === "dismiss" ? ReportStatus.DISMISSED : ReportStatus.RESOLVED;
  return guard("reviewPlatformReport", "Something went wrong.", async () => {
    let hidden = 0;
    let told: string[] = [];
    const target = contentTarget(report) ?? (report.messageId ? { messageId: report.messageId } : null);
    const decided = await prisma.$transaction(async (tx) => {
      // Every path locks the content before its reports, so two moderators can't block each other (#456).
      if (decision === "remove" && target) await lockContent(tx, target);
      const { count } = await tx.report.updateMany({
        where: { id: reportId, platformStatus: ReportStatus.PENDING },
        data: { platformStatus: outcome, ...(report.communityId === null && { status: outcome }) },
      });
      if (count === 0) return false;

      if (decision === "remove") {
        ({ hidden, told } = await removeReportedContent(tx, userId, report, reason));
        if (report.messageId) {
          // Messages keep their own path: every open report about it is settled, on both sides.
          await tx.report.updateMany({
            where: { messageId: report.messageId, platformStatus: ReportStatus.PENDING },
            data: { platformStatus: ReportStatus.RESOLVED },
          });
          await tx.report.updateMany({
            where: { messageId: report.messageId, status: ReportStatus.PENDING },
            data: { status: ReportStatus.RESOLVED },
          });
        }
      }

      await tx.modLog.create({
        data: {
          communityId: report.communityId,
          moderatorId: userId,
          action: decision === "dismiss" ? ModActionType.DISMISS_REPORT : ModActionType.RESOLVE_REPORT,
          targetUserId: report.reportedUserId,
          details: { reportId, scope: "platform", decision },
        },
      });
      return true;
    });
    if (!decided) return fail("CONFLICT", "This report has already been reviewed.");
    await signalUnread(told);
    requestMediaRelocation(hidden);
    if (decision === "remove" && report.messageId) await announceRemoval(report.messageId);
    await settleAlerts(report.communityId);
    return ok(
      decision === "remove" ? "Removed and resolved." : decision === "resolve" ? "Report resolved." : "Report dismissed."
    );
  });
}

type Removal = { hidden: number; told: string[] };

/** The post or comment a report is about, or null. */
const contentTarget = (r: { postId: string | null; commentId: string | null }): ContentTarget | null =>
  r.postId ? { postId: r.postId } : r.commentId ? { commentId: r.commentId } : null;

/**
 * Removes the reported content, or takes over the community's removal (#454), tells its author unless it is already gone,
 * and closes the open reports about a post or comment. Returns media hidden and who to signal.
 */
async function removeReportedContent(
  tx: Prisma.TransactionClient,
  moderatorId: string,
  report: {
    communityId: string | null;
    reportedUserId: string | null;
    postId: string | null;
    commentId: string | null;
    messageId: string | null;
  },
  reason: string | null
): Promise<Removal> {
  const { communityId, messageId } = report;
  const nothing: Removal = { hidden: 0, told: [] };
  const details = { reason, via: "platform_report" };
  const author = { userId: report.reportedUserId, moderatorId, communityId, reason, byTeam: true };

  if (messageId) {
    if (!(await removeMessage(tx, moderatorId, messageId))) return nothing;
    await tx.modLog.create({
      data: { communityId: null, moderatorId, action: ModActionType.REMOVE_MESSAGE, details: { ...details, messageId } },
    });
    // A message its sender had already deleted can still be removed; that changes nothing for them.
    const message = await tx.message.findUnique({ where: { id: messageId }, select: { deletedAt: true } });
    return message?.deletedAt ? nothing : { hidden: 0, told: await notifyModeration(tx, { ...author, removed: "message" }) };
  }
  const target = contentTarget(report);
  if (!target) return nothing;
  const decision = { target, actorId: moderatorId, communityId, isGlobalModerator: true };
  const removal = await hideContent(tx, { ...decision, details, byTeam: true, takeOver: true });
  if (!removal) {
    // Already gone: the other reports about it are answered all the same.
    await closeReports(tx, decision);
    return nothing;
  }
  const what = "postId" in target ? "post" : "comment";
  return { hidden: removal.hiddenMedia, told: await notifyModeration(tx, { ...author, ...target, removed: what }) };
}
