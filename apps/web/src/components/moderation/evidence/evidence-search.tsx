"use client";

import { useState } from "react";
import Link from "next/link";
import { Ban, Eye, EyeOff, FileSearch, Lock, Search, Unlock } from "lucide-react";
import {
  blockFileAction,
  openEvidenceFileAction,
  searchEvidenceAction,
  setLegalHoldAction,
} from "@/actions/evidence";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { ActionAlert, type ActionMessage } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { Item, ItemList } from "@/components/ui/item-list";
import { RelativeTime } from "@/components/ui/relative-time";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useConfirm } from "@/hooks/use-confirm";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";
import { formatShortDate } from "@/lib/format";
import type { EvidenceRecord } from "@/lib/services/evidence";
import { EVIDENCE_LIMITS } from "@aresocial/shared/validations/evidence";
import { FileHash } from "./file-hash";

const PURPOSE_LABEL: Record<string, string> = {
  POST_IMAGE: "Post photo",
  POST_VIDEO: "Post video",
  AVATAR: "Avatar",
  BANNER: "Banner",
};

const ACCESS_LABEL: Record<string, string> = {
  PUBLIC: "Public when deleted",
  MODERATORS: "Removed by moderators",
  ADMINS: "Admin-only when deleted",
};

type Refresh = (opts?: { blockedList?: boolean }) => Promise<void>;

export type EvidenceSearchResult = { query: string; records: EvidenceRecord[] };

export function EvidenceSearch({ onChanged, initial }: { onChanged: Refresh; initial?: EvidenceSearchResult }) {
  const [query, setQuery] = useState(initial?.query ?? "");
  const [records, setRecords] = useState<EvidenceRecord[] | null>(initial?.records ?? null);
  const [searched, setSearched] = useState(initial?.query ?? "");
  const [message, setMessage] = useState<ActionMessage>(null);
  const [isPending, send] = useSend();

  function search(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setMessage(null);
    send(async () => {
      const result = await callAction(() => searchEvidenceAction(q));
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setRecords(result.data);
      setSearched(q);
      await onChanged();
    });
  }

  const update = (id: string, patch: Partial<EvidenceRecord>) =>
    setRecords((prev) => prev?.map((r) => (r.id === id ? { ...r, ...patch } : r)) ?? null);

  return (
    <div className="space-y-4">
      <form onSubmit={search} className="flex gap-2" role="search" aria-label="Find evidence">
        <Input
          type="search"
          name="q"
          aria-label="Username, email, post link, file hash or id"
          placeholder="u/username, email, post link or file hash"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={EVIDENCE_LIMITS.queryMax}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1"
        />
        <Button type="submit" disabled={isPending || !query.trim()}>
          <Search /> Search
        </Button>
      </form>

      <ActionAlert message={message} />

      {records === null ? null : records.length === 0 ? (
        <EmptyState
          size="sm"
          icon={<FileSearch />}
          title="No evidence found"
          description={`Nothing kept for “${searched}”. Only photos that were posted and later deleted are kept.`}
        />
      ) : (
        <div className={isPending ? "opacity-60 transition-opacity" : undefined}>
          <p className="mb-2 text-sm text-fg-muted" aria-live="polite">
            {records.length} record{records.length === 1 ? "" : "s"} for “{searched}”
            {records.length === EVIDENCE_LIMITS.results && " (newest shown; narrow the search for older ones)"}
          </p>
          <ItemList aria-label="Evidence records">
            {records.map((record) => (
              <EvidenceItem key={record.id} record={record} onUpdate={update} onChanged={onChanged} />
            ))}
          </ItemList>
        </div>
      )}
    </div>
  );
}

type Form = null | "hold" | "block";

function EvidenceItem({
  record,
  onUpdate,
  onChanged,
}: {
  record: EvidenceRecord;
  onUpdate: (id: string, patch: Partial<EvidenceRecord>) => void;
  onChanged: Refresh;
}) {
  const [now] = useState(() => Date.now());
  const [file, setFile] = useState<{ url: string; minutes: number } | null>(null);
  const [form, setForm] = useState<Form>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useFormMessage("The evidence wasn't changed.");
  const [isPending, send] = useSend();
  const { confirm, isArmed } = useConfirm();
  const { uploader } = record;

  function act(run: () => Promise<{ error?: string; success?: string }>, after: () => void, blockedList = false) {
    setMessage(null);
    send(async () => {
      const result = await callAction(run);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      after();
      if (result.success) toast.success(result.success);
      await onChanged({ blockedList });
    });
  }

  const openFile = () =>
    act(
      async () => {
        const result = await callAction(() => openEvidenceFileAction(record.id));
        if (result.ok) setFile({ url: result.data.url, minutes: Math.round(result.data.expiresInSeconds / 60) });
        return { error: result.error };
      },
      () => {}
    );

  const submitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (form === "hold") {
      act(
        () => setLegalHoldAction({ evidenceId: record.id, hold: true, reason }),
        () => {
          onUpdate(record.id, { legalHold: true, legalHoldReason: reason.trim(), expiresAt: null });
          setForm(null);
          setReason("");
        }
      );
    } else if (form === "block") {
      act(
        () => blockFileAction({ evidenceId: record.id, reason }),
        () => {
          onUpdate(record.id, { blocked: true });
          setForm(null);
          setReason("");
        },
        true
      );
    }
  };

  const releaseKey = `release-${record.id}`;
  const release = () =>
    confirm(releaseKey) &&
    act(
      () => setLegalHoldAction({ evidenceId: record.id, hold: false }),
      // The expiry date comes back with the next search.
      () => onUpdate(record.id, { legalHold: false, legalHoldReason: null })
    );

  const reasonId = `reason-${record.id}`;

  return (
    <Item
      actions={
        <>
          {record.hasFile &&
            (file ? (
              <Button size="sm" variant="ghost" onClick={() => setFile(null)} className="max-sm:flex-1">
                <EyeOff /> Hide file
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled={isPending} onClick={openFile} className="max-sm:flex-1">
                <Eye /> View file
              </Button>
            ))}
          {record.legalHold ? (
            <Button
              size="sm"
              variant={isArmed(releaseKey) ? "danger" : "ghost"}
              disabled={isPending}
              onClick={release}
              className="max-sm:flex-1"
            >
              <Unlock /> {isArmed(releaseKey) ? "Tap again" : "Release hold"}
            </Button>
          ) : (
            <Button
              size="sm"
              variant={form === "hold" ? "soft" : "outline"}
              disabled={isPending}
              onClick={() => setForm(form === "hold" ? null : "hold")}
              aria-expanded={form === "hold"}
              className="max-sm:flex-1"
            >
              <Lock /> Legal hold
            </Button>
          )}
          {record.sha256 && !record.blocked && (
            <Button
              size="sm"
              variant={form === "block" ? "danger" : "ghost"}
              disabled={isPending}
              onClick={() => setForm(form === "block" ? null : "block")}
              aria-expanded={form === "block"}
              className="max-sm:flex-1"
            >
              <Ban /> Block file
            </Button>
          )}
        </>
      }
      footer={
        (file || form || message) && (
          <div className="space-y-3">
            <ActionAlert message={message} />
            {file && (
              <figure className="space-y-1.5">
                {/* A signed link to a private bucket; next/image would cache it. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={file.url}
                  alt={`Evidence file from ${uploader.username ? `u/${uploader.username}` : "an unknown account"}`}
                  className="max-h-96 rounded-card border border-line bg-surface-2 object-contain"
                />
                <figcaption className="text-xs text-fg-subtle">
                  Opening this file was logged. The link expires in {file.minutes} minutes.
                </figcaption>
              </figure>
            )}
            {form && (
              <form onSubmit={submitForm} className="space-y-2">
                <Field
                  id={reasonId}
                  label={form === "hold" ? "Why is it on legal hold?" : "Why block this file?"}
                  hint={
                    form === "hold"
                      ? "For example the court order or request it's kept for. It won't be erased while on hold."
                      : "It can't be uploaded again, and every copy already posted is hidden."
                  }
                  count={reason.length}
                  max={EVIDENCE_LIMITS.reasonMax}
                >
                  <Textarea
                    id={reasonId}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={EVIDENCE_LIMITS.reasonMax}
                    className="min-h-20"
                    autoFocus
                  />
                </Field>
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    size="sm"
                    variant={form === "block" ? "danger" : "primary"}
                    disabled={isPending || reason.trim().length < EVIDENCE_LIMITS.reasonMin}
                  >
                    {form === "hold" ? "Put on legal hold" : "Block file"}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setForm(null)}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>
        )
      }
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
        {uploader.username ? `u/${uploader.username}` : "Unknown account"}
        {uploader.deleted && <Chip tone="warning">Deleted account</Chip>}
      </p>
      {uploader.email && <p className="truncate text-sm text-fg-muted">{uploader.email}</p>}

      <div className="mt-2 flex flex-wrap gap-1.5">
        <Chip>{PURPOSE_LABEL[record.purpose] ?? record.purpose}</Chip>
        <Chip>{ACCESS_LABEL[record.accessAtDeletion] ?? record.accessAtDeletion}</Chip>
        {record.legalHold ? <Chip tone="tint">On legal hold</Chip> : null}
        {record.blocked && <Chip tone="danger">Blocked</Chip>}
      </div>

      <dl className="mt-2 grid gap-x-4 gap-y-0.5 text-xs text-fg-muted sm:grid-cols-[auto_1fr]">
        <dt className="text-fg-subtle">Uploaded</dt>
        <dd>
          <RelativeTime date={record.uploadedAt} suffix />
        </dd>
        <dt className="text-fg-subtle">Deleted</dt>
        <dd>
          <RelativeTime date={record.deletedAt} suffix />
        </dd>
        <dt className="text-fg-subtle">Kept until</dt>
        <dd>
          {record.expiresAt && new Date(record.expiresAt).getTime() < now ? (
            // Past the period but still here (#455): something needs it, or today's clean-up hasn't run yet.
            "Until no legal hold or open report needs it"
          ) : record.expiresAt ? (
            <time dateTime={new Date(record.expiresAt).toISOString()}>
              {formatShortDate(record.expiresAt)}
            </time>
          ) : record.legalHold ? (
            "Until the hold is released"
          ) : (
            "Recalculated on the next search"
          )}
        </dd>
        {record.legalHold && record.legalHoldReason && (
          <>
            <dt className="text-fg-subtle">Hold reason</dt>
            <dd className="break-words">{record.legalHoldReason}</dd>
          </>
        )}
        {(record.postId || record.commentId) && (
          <>
            <dt className="text-fg-subtle">Posted in</dt>
            <dd className="min-w-0 truncate">
              {record.post ? (
                <Link href={record.post.path} className="text-tint-text hover:underline">
                  {record.post.title}
                </Link>
              ) : (
                "A post that no longer exists"
              )}
              {record.commentId && " (comment)"}
            </dd>
          </>
        )}
        {record.sha256 && (
          <>
            <dt className="text-fg-subtle">File hash</dt>
            <dd>
              <FileHash sha256={record.sha256} />
            </dd>
          </>
        )}
      </dl>
    </Item>
  );
}
