import { ReportStatus, type Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { notAbout, waitingReportCounts } from "@/lib/services/report-alerts";
import { URGENT_REPORT_CATEGORIES } from "@aresocial/shared/reports/categories";
import { REPORT_LIMITS } from "@aresocial/shared/validations/report";

/**
 * What a moderation queue lists, and in which order (#410): a community's
 * (`communityId`, by `status`) or the global moderators' (`null`, by
 * `platformStatus`).
 */

const HANDLED = [ReportStatus.RESOLVED, ReportStatus.DISMISSED];

const inQueue = (communityId: string | null, status: Prisma.EnumReportStatusFilter | ReportStatus): Prisma.ReportWhereInput =>
  communityId === null ? { platformStatus: status } : { communityId, status };

type Find<T> = (args: Pick<Prisma.ReportFindManyArgs, "where" | "orderBy" | "take">) => Promise<T[]>;

/**
 * Pending reports first: urgent ones, then the others, then those about the
 * viewer, who can't act on them (#142); each oldest first, so nothing waits
 * for ever. The newest handled ones follow. `find` runs the caller's query.
 */
export async function listReportQueue<T extends { id: string }>(communityId: string | null, viewerId: string, find: Find<T>): Promise<T[]> {
  const urgent = [...URGENT_REPORT_CATEGORIES];
  const groups: Prisma.ReportWhereInput[] = [
    { AND: [notAbout(viewerId), { category: { in: urgent } }] },
    { AND: [notAbout(viewerId), { OR: [{ category: null }, { category: { notIn: urgent } }] }] },
    { reportedUserId: viewerId },
  ];
  const pending: T[] = [];
  for (const group of groups) {
    const take = REPORT_LIMITS.queuePendingMax - pending.length;
    if (take === 0) break;
    pending.push(
      ...(await find({
        where: { AND: [inQueue(communityId, ReportStatus.PENDING), group] },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take,
      }))
    );
  }
  const handled = await find({
    where: inQueue(communityId, { in: HANDLED }),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: REPORT_LIMITS.queueHandledMax,
  });
  // One that was decided between the two reads is in both.
  const seen = new Set(pending.map((r) => r.id));
  return [...pending, ...handled.filter((r) => !seen.has(r.id))];
}

export type ReportCounts = Record<ReportStatus, number>;

/** How many reports a queue holds. Pending ones leave out those about the viewer, like the "N reports waiting" alert. */
export async function countReportQueue(communityId: string | null, viewerId: string): Promise<ReportCounts> {
  const [waiting, resolved, dismissed] = await Promise.all([
    waitingReportCounts(viewerId, [communityId]),
    ...HANDLED.map((status) => prisma.report.count({ where: inQueue(communityId, status) })),
  ]);
  return { PENDING: waiting.get(communityId) ?? 0, RESOLVED: resolved, DISMISSED: dismissed };
}
