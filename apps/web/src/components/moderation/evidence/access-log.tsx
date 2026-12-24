"use client";

import { useState, useTransition } from "react";
import { ChevronDown, ScrollText } from "lucide-react";
import { getEvidenceLogAction } from "@/actions/evidence";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { RelativeTime } from "@/components/ui/relative-time";
import { callAction } from "@/lib/call-action";
import { exactCount, recordPeriodText } from "@/lib/evidence/query";
import type { EvidenceLogEntry, EvidenceLogPage } from "@/lib/services/evidence";
import { EVIDENCE_ACTIONS, type EvidenceActionName } from "@aresocial/shared/validations/evidence";
import { FileHash } from "./file-hash";

export type LogFilter = { actorId?: string; action?: EvidenceActionName };

const ACTION_LABEL: Record<EvidenceActionName, string> = {
  SEARCH: "Searches",
  VIEW_FILE: "Files opened",
  VIEW_REMOVED_MEDIA: "Removed posts' photos viewed",
  LEGAL_HOLD: "Legal holds",
  LEGAL_HOLD_RELEASE: "Holds released",
  BLOCK_FILE: "Files blocked",
  UNBLOCK_FILE: "Files unblocked",
  RECORD_LOOKUP: "Activity records looked up",
  RECORD_EXPORT: "Activity records exported",
};

const ALL = "all";
const text = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));
const count = (n: number, one: string, many: string) => `${exactCount(n)} ${n === 1 ? one : many}`;

/** What an activity records entry was about. Entries from before #414 have no period and no total. */
function records(verb: string, d: Record<string, unknown>): string {
  const found = Number(d.found ?? 0);
  const total = Number(d.total ?? found);
  const period = recordPeriodText({ from: d.from as string | null, to: d.to as string | null });
  return [
    `${verb} activity records for “${text(d.query)}”${period ? `, ${period}` : ""}: ${count(total, "record", "records")}`,
    total > found ? ` (newest ${exactCount(found)} shown)` : "",
    typeof d.sessions === "number" ? ` and ${count(d.sessions, "sign-in", "sign-ins")}` : "",
    `. Reason: “${text(d.reason)}”`,
  ].join("");
}

/** One sentence for an entry, from its action and details. */
function describe(entry: EvidenceLogEntry): string {
  const d = entry.details ?? {};
  switch (entry.action) {
    case "SEARCH":
      return `Searched “${text(d.query)}”: ${count(Number(d.found ?? 0), "record", "records")} found`;
    case "VIEW_FILE":
      return "Opened a deleted file";
    case "VIEW_REMOVED_MEDIA": {
      const n = Array.isArray(d.mediaIds) ? d.mediaIds.length : 0;
      return `Viewed ${count(n, "admin-only photo", "admin-only photos")} of a removed post`;
    }
    case "LEGAL_HOLD":
      return d.kind
        ? `Put a ${String(d.kind).toLowerCase()}'s activity records on legal hold: “${text(d.reason)}”`
        : `Put on legal hold: “${text(d.reason)}”`;
    case "LEGAL_HOLD_RELEASE":
      return d.previousReason ? `Released a legal hold (was “${text(d.previousReason)}”)` : "Released a legal hold";
    case "BLOCK_FILE":
      return `Blocked a file: “${text(d.reason)}”${d.hidden ? `, ${count(Number(d.hidden), "copy", "copies")} hidden` : ""}`;
    case "UNBLOCK_FILE":
      return "Unblocked a file";
    case "RECORD_LOOKUP":
      return records("Looked up", d);
    case "RECORD_EXPORT":
      return records("Exported", d);
  }
}

export function AccessLog({
  page,
  filter,
  onFilter,
  onMore,
}: {
  page: EvidenceLogPage;
  filter: LogFilter;
  onFilter: (filter: LogFilter) => Promise<{ error?: string }>;
  onMore: (page: EvidenceLogPage) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const actorName = (id: string) => {
    const a = page.actors.find((x) => x.id === id);
    return a?.username ? `u/${a.username}` : "Former moderator";
  };

  const apply = (next: LogFilter) =>
    startTransition(async () => {
      const result = await onFilter(next);
      setError(result.error ?? null);
    });

  const more = () =>
    startTransition(async () => {
      const result = await callAction(() => getEvidenceLogAction({ ...filter, cursor: page.nextCursor ?? undefined }));
      if (!result.ok) return setError(result.error);
      setError(null);
      onMore({ ...result.data, entries: [...page.entries, ...result.data.entries] });
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant={filter.actorId ? "soft" : "outline"}>
              {filter.actorId ? actorName(filter.actorId) : "Everyone"} <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuRadioGroup
              value={filter.actorId ?? ALL}
              onValueChange={(v) => apply({ ...filter, actorId: v === ALL ? undefined : v })}
            >
              <DropdownMenuRadioItem value={ALL}>Everyone</DropdownMenuRadioItem>
              {page.actors.map((a) => (
                <DropdownMenuRadioItem key={a.id} value={a.id}>
                  {actorName(a.id)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant={filter.action ? "soft" : "outline"}>
              {filter.action ? ACTION_LABEL[filter.action] : "All actions"} <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuRadioGroup
              value={filter.action ?? ALL}
              onValueChange={(v) => apply({ ...filter, action: v === ALL ? undefined : (v as EvidenceActionName) })}
            >
              <DropdownMenuRadioItem value={ALL}>All actions</DropdownMenuRadioItem>
              {EVIDENCE_ACTIONS.map((a) => (
                <DropdownMenuRadioItem key={a} value={a}>
                  {ACTION_LABEL[a]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {error && <InlineAlert tone="danger">{error}</InlineAlert>}

      {page.entries.length === 0 ? (
        <EmptyState size="sm" icon={<ScrollText />} title="Nothing recorded yet" />
      ) : (
        <ol
          aria-label="Access log"
          className={`divide-y divide-line overflow-hidden rounded-card border border-line ${isPending ? "opacity-60" : ""}`}
        >
          {page.entries.map((entry) => (
            <li key={entry.id} className="space-y-0.5 px-3 py-2.5 text-sm">
              <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-fg-subtle">
                <RelativeTime date={entry.createdAt} suffix />
                <span className="font-semibold text-fg">
                  {entry.actorUsername ? `u/${entry.actorUsername}` : "Former moderator"}
                </span>
              </p>
              <p className="break-words">{describe(entry)}</p>
              {(entry.sha256 || entry.evidenceId) && (
                <p className="flex flex-wrap items-center gap-x-3 text-xs text-fg-muted">
                  {entry.evidenceId && (
                    <span>
                      Record <code className="font-mono">{entry.evidenceId.slice(0, 8)}</code>
                    </span>
                  )}
                  {entry.sha256 && <FileHash sha256={entry.sha256} />}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}

      {page.nextCursor && (
        <Button size="sm" variant="ghost" disabled={isPending} onClick={more}>
          Show older entries
        </Button>
      )}
    </div>
  );
}
