"use client";

import { Ban, Loader2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBlock } from "@/hooks/use-block";
import { useConfirm } from "@/hooks/use-confirm";

/** Block / Unblock toggle for another user's profile (#89). Blocking asks for a second tap. */
export function BlockButton({ userId, handle, blocked }: { userId: string; handle: string; blocked: boolean }) {
  const { block, unblock, isPending } = useBlock(userId, handle);
  const { isArmed, confirm } = useConfirm();
  const armed = isArmed("block");

  if (blocked) {
    return (
      <Button variant="outline" size="sm" onClick={unblock} disabled={isPending}>
        {isPending ? <Loader2 className="animate-spin" /> : <UserCheck />} Unblock
      </Button>
    );
  }

  return (
    <Button
      variant={armed ? "danger" : "ghost"}
      size="sm"
      onClick={() => confirm("block") && block()}
      disabled={isPending}
      aria-label={armed ? `Tap again to block u/${handle}` : `Block u/${handle}`}
    >
      {isPending ? <Loader2 className="animate-spin" /> : <Ban />}
      {armed ? "Tap again to block" : "Block"}
    </Button>
  );
}
