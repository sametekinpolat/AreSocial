"use client";

import { toast } from "@/components/ui/toast";
import { useState } from "react";
import { Check, X } from "lucide-react";
import {
  dismissReportAction,
  getCommunityReportsAction,
  resolveReportWithActionAction,
} from "@/actions/moderation";
import { MOD_REASON_MAX, reasonLabel } from "@aresocial/shared/moderation";
import { EVENT_TAKEN_DOWN_HINT } from "@aresocial/shared/validations/events";
import type { ReportUserActionKey } from "@aresocial/shared/validations/api";
import { RESTRICTION_EFFECTS } from "@aresocial/shared/restrictions";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formClosedText } from "@/hooks/use-mod-action";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/utils";
import { resolveBlockedReason } from "@aresocial/shared/reports/permissions";
import type { CommunityReport } from "@/lib/services/moderation";
import { REPORT_STATUS_LABEL, ReportQueue, useReportQueue, type ReportPage } from "./report-queue";
import { ReportSummary } from "./report-summary";
import { Item, ItemList } from "@/components/ui/item-list";
import { displayName } from "@/lib/format";

type ReportsTabProps = {
  communityId: string;
  communityName: string;
  /** The first page of pending reports (#410). */
  reports: ReportPage<CommunityReport>;
  /** Resolving a post or comment report removes it (#407). */
  canManagePosts: boolean;
  /** Mutes and bans need "restrict users". */
  canRestrictUsers: boolean;
};

const USER_ACTIONS: { value: ReportUserActionKey; label: string; hint: string; danger?: boolean }[] = [
  { value: "none", label: "No action", hint: "Mark as handled" },
  { value: "mute_1d", label: "Mute 1 day", hint: RESTRICTION_EFFECTS.MUTE },
  { value: "mute_2d", label: "Mute 2 days", hint: RESTRICTION_EFFECTS.MUTE },
  { value: "mute_7d", label: "Mute 7 days", hint: RESTRICTION_EFFECTS.MUTE },
  { value: "ban", label: "Ban", hint: RESTRICTION_EFFECTS.BAN, danger: true },
];

/** What resolving the report removes: nothing when it's about a person or already gone (#456). */
const removesOf = (r: CommunityReport) =>
  r.post && !r.post.isDeleted ? "post" : r.comment && !r.comment.isDeleted ? "comment" : null;

export function ReportsTab({ communityId, communityName, reports, canManagePosts, canRestrictUsers }: ReportsTabProps) {
  const queue = useReportQueue(reports, (status, cursor) => getCommunityReportsAction(communityId, status, cursor));
  const [message, setMessage] = useFormMessage("The report wasn't handled.");
  const [resolving, setResolving] = useState<{ reportId: string; action: ReportUserActionKey; reason: string } | null>(null);
  const [isPending, send] = useSend();

  // Someone else handled the report whose form is open.
  if (resolving && !isPending && !queue.isLoading && queue.items && !queue.items.some((r) => r.id === resolving.reportId)) {
    setResolving(null);
    setMessage((m) => m ?? { type: "error", text: formClosedText("report") });
  }

  const userActions = canRestrictUsers ? USER_ACTIONS : USER_ACTIONS.filter((o) => o.value === "none");

  function confirmResolve() {
    if (!resolving) return;
    const { reportId, action, reason } = resolving;
    setMessage(null);
    send(async () => {
      const result = await callAction(() => resolveReportWithActionAction(reportId, communityId, action, reason.trim() || undefined));
      if (result.error) setMessage({ type: "error", text: result.error });
      else {
        setResolving(null);
        toast.success(result.success ?? "Report resolved.");
      }
      await queue.decided(reportId, result);
    });
  }

  function dismiss(reportId: string) {
    setMessage(null);
    send(async () => {
      const result = await callAction(() => dismissReportAction(reportId, communityId));
      if (result.error) setMessage({ type: "error", text: result.error });
      else toast.success(result.success ?? "Report dismissed.");
      await queue.decided(reportId, result);
    });
  }

  return (
    <ReportQueue
      queue={queue}
      message={message}
      emptyHint="New reports from members will show up here."
      onStatusChange={() => {
        setResolving(null);
        setMessage(null);
      }}
    >
      <ItemList>
        {queue.items?.map((report) => {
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
                    {REPORT_STATUS_LABEL[report.status]}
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
                    {removes && <p className="text-xs text-fg-muted">Resolving removes the reported {removes}.{removes === "post" && report.post?.isEvent && ` ${EVENT_TAKEN_DOWN_HINT}`}</p>}
                    <RadioGroup
                      aria-label="Action"
                      value={resolving.action}
                      onValueChange={(action) => setResolving((p) => (p ? { ...p, action } : p))}
                      className="grid grid-cols-2 gap-2 sm:grid-cols-5"
                    >
                      {userActions.map((opt) => {
                        const checked = resolving.action === opt.value;
                        return (
                          <RadioGroupItem
                            key={opt.value}
                            value={opt.value}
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
                          </RadioGroupItem>
                        );
                      })}
                    </RadioGroup>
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
    </ReportQueue>
  );
}
