"use client";

import { useState } from "react";
import { Download, FileSearch, Lock, Search, Unlock } from "lucide-react";
import {
  exportActivityRecordsAction,
  listLegalHoldsAction,
  lookUpActivityRecordsAction,
  setRecordLegalHoldAction,
} from "@/actions/evidence";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { ActionAlert, InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";
import { exactCount, recordPeriodText, severalAccountsText } from "@/lib/evidence/query";
import type { ActiveLegalHold, ActivityRecord, RecordLookup, SessionRecord } from "@/lib/services/legal-records";
import { EVENT_TIME_ZONE_LABEL } from "@aresocial/shared/event-time";
import { EVIDENCE_LIMITS, type LegalHoldKindName } from "@aresocial/shared/validations/evidence";

const ACTION_LABEL: Record<ActivityRecord["action"], string> = {
  SIGN_UP: "Signed up",
  POST_CREATE: "Posted",
  POST_EDIT: "Edited a post",
  COMMENT_CREATE: "Commented",
  COMMENT_EDIT: "Edited a comment",
  MEDIA_UPLOAD: "Uploaded a file",
  COMMUNITY_CREATE: "Created a community",
  REPORT_CREATE: "Sent a report",
  INVITE_SEND: "Sent an invite",
  MESSAGE_SEND: "Sent a direct message",
};

const HOLD_KIND: Partial<Record<ActivityRecord["action"], LegalHoldKindName>> = {
  POST_CREATE: "POST",
  POST_EDIT: "POST",
  COMMENT_CREATE: "COMMENT",
  COMMENT_EDIT: "COMMENT",
};

const utc = (date: Date | string) => new Date(date).toISOString().replace("T", " ").slice(0, 19) + " UTC";

type Refresh = () => Promise<void>;

/**
 * Activity records for legal requests (#267): where content and other
 * actions came from. Every lookup and export asks for a reason and is
 * written to the access log; legal holds keep records past the retention
 * period.
 */
export function ActivityRecords({ holds: initialHolds, onChanged }: { holds: ActiveLegalHold[]; onChanged: Refresh }) {
  const [q, setQ] = useState("");
  const [reason, setReason] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<(RecordLookup & { query: string; period: string | null }) | null>(null);
  const [holds, setHolds] = useState(initialHolds);
  const [message, setMessage] = useFormMessage("The records request didn't go through.");
  const [isPending, send] = useSend();
  const ready = q.trim().length > 0 && reason.trim().length >= EVIDENCE_LIMITS.reasonMin;
  const input = { q, reason, from: from || undefined, to: to || undefined };

  function lookUp(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setMessage(null);
    send(async () => {
      const found = await callAction(() => lookUpActivityRecordsAction(input));
      if (!found.ok) return setMessage({ type: "error", text: found.error });
      setResult({ ...found.data, query: q.trim(), period: recordPeriodText(input) });
      await onChanged();
    });
  }

  function exportCsv() {
    setMessage(null);
    send(async () => {
      const file = await callAction(() => exportActivityRecordsAction(input));
      if (!file.ok) return setMessage({ type: "error", text: file.error });
      const url = URL.createObjectURL(new Blob([file.data.csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = file.data.filename;
      link.click();
      URL.revokeObjectURL(url);
      setMessage({ type: "success", text: file.success });
      await onChanged();
    });
  }

  function hold(kind: LegalHoldKindName, targetId: string, on: boolean) {
    setMessage(null);
    send(async () => {
      const changed = await callAction(() => setRecordLegalHoldAction({ kind, targetId, hold: on, reason: on ? reason : undefined }));
      if (!changed.ok) return setMessage({ type: "error", text: changed.error });
      setMessage({ type: "success", text: changed.success });
      const list = await callAction(() => listLegalHoldsAction());
      if (list.ok) setHolds(list.data);
      setResult((prev) =>
        prev && {
          ...prev,
          records: prev.records.map((r) =>
            (kind === "USER" ? r.userId : r.targetId) === targetId ? { ...r, held: on || r.held } : r
          ),
        }
      );
      await onChanged();
    });
  }

  const isHeld = (kind: LegalHoldKindName, id: string) => holds.some((h) => h.kind === kind && h.targetId === id);

  return (
    <div className="space-y-4">
      <form onSubmit={lookUp} className="space-y-3" aria-label="Look up activity records">
        <Field label="Account or content" id="records-q">
          <Input
            id="records-q"
            placeholder="u/username, email, post link or id"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={EVIDENCE_LIMITS.queryMax}
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-2">
            <Field label="From" id="records-from" optional>
              <Input id="records-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label="To" id="records-to" optional>
              <Input id="records-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>
          <p className="text-xs text-fg-subtle">Both days count in full, in {EVENT_TIME_ZONE_LABEL}. Leave empty for all dates.</p>
        </div>
        <Field
          label="Reason"
          id="records-reason"
          hint="Required, and recorded in the access log: a legal request number, a takeover report or a harm case."
        >
          <Textarea
            id="records-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={EVIDENCE_LIMITS.reasonMax}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={isPending || !ready}>
            <Search /> Look up
          </Button>
          <Button type="button" variant="outline" onClick={exportCsv} disabled={isPending || !ready}>
            <Download /> Export CSV
          </Button>
        </div>
      </form>

      <ActionAlert message={message} />

      {result?.matchedAccounts && result.matchedAccounts > 1 ? (
        <InlineAlert>{severalAccountsText(result.matchedAccounts)}</InlineAlert>
      ) : null}

      {result &&
        (result.records.length === 0 && result.sessions.length === 0 ? (
          <EmptyState
            size="sm"
            icon={<FileSearch />}
            title="No activity records"
            description={`Nothing recorded for “${result.query}”${result.period ? `, ${result.period}` : ""}. Records are kept for ${result.retentionDays} days unless on legal hold.`}
          />
        ) : (
          <div className={isPending ? "space-y-2 opacity-60 transition-opacity" : "space-y-2"}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-fg-muted" aria-live="polite">
                {result.total > result.records.length && `Showing the newest ${exactCount(result.records.length)} of `}
                {exactCount(result.total)} record{result.total === 1 ? "" : "s"} for “{result.query}”
                {result.period && `, ${result.period}`}
                {result.total > EVIDENCE_LIMITS.recordsExported
                  ? `. Pick a shorter period to see older ones or to export: a file holds at most ${exactCount(EVIDENCE_LIMITS.recordsExported)}.`
                  : result.total > result.records.length && ". Pick a period to see older ones; the export includes all of them."}
              </p>
              {result.userId && (
                <Button
                  size="sm"
                  variant={isHeld("USER", result.userId) ? "outline" : "soft"}
                  onClick={() => hold("USER", result.userId!, !isHeld("USER", result.userId!))}
                  disabled={isPending}
                >
                  {isHeld("USER", result.userId) ? <Unlock /> : <Lock />}
                  {isHeld("USER", result.userId) ? "Release the account's hold" : "Hold all of this account's records"}
                </Button>
              )}
            </div>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-2 text-fg-muted">
                  <tr>
                    <th className="px-2 py-1.5 font-semibold">Time</th>
                    <th className="px-2 py-1.5 font-semibold">Action</th>
                    <th className="px-2 py-1.5 font-semibold">Account</th>
                    <th className="px-2 py-1.5 font-semibold">IP and port</th>
                    <th className="px-2 py-1.5 font-semibold">Client</th>
                    <th className="px-2 py-1.5 font-semibold">Hold</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {result.records.map((r) => {
                    const kind = HOLD_KIND[r.action];
                    return (
                      <tr key={r.id} className="align-top">
                        <td className="whitespace-nowrap px-2 py-1.5">{utc(r.createdAt)}</td>
                        <td className="px-2 py-1.5">
                          {ACTION_LABEL[r.action]}
                          <span className="block font-mono text-[11px] text-fg-muted">{r.targetId}</span>
                        </td>
                        <td className="px-2 py-1.5">
                          {r.username ? `u/${r.username}` : r.userId}
                          {r.accountDeleted && <Chip className="ml-1">Deleted</Chip>}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 font-mono">
                          {r.ip ?? "—"}
                          {r.port ? `:${r.port}` : ""}
                        </td>
                        <td className="max-w-56 px-2 py-1.5">
                          {r.client}
                          {r.userAgent && <span className="block truncate text-fg-muted" title={r.userAgent}>{r.userAgent}</span>}
                        </td>
                        <td className="px-2 py-1.5">
                          {kind ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => hold(kind, r.targetId, !isHeld(kind, r.targetId))}
                              disabled={isPending}
                              aria-label={isHeld(kind, r.targetId) ? "Release this content's hold" : "Hold this content's records"}
                            >
                              {isHeld(kind, r.targetId) ? <Unlock /> : <Lock />}
                            </Button>
                          ) : r.held ? (
                            <Chip tone="warning">Held</Chip>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {result.sessions.length > 0 && <SessionTable sessions={result.sessions} showAccount={!result.userId} />}
            <p className="text-xs text-fg-muted">
              Records not on legal hold are deleted {result.retentionDays} days after they were written. A hold uses the
              reason above.
            </p>
          </div>
        ))}

      {holds.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-semibold">On legal hold</p>
          <ul className="space-y-1 text-xs">
            {holds.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-2">
                <span>
                  {h.kind.toLowerCase()} <span className="font-mono">{h.targetId}</span>: “{h.reason}”
                </span>
                <Button size="sm" variant="ghost" onClick={() => hold(h.kind, h.targetId, false)} disabled={isPending}>
                  <Unlock /> Release
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Browser and app sign-ins (#266), ended ones included; `showAccount` when the search matched several accounts. */
function SessionTable({ sessions, showAccount }: { sessions: SessionRecord[]; showAccount: boolean }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-semibold">Sign-ins</p>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2 text-fg-muted">
            <tr>
              <th className="px-2 py-1.5 font-semibold">Signed in</th>
              <th className="px-2 py-1.5 font-semibold">Browser or app</th>
              <th className="px-2 py-1.5 font-semibold">Sign-in IP</th>
              <th className="px-2 py-1.5 font-semibold">Last used</th>
              <th className="px-2 py-1.5 font-semibold">Ended</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sessions.map((s) => (
              <tr key={s.id} className="align-top">
                <td className="whitespace-nowrap px-2 py-1.5">
                  {utc(s.signedInAt)}
                  {showAccount && <span className="block text-fg-muted">{s.username ? `u/${s.username}` : s.userId}</span>}
                </td>
                <td className="max-w-56 px-2 py-1.5">
                  <span className="block truncate" title={s.client}>
                    {s.client}
                  </span>
                  <span className="block font-mono text-[11px] text-fg-muted">{s.id}</span>
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 font-mono">{s.signInIp ?? "—"}</td>
                <td className="px-2 py-1.5">
                  {utc(s.lastUsedAt)}
                  <span className="block font-mono text-fg-muted">{s.lastIp ?? "—"}</span>
                  {(s.place || s.network) && (
                    <span className="block text-fg-muted">{[s.place, s.network].filter(Boolean).join(" · ")}</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-2 py-1.5">
                  {s.endedAt ? (
                    <>
                      {utc(s.endedAt)}
                      {s.endReason && <span className="block text-fg-muted">{s.endReason.toLowerCase().replace(/_/g, " ")}</span>}
                    </>
                  ) : (
                    <Chip tone="success">Active</Chip>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
