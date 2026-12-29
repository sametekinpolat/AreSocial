"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MOD_REASON_MAX, reasonLabel, restoreHint } from "@aresocial/shared/moderation";
import { EVENT_TAKEN_DOWN_HINT } from "@aresocial/shared/validations/events";

/** Inline "remove with a reason" confirmation. The reason is shown to the author (#537). */
export function RemovalForm({
  id,
  what,
  isEvent = false,
  reasonRequired = false,
  isPending,
  onConfirm,
  onCancel,
}: {
  id: string;
  what: "post" | "comment" | "message";
  /** The post announces an event, which goes too (#411). */
  isEvent?: boolean;
  /** The AreSocial team always gives one. */
  reasonRequired?: boolean;
  isPending: boolean;
  onConfirm: (reason: string | undefined) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <form
      className="space-y-2 rounded-[1.1rem] border border-danger/30 bg-danger-soft/50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(reason.trim() || undefined);
      }}
    >
      {isEvent && <p className="text-sm">{EVENT_TAKEN_DOWN_HINT}</p>}
      <label htmlFor={`removal-${id}`} className="block text-xs font-semibold text-fg-muted">
        {reasonLabel(reasonRequired, `Why is this ${what} being removed?`)}
      </label>
      <Input
        id={`removal-${id}`}
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        required={reasonRequired}
        maxLength={MOD_REASON_MAX}
        placeholder="Breaks rule 2: no spam"
        disabled={isPending}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="danger" disabled={isPending || (reasonRequired && !reason.trim())} className="max-sm:flex-1">
          {isPending ? "Removing…" : `Remove ${what}`}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={isPending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** The same for bringing a post or comment back (#454). */
export function RestoreForm({
  id,
  what,
  isPending,
  onConfirm,
  onCancel,
}: {
  id: string;
  what: "post" | "comment";
  isPending: boolean;
  onConfirm: (reason: string | undefined) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <form
      className="space-y-2 rounded-[1.1rem] border border-tint-line bg-tint-softer p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(reason.trim() || undefined);
      }}
    >
      <p className="text-sm">{restoreHint(what)}</p>
      <label htmlFor={`restore-${id}`} className="block text-xs font-semibold text-fg-muted">
        {reasonLabel(false, `Why is this ${what} being restored?`)}
      </label>
      <Input
        id={`restore-${id}`}
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={MOD_REASON_MAX}
        placeholder="Removed by mistake"
        disabled={isPending}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending} className="max-sm:flex-1">
          {isPending ? "Restoring…" : `Restore ${what}`}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={isPending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
