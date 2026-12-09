"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Inline "remove with optional reason" confirmation used by the posts and comments tabs. */
export function RemovalForm({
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
      className="space-y-2 rounded-[1.1rem] border border-danger/30 bg-danger-soft/50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(reason.trim() || undefined);
      }}
    >
      <label htmlFor={`removal-${id}`} className="block text-xs font-semibold text-fg-muted">
        Why is this {what} being removed? (optional)
      </label>
      <Input
        id={`removal-${id}`}
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Breaks rule 2: no spam"
        disabled={isPending}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="danger" disabled={isPending} className="max-sm:flex-1">
          {isPending ? "Removing…" : `Remove ${what}`}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={isPending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
