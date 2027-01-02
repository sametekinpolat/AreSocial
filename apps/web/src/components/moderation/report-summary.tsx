import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { ItemMeta, MetaDot, Quote } from "@/components/ui/item-list";
import { describeDetail, REPORT_CATEGORIES, type ReportCategoryKey } from "@aresocial/shared/reports/categories";
import { displayName, formatShortDate } from "@/lib/format";
import { ViewerDate } from "@/components/viewer-clock";
import { commentPath, postPath } from "@/lib/utils";

type Person = { id: string; username: string | null };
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
  post: (PostRef & { isDeleted?: boolean; body?: string | null; linkUrl?: string | null }) | null;
  comment: { id: string; body: string; isDeleted?: boolean; post: PostRef } | null;
  /**
   * Set when the community was deleted (#399): the post's page is gone, so its
   * text shows here and the links open the community's mod tools instead.
   */
  deletedCommunityName?: string | null;
  /** A direct message (#59). Its text isn't here: global moderators open it on purpose, and that's logged. */
  message?: { id: string; createdAt: Date; deletedAt: Date | null; removedAt: Date | null } | null;
};

export function reportKind(report: Pick<ReportSummaryData, "post" | "comment" | "reportedUser" | "message">) {
  if (report.message) return "Message";
  return report.comment ? "Comment" : report.post ? "Post" : report.reportedUser ? "User" : "Unknown";
}

/** Chips, the reported content with a link to it, the reporter's note and who/when. */
export function ReportSummary({
  report,
  extraChips,
  messageAction,
}: {
  report: ReportSummaryData;
  extraChips?: React.ReactNode;
  /** Message reports: the button that opens the conversation for review. */
  messageAction?: React.ReactNode;
}) {
  const kind = reportKind(report);
  const reportedName = displayName(report.reportedUser, "Unknown user");
  const detail = report.category ? describeDetail(report.category, report.categoryDetail) : null;
  const contentHref = (post: PostRef, commentId?: string) => {
    if (report.deletedCommunityName) return `/communities/${report.deletedCommunityName}/moderation`;
    const at = [post.communityName, post.id, post.title] as const;
    return commentId ? commentPath(...at, commentId) : postPath(...at);
  };
  const removed = report.post?.isDeleted || report.comment?.isDeleted || !!report.message?.removedAt;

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
        {report.message?.deletedAt && !report.message.removedAt && <Chip tone="neutral">Deleted by sender</Chip>}
        {extraChips}
      </div>
      {detail && <p className="mt-1.5 text-xs font-medium text-fg-muted">{detail}</p>}

      {report.message ? (
        <>
          <p className="mt-2 text-sm">
            A direct message from{" "}
            {report.reportedUser?.username ? (
              <Link href={`/u/${report.reportedUser.username}`} className="font-semibold hover:underline">
                {reportedName}
              </Link>
            ) : (
              <span className="font-semibold">{reportedName}</span>
            )}
            , sent <ViewerDate date={report.message.createdAt} format={formatShortDate} />
          </p>
          {messageAction}
        </>
      ) : report.comment ? (
        <>
          <p className="mt-2 whitespace-pre-wrap break-words rounded-control bg-surface-2 px-3 py-2 text-sm">
            {report.comment.body}
          </p>
          <Link
            href={contentHref(report.comment.post, report.comment.id)}
            className="mt-1 inline-block text-xs font-semibold text-tint-text hover:underline"
          >
            On “{report.comment.post.title}”
          </Link>
        </>
      ) : report.post ? (
        <>
          <Link href={contentHref(report.post)} className="mt-2 block font-semibold leading-snug hover:underline">
            {report.post.title}
          </Link>
          {(report.post.body || report.post.linkUrl) && (
            <p className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-control bg-surface-2 px-3 py-2 text-sm">
              {[report.post.body, report.post.linkUrl].filter(Boolean).join("\n\n")}
            </p>
          )}
        </>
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
        <span><ViewerDate date={report.createdAt} format={formatShortDate} /></span>
      </ItemMeta>
    </>
  );
}
