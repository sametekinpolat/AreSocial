"use client";

import { HandleInput } from "@/components/ui/handle-input";
import { callAction } from "@/lib/call-action";
import { normalizeUsername } from "@/lib/username";
import { toast } from "@/components/ui/toast";
import { useState, useTransition } from "react";
import { Ban, MicOff, ShieldCheck, Undo2 } from "lucide-react";
import { banUserAction, muteUserAction, revokeRestrictionAction } from "@/actions/moderation";
import { MOD_REASON_MAX, reasonLabel } from "@aresocial/shared/moderation";
import { RESTRICTION_EFFECTS } from "@aresocial/shared/restrictions";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleChip } from "@/components/ui/toggle-chip";
import { MetaDot, ItemMeta, Item, ItemList, Quote } from "@/components/ui/item-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SectionCard } from "@/components/ui/section-card";
import { ActionAlert, type ActionMessage } from "@/components/ui/inline-alert";
import { EmptyState } from "@/components/ui/empty-state";
import { displayName, formatShortDate } from "@/lib/format";
import { NoPermission, UserAvatar } from "./mod-ui";

type Restriction = {
  id: string;
  type: string;
  reason: string | null;
  expiresAt: Date | null;
  createdAt: Date;
  user: { id: string; username: string | null };
  moderator: { id: string; username: string | null };
};

type RestrictionsTabProps = {
  communityId: string;
  restrictions: Restriction[];
  canRestrictUsers: boolean;
};

type Kind = "BAN" | "MUTE";

const MUTE_DURATIONS = [
  { days: 1, label: "1 day" },
  { days: 3, label: "3 days" },
  { days: 7, label: "1 week" },
  { days: 30, label: "30 days" },
  { days: 0, label: "Until lifted" },
] as const;

/** The list is the page's own data: every action here refreshes it, so there is no copy to keep in step. */
export function RestrictionsTab({ communityId, restrictions, canRestrictUsers }: RestrictionsTabProps) {
  const [filter, setFilter] = useState<Kind>("BAN");
  const [message, setMessage] = useState<ActionMessage>(null);
  const [isPending, startTransition] = useTransition();

  const [kind, setKind] = useState<Kind>("MUTE");
  const [username, setUsername] = useState("");
  const [reason, setReason] = useState("");
  const [muteDays, setMuteDays] = useState<number>(1);

  if (!canRestrictUsers) return <NoPermission what="bans and mutes" />;

  const displayed = restrictions.filter((r) => r.type === filter);

  function handleRevoke(restrictionId: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(() => revokeRestrictionAction(restrictionId, communityId));
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      toast.success(result.success ?? "Restriction lifted.");
    });
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const target = normalizeUsername(username);
    if (!target) return;
    setMessage(null);
    const expiresAt = muteDays > 0 ? new Date(Date.now() + muteDays * 86_400_000).toISOString() : undefined;

    startTransition(async () => {
      const result = await callAction(() =>
        kind === "BAN"
          ? banUserAction(target, communityId, reason.trim() || undefined)
          : muteUserAction(target, communityId, reason.trim() || undefined, expiresAt)
      );
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      toast.success(result.success ?? (kind === "BAN" ? "User banned." : "User muted."));
      setFilter(kind);
      setUsername("");
      setReason("");
    });
  }

  return (
    <div className="space-y-5">
      <SectionCard
        title="Restrict a member"
        description={RESTRICTION_EFFECTS[kind]}
        icon={kind === "BAN" ? <Ban /> : <MicOff />}
      >
        <form onSubmit={handleAdd} className="flex flex-col gap-3">
          <SegmentedControl
            aria-label="Restriction type"
            value={kind}
            onChange={setKind}
            options={[
              { value: "MUTE", label: "Mute", icon: MicOff },
              { value: "BAN", label: "Ban", icon: Ban },
            ]}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="restrict-username">Username</Label>
              <HandleInput id="restrict-username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="restrict-reason">{reasonLabel(kind === "BAN")}</Label>
              <Input
                id="restrict-reason"
                value={reason}
                required={kind === "BAN"}
                maxLength={MOD_REASON_MAX}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Repeated rule violations"
              />
            </div>
          </div>
          {kind === "MUTE" && (
            <fieldset className="space-y-1.5">
              <legend className="mb-1.5 text-sm font-semibold">Mute for</legend>
              <div className="flex flex-wrap gap-2">
                {MUTE_DURATIONS.map((d) => (
                  <ToggleChip key={d.days} pressed={muteDays === d.days} onClick={() => setMuteDays(d.days)}>
                    {d.label}
                  </ToggleChip>
                ))}
              </div>
            </fieldset>
          )}
          <ActionAlert message={message} />
          <Button
            type="submit"
            variant={kind === "BAN" ? "danger" : "primary"}
            disabled={isPending || !username.trim() || (kind === "BAN" && !reason.trim())}
            className="self-start max-sm:w-full"
          >
            {isPending ? "Saving…" : kind === "BAN" ? "Ban member" : "Mute member"}
          </Button>
        </form>
      </SectionCard>

      <div className="space-y-3">
        <SegmentedControl
          aria-label="Active restrictions"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "BAN", label: "Bans", count: restrictions.filter((r) => r.type === "BAN").length },
            { value: "MUTE", label: "Mutes", count: restrictions.filter((r) => r.type === "MUTE").length },
          ]}
        />
        {displayed.length === 0 ? (
          <EmptyState size="sm" icon={<ShieldCheck />} title={`No active ${filter === "BAN" ? "bans" : "mutes"}`} />
        ) : (
          <ItemList>
            {displayed.map((r) => (
              <Item
                key={r.id}
                leading={<UserAvatar user={r.user} />}
                actions={
                  <Button size="sm" variant="outline" disabled={isPending} onClick={() => handleRevoke(r.id)} className="max-sm:w-full">
                    <Undo2 />
                    {r.type === "BAN" ? "Unban" : "Unmute"}
                  </Button>
                }
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-semibold">{displayName(r.user, r.user.id)}</p>
                  {r.type === "BAN" ? (
                    <Chip tone="danger">Banned</Chip>
                  ) : (
                    <Chip tone="warning">{r.expiresAt ? `Muted until ${formatShortDate(r.expiresAt)}` : "Muted"}</Chip>
                  )}
                </div>
                {r.reason && <Quote>{r.reason}</Quote>}
                <ItemMeta>
                  <span>by {displayName(r.moderator, "mod")}</span>
                  <MetaDot />
                  <span>{formatShortDate(r.createdAt)}</span>
                </ItemMeta>
              </Item>
            ))}
          </ItemList>
        )}
      </div>
    </div>
  );
}
