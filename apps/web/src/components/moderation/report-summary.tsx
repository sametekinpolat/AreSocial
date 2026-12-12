import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { ItemMeta, MetaDot, Quote } from "@/components/ui/item-list";
import { describeDetail, REPORT_CATEGORIES, type ReportCategoryKey } from "@aresocial/shared/reports/categories";
import { displayName, formatShortDate } from "@/lib/format";
import { postPath } from "@/lib/utils";

type Person = { username: string | null; email: string | null };
type PostRef = { id: string; title: string; communityName: string };

/** What a report is about and why, as both moderator queues show it. */
export type ReportSummaryData = {
  category: ReportCategoryKey | null;
  categoryDetail: string | null;
  rule: { title: string } | null;
  customReason: string | null;
  createdAt: Date;
  /** Null when the viewer is the reported user: who reported them stays hidden (#142). */
  reporter: Person | null;
  reportedUser: Person | null;
  post: (PostRef & { isDeleted?: boolean }) | null;
  comment: { id: string; body: string; isDeleted?: boolean; post: PostRef } | null;
};

export function reportKind(report: Pick<ReportSummaryData, "post" | "comment" | "reportedUser">) {
  return report.comment ? "Comment" : report.post ? "Post" : report.reportedUser ? "User" : "Unknown";
}

/** Chips, the reported content with a link to it, the reporter's note and who/when. */
export function ReportSummary({ report, extraChips }: { report: ReportSummaryData; extraChips?: React.ReactNode }) {
  const kind = reportKind(report);
  const reportedName = displayName(report.reportedUser, "Unknown user");
  const detail = report.category ? describeDetail(report.category, report.categoryDetail) : null;
  const removed = report.post?.isDeleted || report.comment?.isDeleted;

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip tone={kind === "User" ? "warning" : "outline"}>{kind}</Chip>
        {report.category ? (
          <Chip tone="danger">{REPORT_CATEGORIES[report.category].label}</Chip>
        ) : (
          report.rule && <Chip tone="danger">{report.rule.title}</Chip>
        )}
        {removed && <Chip tone="neutral">Removed</Chip>}
        {extraChips}
      </div>
      {detail && <p className="mt-1.5 text-xs font-medium text-fg-muted">{detail}</p>}

      {report.comment ? (
        <>
          <p className="mt-2 whitespace-pre-wrap break-words rounded-control bg-surface-2 px-3 py-2 text-sm">
            {report.comment.body}
          </p>
          <Link
            href={postPath(report.comment.post.communityName, report.comment.post.id, report.comment.post.title)}
            className="mt-1 inline-block text-xs font-semibold text-tint-text hover:underline"
          >
            On “{report.comment.post.title}”
          </Link>
        </>
      ) : report.post ? (
        <Link
          href={postPath(report.post.communityName, report.post.id, report.post.title)}
          className="mt-2 block font-semibold leading-snug hover:underline"
        >
          {report.post.title}
        </Link>
      ) : report.reportedUser?.username ? (
        <Link href={`/u/${report.reportedUser.username}`} className="mt-2 block font-semibold hover:underline">
          {reportedName}
        </Link>
      ) : (
        <p className="mt-2 font-semibold">{reportedName}</p>
      )}

      {report.customReason && <Quote>{report.customReason}</Quote>}
      <ItemMeta>
        {(report.comment || report.post) && (
          <>
            {report.reportedUser?.username ? (
              <Link href={`/u/${report.reportedUser.username}`} className="hover:underline">
                by {reportedName}
              </Link>
            ) : (
              <span>by {reportedName}</span>
            )}
            <MetaDot />
          </>
        )}
        <span>{report.reporter ? `reported by ${displayName(report.reporter)}` : "reporter hidden"}</span>
        <MetaDot />
        <span>{formatShortDate(report.createdAt)}</span>
      </ItemMeta>
    </>
  );
}
