"use client";

import { toast } from "@/components/ui/toast";
import { useState, useTransition } from "react";
import { Check, Flag, X } from "lucide-react";
import {
  dismissReportAction,
  resolveReportWithActionAction,
  type ReportUserAction,
} from "@/actions/moderation";
import { MOD_REASON_MAX, reasonLabel } from "@aresocial/shared/moderation";
import { RESTRICTION_EFFECTS } from "@aresocial/shared/restrictions";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/utils";
import type { ReportCategoryKey } from "@aresocial/shared/reports/categories";
import { resolveBlockedReason } from "@aresocial/shared/reports/permissions";
import { ReportSummary } from "./report-summary";
import { Item, ItemList } from "@/components/ui/item-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ActionAlert, type ActionMessage } from "@/components/ui/inline-alert";
import { EmptyState } from "@/components/ui/empty-state";
import { displayName } from "@/lib/format";

export type ModerationReport = {
  id: string;
  status: string;
  category: ReportCategoryKey | null;
  categoryDetail: string | null;
  platformStatus: string | null;
  customReason: string | null;
  createdAt: Date;
  /** The reported user moderated or owned the community when it was filed. */
  aboutModerator: boolean;
  /** About the viewer: no actions, reporter hidden (#142). */
  aboutYou: boolean;
  reporter: { id: string; username: string | null } | null;
  reportedUser: { id: string; username: string | null } | null;
  post: { title: string; id: string; isDeleted: boolean } | null;
  comment: { body: string; id: string; isDeleted: boolean; post: { id: string; title: string } } | null;
  rule: { title: string } | null;
};

type Status = "PENDING" | "RESOLVED" | "DISMISSED";

type ReportsTabProps = {
  communityId: string;
  communityName: string;
  reports: ModerationReport[];
  /** Resolving a post or comment report removes it (#407). */
  canManagePosts: boolean;
  /** Mutes and bans need "restrict users". */
  canRestrictUsers: boolean;
};

const USER_ACTIONS: { value: ReportUserAction; label: string; hint: string; danger?: boolean }[] = [
  { value: "none", label: "No action", hint: "Mark as handled" },
  { value: "mute_1d", label: "Mute 1 day", hint: RESTRICTION_EFFECTS.MUTE },
  { value: "mute_2d", label: "Mute 2 days", hint: RESTRICTION_EFFECTS.MUTE },
  { value: "mute_7d", label: "Mute 7 days", hint: RESTRICTION_EFFECTS.MUTE },
  { value: "ban", label: "Ban", hint: RESTRICTION_EFFECTS.BAN, danger: true },
];

/** What resolving the report removes: nothing when it's about a person or already gone (#456). */
const removesOf = (r: ModerationReport) =>
  r.post && !r.post.isDeleted ? "post" : r.comment && !r.comment.isDeleted ? "comment" : null;

/** Resolving also closes the other pending reports about the same post or comment, and removes it. */
function afterResolve(reports: ModerationReport[], resolved: ModerationReport): ModerationReport[] {
  return reports.map((r) => {
    if (r.id === resolved.id && !r.post && !r.comment) return { ...r, status: "RESOLVED" };
    const same = (r.post && r.post.id === resolved.post?.id) || (r.comment && r.comment.id === resolved.comment?.id);
    if (!same) return r;
    return {
      ...r,
      status: r.status === "PENDING" ? "RESOLVED" : r.status,
      post: r.post && { ...r.post, isDeleted: true },
      comment: r.comment && { ...r.comment, isDeleted: true },
    };
  });
}

const STATUS_LABEL: Record<Status, string> = { PENDING: "Pending", RESOLVED: "Resolved", DISMISSED: "Dismissed" };

export function ReportsTab({ communityId, communityName, reports: initial, canManagePosts, canRestrictUsers }: ReportsTabProps) {
  const [reports, setReports] = useState(initial);
  const [statusFilter, setStatusFilter] = useState<Status>("PENDING");
  const [message, setMessage] = useState<ActionMessage>(null);
  const [resolving, setResolving] = useState<{ reportId: string; action: ReportUserAction; reason: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const userActions = canRestrictUsers ? USER_ACTIONS : USER_ACTIONS.filter((o) => o.value === "none");
  const displayed = reports.filter((r) => r.status === statusFilter);
  const countOf = (s: Status) => reports.filter((r) => r.status === s).length;

  function confirmResolve() {
    if (!resolving) return;
    const { reportId, action, reason } = resolving;
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(() => resolveReportWithActionAction(reportId, communityId, action, reason.trim() || undefined));
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setReports((prev) => {
        const resolved = prev.find((r) => r.id === reportId);
        return resolved ? afterResolve(prev, resolved) : prev;
      });
      setResolving(null);
      toast.success(result.success ?? "Report resolved.");
    });
  }

  function dismiss(reportId: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(() => dismissReportAction(reportId, communityId));
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status: "DISMISSED" } : r)));
      toast.success(result.success ?? "Report dismissed.");
    });
  }

  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label="Report status"
        value={statusFilter}
        onChange={(s) => {
          setStatusFilter(s);
          setResolving(null);
          setMessage(null);
        }}
        options={(["PENDING", "RESOLVED", "DISMISSED"] as const).map((s) => ({
          value: s,
          label: STATUS_LABEL[s],
          count: countOf(s),
        }))}
      />

      <ActionAlert message={message} />

      {displayed.length === 0 ? (
        <EmptyState size="sm"
          icon={<Flag />}
          title={statusFilter === "PENDING" ? "All caught up" : `No ${STATUS_LABEL[statusFilter].toLowerCase()} reports`}
          description={statusFilter === "PENDING" ? "New reports from members will show up here." : undefined}
        />
      ) : (
        <ItemList>
          {displayed.map((report) => {
            const isResolving = resolving?.reportId === report.id;
            const reportedName = displayName(report.reportedUser, "Unknown user");
            const blocked =
              report.status === "PENDING" && !report.aboutYou
                ? resolveBlockedReason(report.comment ? "comment" : report.post ? "post" : null, canManagePosts)
                : null;
            const removes = removesOf(report);
            const blockedId = `resolve-blocked-${report.id}`;

            return (
              <Item
                key={report.id}
                actions={
                  report.status === "PENDING" && report.aboutYou ? (
                    <Chip tone="warning" title="Another moderator or the AreSocial team will review it.">
                      About you · handled by others
                    </Chip>
                  ) : report.status === "PENDING" && !isResolving ? (
                    <>
                      <Button
                        size="sm"
                        disabled={isPending || blocked !== null}
                        aria-describedby={blocked ? blockedId : undefined}
                        onClick={() => {
                          setMessage(null);
                          setResolving({ reportId: report.id, action: "none", reason: "" });
                        }}
                        className="max-sm:flex-1"
                      >
                        <Check />
                        Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => dismiss(report.id)}
                        className="max-sm:flex-1"
                      >
                        <X />
                        Dismiss
                      </Button>
                    </>
                  ) : report.status !== "PENDING" ? (
                    <Chip tone={report.status === "RESOLVED" ? "success" : "neutral"}>
                      {STATUS_LABEL[report.status as Status] ?? report.status}
                    </Chip>
                  ) : null
                }
                footer={
                  blocked ? (
                    <p id={blockedId} className="text-xs text-fg-muted">
                      {blocked}
                    </p>
                  ) : isResolving && resolving ? (
                    <div className="space-y-3 rounded-[1.1rem] border border-tint-line bg-tint-softer p-3 sm:p-4">
                      <p className="text-sm font-semibold">
                        Action against <span className="text-tint-text">{reportedName}</span>
                      </p>
                      {removes && <p className="text-xs text-fg-muted">Resolving removes the reported {removes}.</p>}
                      <div role="radiogroup" aria-label="Action" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        {userActions.map((opt) => {
                          const checked = resolving.action === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={checked}
                              onClick={() => setResolving((p) => (p ? { ...p, action: opt.value } : p))}
                              className={cn(
                                "rounded-control border px-3 py-2.5 text-left transition-colors",
                                opt.value === "none" && "col-span-2 sm:col-span-1",
                                checked
                                  ? opt.danger
                                    ? "border-danger bg-danger-soft text-danger"
                                    : "border-tint bg-surface ring-2 ring-tint-line"
                                  : "border-line bg-surface hover:border-line-strong"
                              )}
                            >
                              <span className={cn("block text-sm font-semibold", opt.danger && "text-danger")}>{opt.label}</span>
                              <span className="block text-xs text-fg-subtle">
                                {opt.value === "none" && removes ? "Remove it, nothing more" : opt.hint}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {(resolving.action !== "none" || removes) && (
                        <div className="space-y-1.5">
                          <Label htmlFor={`reason-${report.id}`} className="text-xs text-fg-muted">
                            {reasonLabel(resolving.action === "ban")}
                          </Label>
                          <Input
                            id={`reason-${report.id}`}
                            value={resolving.reason}
                            maxLength={MOD_REASON_MAX}
                            onChange={(e) => setResolving((p) => (p ? { ...p, reason: e.target.value } : p))}
                            placeholder="Repeated rule violations"
                          />
                        </div>
                      )}
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={resolving.action === "ban" ? "danger" : "primary"}
                          disabled={isPending || (resolving.action === "ban" && !resolving.reason.trim())}
                          onClick={confirmResolve}
                          className="max-sm:flex-1"
                        >
                          {isPending ? "Saving…" : resolving.action === "ban" ? "Ban and resolve" : "Confirm"}
                        </Button>
                        <Button size="sm" variant="ghost" disabled={isPending} onClick={() => setResolving(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null
                }
              >
                <ReportSummary
                  report={{
                    ...report,
                    post: report.post && { ...report.post, communityName },
                    comment: report.comment && {
                      ...report.comment,
                      post: { ...report.comment.post, communityName },
                    },
                  }}
                  extraChips={
                    report.platformStatus && (
                      <Chip
                        tone="tint"
                        title={
                          report.aboutModerator
                            ? "Reports about a moderator are also reviewed by the AreSocial team."
                            : "Site-wide reports are also reviewed by the AreSocial team."
                        }
                      >
                        Also sent to AreSocial
                      </Chip>
                    )
                  }
                />
              </Item>
            );
          })}
        </ItemList>
      )}
    </div>
  );
}
