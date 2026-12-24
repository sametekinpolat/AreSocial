"use client";

import { canReopenCommunity, closedLabel, COMMUNITY_CLOSURE, COMMUNITY_DELETION, governsForPlatform } from "@aresocial/shared/communities";
import { MOD_REASON_MAX } from "@aresocial/shared/moderation";
import { ACCOUNT_BEING_DELETED_LABEL } from "@aresocial/shared/validations/account-deletion";
import { toast } from "@/components/ui/toast";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Crown, DoorClosed, DoorOpen, ShieldPlus, Trash2, TriangleAlert, Users } from "lucide-react";
import {
  assignModeratorAction,
  closeCommunityAction,
  deleteCommunityAction,
  removeModeratorAction,
  reopenCommunityAction,
  transferOwnershipAction,
  updateModeratorPermissionsAction,
} from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { SwitchCard } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { HandleInput } from "@/components/ui/handle-input";
import { callAction } from "@/lib/call-action";
import { normalizeUsername } from "@/lib/username";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { SectionCard } from "@/components/ui/section-card";
import { ActionAlert, InlineAlert, type ActionMessage } from "@/components/ui/inline-alert";
import { displayName } from "@/lib/format";
import { useConfirm } from "@/hooks/use-confirm";
import { UserAvatar } from "./mod-ui";

type Perms = { canManageSettings: boolean; canManagePosts: boolean; canRestrictUsers: boolean };

export type Moderator = Perms & {
  userId: string;
  user: { id: string; username: string | null };
  /** Their account is waiting for deletion (#409). */
  isLeaving?: boolean;
};

type GovernanceTabProps = {
  community: { id: string; name: string; status: string; ownerId: string; closedByPlatform: boolean; platformCloseReason: string | null };
  moderators: Moderator[];
  ctx: {
    isGlobalModerator: boolean;
    isCommunityOwner: boolean;
    canGovernCommunity: boolean;
  };
};

const PERMS: { key: keyof Perms; label: string; hint: string }[] = [
  { key: "canManagePosts", label: "Posts", hint: "Pin, remove, events" },
  { key: "canRestrictUsers", label: "Members", hint: "Mute and ban" },
  { key: "canManageSettings", label: "Rules", hint: "Edit community rules" },
];

export function GovernanceTab({ community, moderators: initial, ctx }: GovernanceTabProps) {
  const router = useRouter();
  const [moderators, setModerators] = useState(initial);
  /** Null while open. */
  const [closure, setClosure] = useState(
    community.status === "ACTIVE" ? null : { byPlatform: community.closedByPlatform, reason: community.platformCloseReason }
  );
  const [message, setMessage] = useState<ActionMessage>(null);
  const [isPending, startTransition] = useTransition();
  const { isArmed, confirm } = useConfirm(4000);

  const [assignUsername, setAssignUsername] = useState("");
  const [assignPerms, setAssignPerms] = useState<Perms>({
    canManageSettings: false,
    canManagePosts: true,
    canRestrictUsers: false,
  });
  const [closeReason, setCloseReason] = useState("");
  const [newOwnerUsername, setNewOwnerUsername] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  if (!ctx.canGovernCommunity) {
    return (
      <p className="py-8 text-center text-sm text-fg-muted">
        Only the community owner and platform moderators can manage the team.
      </p>
    );
  }

  function run(action: () => Promise<{ error?: string; success?: string }>, onSuccess: () => void, fallback: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(action);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      onSuccess();
      toast.success(result.success ?? fallback);
    });
  }

  function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(() => assignModeratorAction(assignUsername, community.id, assignPerms));
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      const added = "moderator" in result ? result.moderator : undefined;
      if (added) {
        setModerators((prev) =>
          prev.some((m) => m.userId === added.userId)
            ? prev.map((m) => (m.userId === added.userId ? added : m))
            : [...prev, added]
        );
      }
      setAssignUsername("");
      toast.success(result.success ?? "Moderator added.");
    });
  }

  function handleRemoveMod(userId: string) {
    if (!confirm(`remove-${userId}`)) return;
    run(
      () => removeModeratorAction(userId, community.id),
      () => setModerators((prev) => prev.filter((m) => m.userId !== userId)),
      "Moderator removed."
    );
  }

  function handleUpdatePerms(userId: string, perms: Perms) {
    run(
      () => updateModeratorPermissionsAction(userId, community.id, perms),
      () => setModerators((prev) => prev.map((m) => (m.userId === userId ? { ...m, ...perms } : m))),
      "Permissions updated."
    );
  }

  function handleClose() {
    if (!confirm("close")) return;
    const reason = closeReason.trim();
    run(
      () => closeCommunityAction(community.id, reason || undefined),
      () => {
        setClosure({ byPlatform: forPlatform, reason: forPlatform ? reason : null });
        setCloseReason("");
      },
      "Community closed."
    );
  }

  function handleReopen() {
    run(() => reopenCommunityAction(community.id), () => setClosure(null), "Community reopened.");
  }

  function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!newOwnerUsername.trim() || !confirm("transfer")) return;
    run(
      () => transferOwnershipAction(community.id, newOwnerUsername),
      () => {
        setNewOwnerUsername("");
        // Permissions change for the viewer; re-read them from the server.
        router.refresh();
      },
      "Ownership transferred."
    );
  }

  function handleDelete() {
    if (deleteConfirmText !== community.name) return;
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(() => deleteCommunityAction(community.id));
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      router.push("/communities");
    });
  }

  const isClosed = closure !== null;
  // A global moderator closes for AreSocial, except in their own community (#408).
  const forPlatform = governsForPlatform(ctx);
  const closeReasonLabel = forPlatform ? COMMUNITY_CLOSURE.reasonLabel : "Reason for closing (optional)";

  return (
    <div className="space-y-5">
      <ActionAlert message={message} />

      {/* Team */}
      <SectionCard
        title="Moderator team"
        description="Choose what each moderator can do. The owner always has every permission."
        icon={<Users />}
      >
        {moderators.length === 0 ? (
          <p className="text-sm text-fg-muted">No moderators yet.</p>
        ) : (
          <ul className="space-y-3">
            {moderators.map((mod) => {
              const isOwner = mod.userId === community.ownerId;
              return (
                <li key={mod.userId} className="rounded-[1.1rem] border border-line p-3">
                  <div className="flex items-center gap-3">
                    <UserAvatar user={mod.user} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{displayName(mod.user, mod.userId)}</p>
                      {mod.isLeaving && <Chip>{ACCOUNT_BEING_DELETED_LABEL}</Chip>}
                    </div>
                    {isOwner ? (
                      <Chip tone="warning">
                        <Crown /> Owner
                      </Chip>
                    ) : (
                      <Button
                        size="sm"
                        variant={isArmed(`remove-${mod.userId}`) ? "danger" : "ghost"}
                        disabled={isPending}
                        onClick={() => handleRemoveMod(mod.userId)}
                        className={cn(!isArmed(`remove-${mod.userId}`) && "text-fg-muted hover:text-danger")}
                      >
                        {isArmed(`remove-${mod.userId}`) ? "Remove?" : "Remove"}
                      </Button>
                    )}
                  </div>
                  {!isOwner && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      {PERMS.map(({ key, label, hint }) => (
                        <SwitchCard
                          key={key}
                          label={label}
                          hint={hint}
                          checked={mod[key]}
                          disabled={isPending}
                          onCheckedChange={(v) =>
                            handleUpdatePerms(mod.userId, {
                              canManagePosts: mod.canManagePosts,
                              canRestrictUsers: mod.canRestrictUsers,
                              canManageSettings: mod.canManageSettings,
                              [key]: v,
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <form onSubmit={handleAssign} className="mt-4 space-y-3 border-t border-line pt-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <ShieldPlus className="size-4 text-tint-text" /> Add a moderator
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="assign-username" className="text-xs text-fg-muted">
              Username (they need to have joined c/{community.name})
            </Label>
            <HandleInput
              id="assign-username"
              value={assignUsername}
              onChange={(e) => setAssignUsername(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {PERMS.map(({ key, label, hint }) => (
              <SwitchCard
                key={key}
                label={label}
                hint={hint}
                checked={assignPerms[key]}
                onCheckedChange={(v) => setAssignPerms((p) => ({ ...p, [key]: v }))}
              />
            ))}
          </div>
          <Button type="submit" disabled={isPending || !assignUsername.trim()} className="max-sm:w-full">
            <ShieldPlus />
            {isPending ? "Adding…" : "Add moderator"}
          </Button>
        </form>
      </SectionCard>

      {/* Status — owner or platform moderator */}
      {(ctx.isCommunityOwner || ctx.isGlobalModerator) && (
        <SectionCard
          title="Community status"
          description="Closed communities stay readable, but nobody can post or join."
          icon={isClosed ? <DoorClosed /> : <DoorOpen />}
          action={<Chip tone={isClosed ? "danger" : "success"}>{closure ? closedLabel({ closedByPlatform: closure.byPlatform }) : "Open"}</Chip>}
        >
          <div className="space-y-4">
            {closure?.byPlatform && (
              <InlineAlert>
                {COMMUNITY_CLOSURE.byPlatform}
                {closure.reason && <> Reason: {closure.reason}</>}
              </InlineAlert>
            )}
            {closure && canReopenCommunity({ closedByPlatform: closure.byPlatform }, ctx) && (
              <Button disabled={isPending} onClick={handleReopen}>
                <DoorOpen /> Reopen community
              </Button>
            )}
            {(!closure || (forPlatform && !closure.byPlatform)) && (
              <div className="space-y-2">
                {forPlatform && (
                  <p className="text-sm text-fg-muted">{closure ? COMMUNITY_CLOSURE.ownerCanReopen : COMMUNITY_CLOSURE.effect}</p>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    aria-label={closeReasonLabel}
                    placeholder={closeReasonLabel}
                    maxLength={MOD_REASON_MAX}
                    value={closeReason}
                    onChange={(e) => setCloseReason(e.target.value)}
                    className="sm:flex-1"
                  />
                  <Button
                    variant={isArmed("close") ? "danger" : "outline"}
                    disabled={isPending || (forPlatform && !closeReason.trim())}
                    onClick={handleClose}
                    className="shrink-0"
                  >
                    <DoorClosed /> {isArmed("close") ? "Tap again to close" : closure ? "Close for AreSocial" : "Close community"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </SectionCard>
      )}

      {/* Danger zone — owner only */}
      {ctx.isCommunityOwner && (
        <SectionCard
          tone="danger"
          title="Danger zone"
          description="Only the owner can do these."
          icon={<TriangleAlert />}
        >
          <form onSubmit={handleTransfer} className="space-y-2">
            <p className="text-sm font-semibold">Transfer ownership</p>
            <p className="text-sm text-fg-muted">
              Hand c/{community.name} to another member. They get every permission, and you lose owner-only powers like
              deleting the community.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <HandleInput
                aria-label="New owner's username"
                value={newOwnerUsername}
                onChange={(e) => setNewOwnerUsername(e.target.value)}
                className="sm:flex-1"
              />
              <Button
                type="submit"
                variant={isArmed("transfer") ? "danger" : "outline"}
                disabled={isPending || !newOwnerUsername.trim()}
                className="shrink-0"
              >
                <Crown />
                {isArmed("transfer") ? `Tap again to give it to u/${normalizeUsername(newOwnerUsername)}` : "Transfer"}
              </Button>
            </div>
          </form>

          <div className="mt-5 space-y-2 border-t border-danger/25 pt-5">
            <p className="text-sm font-semibold text-danger">Delete community</p>
            <p className="text-sm text-fg-muted">
              {COMMUNITY_DELETION.effect} {COMMUNITY_DELETION.undo}
            </p>
            {!isClosed && <p className="text-sm text-fg-muted">{COMMUNITY_DELETION.alternative}</p>}
            <p className="text-sm text-fg-muted">
              Type{" "}
              <span className="font-mono font-semibold text-fg">{community.name}</span> to confirm.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                aria-label={`Type ${community.name} to confirm`}
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={community.name}
                autoComplete="off"
                autoCapitalize="none"
                className="sm:flex-1"
              />
              <Button
                variant="danger"
                disabled={isPending || deleteConfirmText !== community.name}
                onClick={handleDelete}
                className="shrink-0"
              >
                <Trash2 />
                {isPending ? "Deleting…" : "Delete community"}
              </Button>
            </div>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
