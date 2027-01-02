"use client";

import Link from "next/link";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { restoreCommunityAction } from "@/actions/moderation";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ActionAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { Item, ItemList, ItemMeta, MetaDot } from "@/components/ui/item-list";
import { toast } from "@/components/ui/toast";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";
import { displayName, formatShortDate } from "@/lib/format";
import { ViewerDate } from "@/components/viewer-clock";
import type { DeletedCommunity } from "@/lib/services/deleted-communities";
import { closedLabel } from "@aresocial/shared/communities";
import { EVIDENCE_LIMITS } from "@aresocial/shared/validations/evidence";

/** Deleted communities (#399) for global moderators: who deleted them, when, and Restore while it's possible. */
export function DeletedCommunities({ communities }: { communities: DeletedCommunity[] }) {
  const [restoringId, setRestoringId] = useState<string | null>(null);
  return (
    <ItemList>
      {communities.map((c) => (
        <Item
          key={c.id}
          leading={<CommunityAvatar name={c.name} size="md" />}
          actions={
            !c.canRestore ? (
              <Chip tone="neutral">Can&apos;t be restored</Chip>
            ) : restoringId !== c.id ? (
              <Button size="sm" variant="soft" onClick={() => setRestoringId(c.id)} className="max-sm:flex-1">
                <RotateCcw /> Restore
              </Button>
            ) : null
          }
          footer={restoringId === c.id ? <RestoreForm community={c} onClose={() => setRestoringId(null)} /> : undefined}
        >
          <p className="flex items-center gap-2 font-semibold">
            <Link href={`/communities/${c.name}/moderation`} className="truncate hover:underline">
              c/{c.name}
            </Link>
            {c.status === "CLOSED" && <Chip tone="danger">{closedLabel(c)}</Chip>}
          </p>
          <ItemMeta>
            <span>
              deleted by {displayName(c.deletedBy, "a deleted account")} on <ViewerDate date={c.deletedAt} format={formatShortDate} />
            </span>
            {c.canRestore && (
              <>
                <MetaDot />
                <span>can be restored until <ViewerDate date={c.restoreUntil} format={formatShortDate} /></span>
              </>
            )}
          </ItemMeta>
        </Item>
      ))}
    </ItemList>
  );
}

function RestoreForm({ community, onClose }: { community: DeletedCommunity; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useFormMessage("The community wasn't restored.");
  const [isPending, send] = useSend();
  const id = `restore-${community.id}`;

  return (
    <form
      className="space-y-2 rounded-control border border-line p-3"
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        send(async () => {
          const result = await callAction(() => restoreCommunityAction({ communityId: community.id, reason }));
          if (result.error) {
            setMessage({ type: "error", text: result.error });
            return;
          }
          toast.success(result.success ?? "Restored");
          onClose();
        });
      }}
    >
      <label htmlFor={id} className="block text-xs font-semibold text-fg-muted">
        Why are you restoring c/{community.name}? Its moderators can read this in the mod log.
      </label>
      <Input
        id={id}
        autoFocus
        required
        minLength={EVIDENCE_LIMITS.reasonMin}
        maxLength={EVIDENCE_LIMITS.reasonMax}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        disabled={isPending}
      />
      <ActionAlert message={message} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending} className="max-sm:flex-1">
          {isPending ? "Restoring…" : "Restore community"}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={isPending} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
