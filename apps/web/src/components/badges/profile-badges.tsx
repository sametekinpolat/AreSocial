"use client";

import { useState } from "react";
import { Award, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { InlineAlert } from "@/components/ui/inline-alert";
import { toast } from "@/components/ui/toast";
import { UserBadge } from "@/components/ui/user-badge";
import { BadgePicker } from "@/components/badges/badge-picker";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { assignBadgeAction, revokeBadgeAction } from "@/actions/badges";
import { callAction } from "@/lib/call-action";
import { BADGE_LIMITS, type BadgeDisplay } from "@aresocial/shared/badges";

export type BadgeAdmin = {
  /** The badges they hold, with how they got them. */
  held: (BadgeDisplay & { id: string; source: "SELF_VERIFIED" | "MANUAL"; verifiedEmail: string | null })[];
  /** Active badges a global moderator can assign. */
  assignable: (BadgeDisplay & { id: string })[];
};

/**
 * A profile's badges (#138): staff title, global moderator, team roles. For
 * global moderators it also offers assigning and revoking.
 */
export function ProfileBadges({
  userId,
  username,
  badges,
  admin,
}: {
  userId: string;
  username: string;
  badges: BadgeDisplay[];
  admin: BadgeAdmin | null;
}) {
  const [assigning, setAssigning] = useState(false);
  const [revoking, setRevoking] = useState<BadgeAdmin["held"][number] | null>(null);
  if (badges.length === 0 && !admin) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Badges">
      {badges.map((b) => (
        <UserBadge key={b.id ?? b.category} badge={b} variant="full" />
      ))}
      {admin && (
        <>
          {admin.held.map((b) => (
            <Button key={b.id} variant="ghost" size="sm" onClick={() => setRevoking(b)} aria-label={`Remove ${b.name} badge`}>
              <X /> {b.name}
            </Button>
          ))}
          <Button variant="outline" size="sm" onClick={() => setAssigning(true)}>
            <Award /> Assign badge
          </Button>
          <AssignSheet
            open={assigning}
            onOpenChange={setAssigning}
            userId={userId}
            username={username}
            assignable={admin.assignable}
          />
          <RevokeSheet badge={revoking} onClose={() => setRevoking(null)} userId={userId} username={username} />
        </>
      )}
    </div>
  );
}

function AssignSheet({
  open,
  onOpenChange,
  userId,
  username,
  assignable,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  username: string;
  assignable: BadgeAdmin["assignable"];
}) {
  const [badgeId, setBadgeId] = useState<string | null>(null);
  const [error, setError] = useFormError("The badge wasn't assigned.");
  const [isPending, send] = useSend();

  const submit = () =>
    send(async () => {
      if (!badgeId) return setError("Pick a badge.");
      const result = await callAction(() => assignBadgeAction({ badgeId, userId }));
      if (!result.ok) return setError(result.error);
      toast.success(result.message);
      setBadgeId(null);
      setError(null);
      onOpenChange(false);
    });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-w-lg">
        <SheetHeader>
          <SheetTitle>Assign a badge to u/{username}</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <SheetDescription>
            A university staff title replaces their current one. Badges never change what someone can do.
          </SheetDescription>
          <BadgePicker badges={assignable} value={badgeId} onChange={setBadgeId} label="Badge" />
          {error && <InlineAlert tone="danger">{error}</InlineAlert>}
          <SheetFooter>
            <Button onClick={submit} disabled={isPending || !badgeId}>
              {isPending ? "Assigning…" : "Assign"}
            </Button>
          </SheetFooter>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

function RevokeSheet({
  badge,
  onClose,
  userId,
  username,
}: {
  badge: BadgeAdmin["held"][number] | null;
  onClose: () => void;
  userId: string;
  username: string;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useFormError("The badge wasn't removed.");
  const [isPending, send] = useSend();

  const submit = () =>
    send(async () => {
      if (!badge) return;
      const result = await callAction(() => revokeBadgeAction({ badgeId: badge.id, userId, reason }));
      if (!result.ok) return setError(result.error);
      toast.success(result.message);
      setReason("");
      setError(null);
      onClose();
    });

  return (
    <Sheet open={badge !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-w-lg">
        <SheetHeader>
          <SheetTitle>
            Remove {badge?.name} from u/{username}?
          </SheetTitle>
        </SheetHeader>
        <SheetBody>
          <SheetDescription>
            They&apos;ll be told, with your reason.
            {badge?.verifiedEmail && " Their staff email can't be used to verify again; you'd have to re-assign them."}
          </SheetDescription>
          {badge?.verifiedEmail && (
            <p className="text-sm text-fg-muted">
              Verified with <span className="font-semibold text-fg">{badge.verifiedEmail}</span>
            </p>
          )}
          <Field id="revoke-reason" label="Reason" count={reason.length} max={BADGE_LIMITS.revokeReasonMax} error={error}>
            <Textarea
              id="revoke-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={BADGE_LIMITS.revokeReasonMax}
              rows={3}
            />
          </Field>
          <SheetFooter>
            <Button variant="danger" onClick={submit} disabled={isPending || !reason.trim()}>
              {isPending ? "Removing…" : "Remove badge"}
            </Button>
          </SheetFooter>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
