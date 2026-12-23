"use client";

import { useState, useTransition } from "react";
import { Check, Flag, Images, Trash2, X } from "lucide-react";
import { reviewPlatformReportAction } from "@/actions/reports";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ActionAlert, type ActionMessage } from "@/components/ui/inline-alert";
import { Item, ItemList } from "@/components/ui/item-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { toast } from "@/components/ui/toast";
import { useConfirm } from "@/hooks/use-confirm";
import type { PlatformDecision, PlatformReport } from "@/lib/services/reports";
import { HiddenPhotos } from "./hidden-photos";
import { ReportSummary } from "./report-summary";
import { ReportedMessageButton } from "./reported-message-sheet";

type Status = "PENDING" | "RESOLVED" | "DISMISSED";
const STATUS_LABEL: Record<Status, string> = { PENDING: "Pending", RESOLVED: "Resolved", DISMISSED: "Dismissed" };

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
 * still waits here.
 */
export function PlatformReports({ reports: initial }: { reports: PlatformReport[] }) {
  const [reports, setReports] = useState(initial);
  const [filter, setFilter] = useState<Status>("PENDING");
  const [message, setMessage] = useState<ActionMessage>(null);
  const [isPending, startTransition] = useTransition();
  const { confirm, isArmed } = useConfirm();

  const shown = reports.filter((r) => r.platformStatus === filter);
  const countOf = (s: Status) => reports.filter((r) => r.platformStatus === s).length;

  function decide(report: PlatformReport, decision: PlatformDecision) {
    setMessage(null);
    startTransition(async () => {
      const result = await reviewPlatformReportAction(report.id, decision);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      const next: Status = decision === "dismiss" ? "DISMISSED" : "RESOLVED";
      setReports((prev) =>
        prev.map((r) => {
          if (r.id === report.id) return { ...r, platformStatus: next };
          // Removing the content settles every pending report about it.
          const sameItem =
            (report.post && r.post?.id === report.post.id) ||
            (report.comment && r.comment?.id === report.comment.id) ||
            (report.message && r.message?.id === report.message.id);
          if (decision === "remove" && sameItem && r.platformStatus === "PENDING") return { ...r, platformStatus: "RESOLVED" };
          return r;
        })
      );
      toast.success(result.success ?? "Saved");
    });
  }

  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label="Report status"
        value={filter}
        onChange={(s) => {
          setFilter(s);
          setMessage(null);
        }}
        options={(["PENDING", "RESOLVED", "DISMISSED"] as const).map((s) => ({
          value: s,
          label: STATUS_LABEL[s],
          count: countOf(s),
        }))}
      />

      <ActionAlert message={message} />

      {shown.length === 0 ? (
        <EmptyState
          size="sm"
          icon={<Flag />}
          title={filter === "PENDING" ? "All caught up" : `No ${STATUS_LABEL[filter].toLowerCase()} reports`}
          description={filter === "PENDING" ? "Reports about AreSocial's own rules show up here." : undefined}
        />
      ) : (
        <ItemList>
          {shown.map((report) => {
            const content = report.post ?? report.comment;
            // A message the sender deleted can still be removed: its text is kept for review until it expires.
            const canRemove = report.message ? !report.message.removedAt : !!content && !content.isDeleted;
            const removeKey = `remove-${report.id}`;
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
                          variant={isArmed(removeKey) ? "danger" : "outline"}
                          disabled={isPending}
                          onClick={() => confirm(removeKey) && decide(report, "remove")}
                          className="max-sm:flex-1"
                        >
                          <Trash2 /> {isArmed(removeKey) ? "Tap again" : "Remove"}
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
                      {STATUS_LABEL[report.platformStatus]}
                    </Chip>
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
      )}
    </div>
  );
}
