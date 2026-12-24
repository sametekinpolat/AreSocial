import { ReportStatus, type Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { decodeCursor, encodeCursor } from "@/lib/pagination";
import { notAbout, waitingReportCounts } from "@/lib/services/report-alerts";
import type { ModerationReportCounts, ModerationReportStatus, Page } from "@aresocial/shared/api";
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

export const INVALID_REPORT_CURSOR = "That page link is not valid. Reload the page and try again.";

type Find<T> = (args: Pick<Prisma.ReportFindManyArgs, "where" | "orderBy" | "take">) => Promise<T[]>;

const urgent = [...URGENT_REPORT_CATEGORIES];

/**
 * Pending reports, in order: urgent ones, then the others, then those about
 * the viewer, who can't act on them (#142). Each group is oldest first, so
 * nothing waits for ever.
 */
const pendingGroups = (viewerId: string): { key: string; where: Prisma.ReportWhereInput }[] => [
  { key: "urgent", where: { AND: [notAbout(viewerId), { category: { in: urgent } }] } },
  { key: "others", where: { AND: [notAbout(viewerId), { OR: [{ category: null }, { category: { notIn: urgent } }] }] } },
  { key: "about-you", where: { reportedUserId: viewerId } },
];

const oldestFirst: Prisma.ReportOrderByWithRelationInput[] = [{ createdAt: "asc" }, { id: "asc" }];
const newestFirst: Prisma.ReportOrderByWithRelationInput[] = [{ createdAt: "desc" }, { id: "desc" }];

/**
 * One page of a queue's reports with `status`: pending ones as above, handled
 * ones newest first. `find` runs the caller's query. The cursor's scope names
 * the queue, the status and the pending group its report is in, so it is
 * `"invalid"` anywhere else.
 */
export async function listReportPage<T extends { id: string; createdAt: Date }>(
  communityId: string | null,
  viewerId: string,
  { status, cursor: raw }: { status: ModerationReportStatus; cursor?: string | null },
  find: Find<T>
): Promise<Page<T> | "invalid"> {
  const isPending = status === ReportStatus.PENDING;
  const groups = isPending ? pendingGroups(viewerId) : [{ key: "all", where: {} }];
  const scopeOf = (key: string) => `reports:${communityId ?? "site-wide"}:${status}:${key}`;

  const cursors = groups.map((g) => decodeCursor(raw, scopeOf(g.key), "date"));
  const start = raw ? cursors.findIndex((c) => c !== "invalid") : 0;
  if (start === -1) return "invalid";

  const size = REPORT_LIMITS.queuePageSize;
  const rows: { report: T; key: string }[] = [];
  for (const [i, { key, where }] of groups.entries()) {
    // One more than the page, to know whether another follows.
    const take = size + 1 - rows.length;
    if (i < start || take === 0) continue;
    const after = i === start ? cursors[i] : null;
    const beyond = (v: Date | string) => (isPending ? { gt: v } : { lt: v });
    const found = await find({
      where: {
        AND: [
          inQueue(communityId, status),
          where,
          after && after !== "invalid"
            ? { OR: [{ createdAt: beyond(after.value) as Prisma.DateTimeFilter }, { createdAt: after.value, id: beyond(after.id) as Prisma.UuidFilter }] }
            : {},
        ],
      },
      orderBy: isPending ? oldestFirst : newestFirst,
      take,
    });
    rows.push(...found.map((report) => ({ report, key })));
  }
  const last = rows.length > size ? rows[size - 1] : undefined;
  return {
    items: rows.slice(0, size).map((r) => r.report),
    nextCursor: last ? encodeCursor({ scope: scopeOf(last.key), value: last.report.createdAt.toISOString(), id: last.report.id }) : null,
  };
}

/**
 * The panel's own list, for installed apps without pages: up to 100 pending
 * reports, then the newest handled ones.
 */
export async function listReportQueue<T extends { id: string }>(communityId: string | null, viewerId: string, find: Find<T>): Promise<T[]> {
  const pending: T[] = [];
  for (const { where } of pendingGroups(viewerId)) {
    const take = REPORT_LIMITS.queuePendingMax - pending.length;
    if (take === 0) break;
    pending.push(
      ...(await find({
        where: { AND: [inQueue(communityId, ReportStatus.PENDING), where] },
        orderBy: oldestFirst,
        take,
      }))
    );
  }
  const handled = await find({
    where: inQueue(communityId, { in: HANDLED }),
    orderBy: newestFirst,
    take: REPORT_LIMITS.queueHandledMax,
  });
  // One that was decided between the two reads is in both.
  const seen = new Set(pending.map((r) => r.id));
  return [...pending, ...handled.filter((r) => !seen.has(r.id))];
}

/** How many reports a queue holds. Pending ones leave out those about the viewer, like the "N reports waiting" alert. */
export async function countReportQueue(communityId: string | null, viewerId: string): Promise<ModerationReportCounts> {
  const [waiting, aboutYou, resolved, dismissed] = await Promise.all([
    waitingReportCounts(viewerId, [communityId]),
    prisma.report.count({ where: { AND: [inQueue(communityId, ReportStatus.PENDING), { reportedUserId: viewerId }] } }),
    ...HANDLED.map((status) => prisma.report.count({ where: inQueue(communityId, status) })),
  ]);
  return { PENDING: waiting.get(communityId) ?? 0, RESOLVED: resolved, DISMISSED: dismissed, aboutYou };
}
