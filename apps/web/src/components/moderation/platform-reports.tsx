"use client";

import { useState } from "react";
import { Check, Images, Trash2, X } from "lucide-react";
import { getPlatformReportsAction, reviewPlatformReportAction } from "@/actions/reports";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Item, ItemList } from "@/components/ui/item-list";
import { toast } from "@/components/ui/toast";
import { formClosedText } from "@/hooks/use-mod-action";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";
import type { PlatformDecision, PlatformReport } from "@/lib/services/reports";
import { HiddenPhotos } from "./hidden-photos";
import { REPORT_STATUS_LABEL, ReportQueue, useReportQueue, type ReportPage } from "./report-queue";
import { RemovalForm } from "./removal-form";
import { ReportSummary } from "./report-summary";
import { ReportedMessageButton } from "./reported-message-sheet";

/** What the community's moderators did, shown next to the global decision. */
function communityChip(report: PlatformReport) {
  if (!report.community) return <Chip tone="neutral">No community</Chip>;
  const label = { PENDING: "pending", RESOLVED: "resolved", DISMISSED: "dismissed" }[report.status];
  return (
    <>
      <Chip tone={report.status === "DISMISSED" ? "warning" : "neutral"}>
        c/{report.community.name}: {label}
      </Chip>
      {report.communityDeleted && <Chip tone="danger">Community deleted</Chip>}
      {/* Why a community-rule report is here, and why its community status alone isn't enough (#142). */}
      {report.aboutModerator && (
        <Chip tone="warning" title="The reported user owns or moderates this community.">
          About a moderator
        </Chip>
      )}
    </>
  );
}

function ReportedPhotos({ postId, count }: { postId: string; count: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 space-y-2">
      <Button size="sm" variant="soft" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Images /> {open ? "Hide photos" : `View ${count} photo${count !== 1 ? "s" : ""}`}
      </Button>
      {open && <HiddenPhotos postId={postId} />}
    </div>
  );
}

/**
 * Site-wide reports for global moderators (#113). Their decision is kept
 * apart from the community's, so a report a community moderator dismissed
 * still waits here. `reports` is the first page of pending ones (#410).
 */
export function PlatformReports({ reports }: { reports: ReportPage<PlatformReport> }) {
  const queue = useReportQueue(reports, getPlatformReportsAction);
  const [message, setMessage] = useFormMessage("The report wasn't handled.");
  const [isPending, send] = useSend();
  /** The report whose removal form is open. */
  const [removing, setRemoving] = useState<string | null>(null);

  // Someone else handled the report whose form is open.
  if (removing && !isPending && !queue.isLoading && queue.items && !queue.items.some((r) => r.id === removing)) {
    setRemoving(null);
    setMessage((m) => m ?? { type: "error", text: formClosedText("report") });
  }

  function decide(report: PlatformReport, decision: PlatformDecision, reason?: string) {
    setMessage(null);
    send(async () => {
      const result = await callAction(() => reviewPlatformReportAction(report.id, decision, reason));
      if (result.error) setMessage({ type: "error", text: result.error });
      else {
        setRemoving(null);
        toast.success(("success" in result && result.success) || "Saved");
      }
      await queue.decided(report.id, result);
    });
  }

  return (
    <ReportQueue
      queue={queue}
      message={message}
      emptyHint="Reports about AreSocial's own rules show up here."
      onStatusChange={() => {
        setRemoving(null);
        setMessage(null);
      }}
    >
      <ItemList>
        {queue.items?.map((report) => {
          const content = report.post ?? report.comment;
          // A message the sender deleted can still be removed: its text is kept for review until it expires.
          // What the community already removed can become the team's removal, which only the team can undo (#454).
          const takesOver = !!content?.isDeleted && content.removalLevel === "COMMUNITY";
          const canRemove = report.message ? !report.message.removedAt : !!content && (!content.isDeleted || takesOver);
          return (
            <Item
              key={report.id}
              actions={
                report.platformStatus === "PENDING" && report.aboutYou ? (
                  <Chip tone="warning" title="Another global moderator will review it.">
                    About you · handled by others
                  </Chip>
                ) : report.platformStatus === "PENDING" ? (
                  <>
                    {canRemove && (
                      <Button
                        size="sm"
                        variant="outline"
                        aria-expanded={removing === report.id}
                        disabled={isPending}
                        onClick={() => setRemoving(removing === report.id ? null : report.id)}
                        className="max-sm:flex-1"
                      >
                        <Trash2 /> {takesOver ? "Keep removed" : "Remove"}
                      </Button>
                    )}
                    <Button size="sm" disabled={isPending} onClick={() => decide(report, "resolve")} className="max-sm:flex-1">
                      <Check /> Resolve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => decide(report, "dismiss")}
                      className="max-sm:flex-1"
                    >
                      <X /> Dismiss
                    </Button>
                  </>
                ) : (
                  <Chip tone={report.platformStatus === "RESOLVED" ? "success" : "neutral"}>
                    {REPORT_STATUS_LABEL[report.platformStatus]}
                  </Chip>
                )
              }
              footer={
                removing === report.id && (
                  <>
                    {takesOver && (
                      <p className="mb-2 text-sm text-fg-muted">
                        The community already removed this. If you remove it too, only the AreSocial team can restore it.
                      </p>
                    )}
                    <RemovalForm
                      id={report.id}
                      what={report.post ? "post" : report.comment ? "comment" : "message"}
                      isEvent={!takesOver && report.post?.isEvent}
                      reasonRequired
                      isPending={isPending}
                      onConfirm={(reason) => decide(report, "remove", reason)}
                      onCancel={() => setRemoving(null)}
                    />
                  </>
                )
              }
            >
              <ReportSummary
                report={{
                  ...report,
                  deletedCommunityName: report.communityDeleted ? (report.community?.name ?? null) : null,
                  post: report.post && { ...report.post, communityName: report.post.community.name },
                  comment: report.comment && {
                    ...report.comment,
                    post: { ...report.comment.post, communityName: report.comment.post.community.name },
                  },
                }}
                extraChips={communityChip(report)}
                messageAction={report.message && <ReportedMessageButton reportId={report.id} />}
              />
              {/* The post's page is gone with its community (#399). */}
              {report.post && report.post.photoCount > 0 && <ReportedPhotos postId={report.post.id} count={report.post.photoCount} />}
            </Item>
          );
        })}
      </ItemList>
    </ReportQueue>
  );
}
