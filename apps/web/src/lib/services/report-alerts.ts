import { NotificationType, Prisma, ReportStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { signalUnread } from "@/lib/realtime/bus";
import { reportError } from "@/lib/report-error";
import { isUrgentReportCategory } from "@aresocial/shared/reports/categories";

/**
 * Telling moderators about new reports (#146).
 *
 * - Community moderators get one unread "N reports waiting in c/…" alert per
 *   community. A new report moves it back to the top while it's unread; the
 *   count is read live, so it never drifts.
 * - Global moderators get the same, site-wide, for reports they review
 *   (`platformStatus` pending). Those alerts have no community.
 * - Urgent categories (threats, self-harm, sexual content without consent)
 *   get an alert of their own, for each report, right away.
 * - Nobody hears about a report about themselves (#142) or one they filed,
 *   and alerts never say who reported.
 * - When reports are handled, by any moderator, the alerts that have nothing
 *   left to show are marked read (`settleReportAlerts`).
 *
 * Per-moderator choices (all, urgent only, daily summary) wait for the
 * notification settings in #62.
 */

export type NewReport = {
  id: string;
  communityId: string | null;
  category: string | null;
  platformStatus: ReportStatus | null;
  reporterId: string;
  reportedUserId: string | null;
};

/** Alerts the moderators who should know about a new report. Best effort. */
export async function alertModerators(report: NewReport): Promise<void> {
  const skip = [report.reporterId, ...(report.reportedUserId ? [report.reportedUserId] : [])];
  const [communityMods, globalMods] = await Promise.all([
    report.communityId
      ? prisma.communityModerator.findMany({
          where: { communityId: report.communityId, userId: { notIn: skip } },
          select: { userId: true },
        })
      : [],
    report.platformStatus === ReportStatus.PENDING
      ? prisma.globalModerator.findMany({ where: { userId: { notIn: skip } }, select: { userId: true } })
      : [],
  ]);
  const scopes = [
    { communityId: report.communityId, userIds: communityMods.map((m) => m.userId) },
    { communityId: null, userIds: globalMods.map((m) => m.userId) },
  ].filter((s) => s.userIds.length > 0);

  if (isUrgentReportCategory(report.category)) {
    await prisma.notification.createMany({
      data: scopes.flatMap((s) =>
        s.userIds.map((userId) => ({
          userId,
          type: NotificationType.URGENT_REPORT,
          communityId: s.communityId,
          reportId: report.id,
        }))
      ),
    });
    await signalUnread(scopes.flatMap((s) => s.userIds));
    return;
  }
  for (const s of scopes) await bumpWaitingAlert(s.userIds, s.communityId);
}

/** The unread "reports waiting" alert of each user moves to the top, or is created. */
async function bumpWaitingAlert(userIds: string[], communityId: string | null) {
  const where = { userId: { in: userIds }, type: NotificationType.REPORTS, communityId, isRead: false };
  const existing = await prisma.notification.findMany({ where, select: { userId: true } });
  if (existing.length) await prisma.notification.updateMany({ where, data: { createdAt: new Date() } });
  const have = new Set(existing.map((n) => n.userId));
  const missing = userIds.filter((id) => !have.has(id));
  if (missing.length) {
    await prisma.notification.createMany({
      data: missing.map((userId) => ({ userId, type: NotificationType.REPORTS, communityId })),
    });
  }
  await signalUnread(userIds);
}

/**
 * After reports were handled: marks read the alerts with nothing left. Pass
 * the reports' community (null when they had none); the site-wide alerts are
 * always checked, since a community decision can close site-wide reports too.
 * Everyone whose alert was marked read, or still waits with a new number, is
 * signalled, so open lists follow (#380).
 */
export async function settleReportAlerts(communityId: string | null): Promise<void> {
  const settled = await prisma.$transaction([
    ...(communityId
      ? [
          prisma.$queryRaw<{ userId: string }[]>`
            UPDATE "Notification" n SET "isRead" = true
            WHERE n.type = 'REPORTS' AND NOT n."isRead" AND n."communityId" = ${communityId}::uuid
              AND NOT EXISTS (
                SELECT 1 FROM "Report" r
                WHERE r."communityId" = n."communityId" AND r.status = 'PENDING'
                  AND r."reportedUserId" IS DISTINCT FROM n."userId"
              )
            RETURNING n."userId"`,
          prisma.$queryRaw<{ userId: string }[]>`
            UPDATE "Notification" n SET "isRead" = true
            FROM "Report" r
            WHERE n.type = 'URGENT_REPORT' AND NOT n."isRead" AND n."communityId" = ${communityId}::uuid
              AND r.id = n."reportId" AND r.status <> 'PENDING'
            RETURNING n."userId"`,
        ]
      : []),
    prisma.$queryRaw<{ userId: string }[]>`
      UPDATE "Notification" n SET "isRead" = true
      WHERE n.type = 'REPORTS' AND NOT n."isRead" AND n."communityId" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "Report" r
          WHERE r."platformStatus" = 'PENDING' AND r."reportedUserId" IS DISTINCT FROM n."userId"
        )
      RETURNING n."userId"`,
    // Without IS NOT NULL, Postgres may walk the whole reportId index, where
    // almost every notification has no report (#479).
    prisma.$queryRaw<{ userId: string }[]>`
      UPDATE "Notification" n SET "isRead" = true
      FROM "Report" r
      WHERE n.type = 'URGENT_REPORT' AND NOT n."isRead" AND n."communityId" IS NULL
        AND n."reportId" IS NOT NULL
        AND r.id = n."reportId" AND r."platformStatus" IS DISTINCT FROM 'PENDING'
      RETURNING n."userId"`,
  ]);
  // Raw, because Prisma sends the type as a parameter, and Postgres then can't
  // use the index on unread report alerts (#479).
  const waiting = await prisma.$queryRaw<{ userId: string }[]>`
    SELECT "userId" FROM "Notification"
    WHERE type = 'REPORTS' AND NOT "isRead"
      AND ("communityId" IS NULL OR "communityId" = ${communityId}::uuid)`;
  await signalUnread([...settled.flat(), ...waiting].map((n) => n.userId));
}

/** Reports about someone else, from the viewer's side. */
export const notAbout = (userId: string): Prisma.ReportWhereInput => ({
  OR: [{ reportedUserId: null }, { reportedUserId: { not: userId } }],
});

/**
 * How many reports wait for the viewer in each community, and site-wide
 * (`null` key), for the "N reports waiting" alerts they have.
 */
export async function waitingReportCounts(userId: string, communityIds: (string | null)[]): Promise<Map<string | null, number>> {
  const counts = new Map<string | null, number>();
  const ids = [...new Set(communityIds.filter((id): id is string => id !== null))];
  const [perCommunity, platform] = await Promise.all([
    ids.length
      ? prisma.report.groupBy({
          by: ["communityId"],
          where: { communityId: { in: ids }, status: ReportStatus.PENDING, ...notAbout(userId) },
          _count: { _all: true },
        })
      : [],
    communityIds.includes(null)
      ? prisma.report.count({ where: { platformStatus: ReportStatus.PENDING, ...notAbout(userId) } })
      : null,
  ]);
  for (const id of ids) counts.set(id, 0);
  for (const row of perCommunity) counts.set(row.communityId, row._count._all);
  if (platform !== null) counts.set(null, platform);
  return counts;
}

/** `settleReportAlerts` after a decision; a failure is only logged and reported, the decision stands. */
export async function settleAlerts(communityId: string | null): Promise<void> {
  await settleReportAlerts(communityId).catch((error) => reportError("Settling report alerts", error));
}
