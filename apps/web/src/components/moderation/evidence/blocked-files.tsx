"use client";

import { useState } from "react";
import { Ban, ShieldCheck } from "lucide-react";
import { blockFileAction, unblockFileAction } from "@/actions/evidence";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { ActionAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { Item, ItemList } from "@/components/ui/item-list";
import { RelativeTime } from "@/components/ui/relative-time";
import { toast } from "@/components/ui/toast";
import { useConfirm } from "@/hooks/use-confirm";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";
import type { BlockedFile } from "@/lib/services/evidence";
import { EVIDENCE_LIMITS } from "@aresocial/shared/validations/evidence";
import { FileHash } from "./file-hash";

/** The blocked-file list, with blocking by hash (for files known from elsewhere) and unblocking. */
export function BlockedFiles({ files, onChanged }: { files: BlockedFile[]; onChanged: () => Promise<void> }) {
  const [adding, setAdding] = useState(false);
  const [sha256, setSha256] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useFormMessage("The blocked files weren't changed.");
  const [isPending, send] = useSend();
  const { confirm, isArmed } = useConfirm();

  function run(call: () => Promise<{ error?: string; success?: string }>, after?: () => void) {
    setMessage(null);
    send(async () => {
      const result = await callAction(call);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      after?.();
      if (result.success) toast.success(result.success);
      await onChanged();
    });
  }

  const block = (e: React.FormEvent) => {
    e.preventDefault();
    run(
      () => blockFileAction({ sha256, reason }),
      () => {
        setAdding(false);
        setSha256("");
        setReason("");
      }
    );
  };

  return (
    <div className="space-y-3">
      {adding ? (
        <form onSubmit={block} className="space-y-3 rounded-card border border-line p-3">
          <Field id="block-hash" label="File hash (SHA-256)">
            <Input
              id="block-hash"
              value={sha256}
              onChange={(e) => setSha256(e.target.value)}
              placeholder="64 hexadecimal characters"
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
              autoFocus
            />
          </Field>
          <Field id="block-reason" label="Why block this file?" count={reason.length} max={EVIDENCE_LIMITS.reasonMax}>
            <Input
              id="block-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={EVIDENCE_LIMITS.reasonMax}
            />
          </Field>
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              variant="danger"
              disabled={isPending || !sha256.trim() || reason.trim().length < EVIDENCE_LIMITS.reasonMin}
            >
              <Ban /> Block file
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Ban /> Block a file by hash
        </Button>
      )}

      <ActionAlert message={message} />

      {files.length === 0 ? (
        <EmptyState size="sm" icon={<ShieldCheck />} title="No blocked files" />
      ) : (
        <ItemList aria-label="Blocked files">
          {files.map((file) => {
            const key = `unblock-${file.sha256}`;
            return (
              <Item
                key={file.sha256}
                actions={
                  <Button
                    size="sm"
                    variant={isArmed(key) ? "danger" : "ghost"}
                    disabled={isPending}
                    onClick={() => confirm(key) && run(() => unblockFileAction(file.sha256))}
                    className="max-sm:flex-1"
                  >
                    {isArmed(key) ? "Tap again" : "Unblock"}
                  </Button>
                }
              >
                <FileHash sha256={file.sha256} />
                <p className="mt-1 break-words text-sm">{file.reason}</p>
                <p className="mt-1 text-xs text-fg-subtle">
                  Blocked {file.blockedBy ? `by u/${file.blockedBy} ` : ""}
                  <RelativeTime date={file.createdAt} suffix />
                </p>
              </Item>
            );
          })}
        </ItemList>
      )}
    </div>
  );
}
