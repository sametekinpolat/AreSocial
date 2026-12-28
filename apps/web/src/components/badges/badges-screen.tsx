"use client";

import { useEffect, useState } from "react";
import { Archive, ArchiveRestore, Award, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ToggleChip } from "@/components/ui/toggle-chip";
import { toast } from "@/components/ui/toast";
import { BADGE_ICON_COMPONENTS, UserBadge } from "@/components/ui/user-badge";
import { BadgePicker } from "@/components/badges/badge-picker";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import {
  assignBadgeAction,
  createBadgeAction,
  deleteBadgeAction,
  findUsersForBadgesAction,
  setBadgeActiveAction,
  updateBadgeAction,
} from "@/actions/badges";
import { callAction } from "@/lib/call-action";
import type { ManagedBadge } from "@/lib/services/badges";
import {
  BADGE_CATEGORIES,
  BADGE_CATEGORY_LABELS,
  BADGE_COLORS,
  BADGE_ICONS,
  BADGE_LIMITS,
  type BadgeCategory,
  type BadgeColor,
  type BadgeIcon,
} from "@aresocial/shared/badges";

/**
 * Badges section of the global moderators' tools (#138): every badge with
 * its category, holders and state; create, edit, retire, delete, and
 * assign by username. Every action is checked and logged on the server.
 */
export function BadgesScreen({ badges }: { badges: ManagedBadge[] }) {
  const [editing, setEditing] = useState<ManagedBadge | "new" | null>(null);
  const [assigning, setAssigning] = useState(false);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:py-8">
      <PageHeader
        back={{ href: "/moderation", label: "Mod tools" }}
        title="Badges"
        description="Badges show who someone is. They never change what anyone can do."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setAssigning(true)}>
              <UserPlus /> Assign
            </Button>
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus /> New badge
            </Button>
          </div>
        }
      />

      {BADGE_CATEGORIES.map((category) => {
        const list = badges.filter((b) => b.category === category);
        return (
          <SectionCard key={category} title={BADGE_CATEGORY_LABELS[category]} icon={<Award />} className="mb-5">
            {list.length === 0 ? (
              <EmptyState icon={<Award />} title="No badges yet" />
            ) : (
              <ul className="-mx-2 divide-y divide-line">
                {list.map((b) => (
                  <BadgeRow key={b.id} badge={b} onEdit={() => setEditing(b)} />
                ))}
              </ul>
            )}
          </SectionCard>
        );
      })}

      <BadgeForm badge={editing} onClose={() => setEditing(null)} />
      <AssignByUsername
        open={assigning}
        onOpenChange={setAssigning}
        assignable={badges.filter((b) => b.active)}
      />
    </div>
  );
}

function BadgeRow({ badge, onEdit }: { badge: ManagedBadge; onEdit: () => void }) {
  const [isPending, send] = useSend();
  const run = (action: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    send(async () => {
      const result = await callAction(action);
      if (result.ok) toast.success(result.message ?? "Done.");
      else toast.error(result.error ?? "Something went wrong.");
    });

  return (
    <li className="flex flex-wrap items-center gap-3 px-2 py-3" aria-label={badge.name}>
      <UserBadge badge={badge} variant="full" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-fg-muted">{badge.description}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-fg-subtle">
          <span>
            {badge.holders} {badge.holders === 1 ? "holder" : "holders"}
          </span>
          {badge.isSystem && <Chip>System</Chip>}
          {!badge.active && <Chip tone="warning">Retired</Chip>}
        </p>
      </div>
      <div className="flex gap-1">
        <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Edit ${badge.name}`}>
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={isPending}
          onClick={() => run(() => setBadgeActiveAction(badge.id, !badge.active))}
          aria-label={badge.active ? `Retire ${badge.name}` : `Reactivate ${badge.name}`}
          title={badge.active ? "Retire: holders keep it, nobody new can get it" : "Reactivate"}
        >
          {badge.active ? <Archive /> : <ArchiveRestore />}
        </Button>
        {badge.canDelete && (
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={isPending}
            onClick={() => run(() => deleteBadgeAction(badge.id))}
            aria-label={`Delete ${badge.name}`}
          >
            <Trash2 />
          </Button>
        )}
      </div>
    </li>
  );
}

type Draft = { name: string; description: string; icon: BadgeIcon; color: BadgeColor; category: BadgeCategory; sortOrder: number };

const EMPTY: Draft = { name: "", description: "", icon: "star", color: "tint", category: "UNIVERSITY_STAFF", sortOrder: 0 };

function BadgeForm({ badge, onClose }: { badge: ManagedBadge | "new" | null; onClose: () => void }) {
  const isNew = badge === "new";
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useFormError("The badge wasn't saved.");
  const [isPending, send] = useSend();

  // Load the badge being edited, or a blank one, each time the sheet opens.
  const [openedFor, setOpenedFor] = useState<typeof badge>(null);
  if (badge !== openedFor) {
    setOpenedFor(badge);
    setError(null);
    setDraft(
      badge && badge !== "new"
        ? { name: badge.name, description: badge.description, icon: badge.icon, color: badge.color, category: badge.category as BadgeCategory, sortOrder: badge.sortOrder }
        : EMPTY
    );
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const submit = () =>
    send(async () => {
      const result = isNew
        ? await callAction(() => createBadgeAction(draft))
        : await callAction(() =>
            updateBadgeAction({ badgeId: (badge as ManagedBadge).id, name: draft.name, description: draft.description, icon: draft.icon, color: draft.color, sortOrder: draft.sortOrder })
          );
      if (!result.ok) return setError(result.error);
      toast.success(result.message);
      onClose();
    });

  return (
    <Sheet open={badge !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[90dvh] max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{isNew ? "New badge" : "Edit badge"}</SheetTitle>
          <SheetDescription>{isNew ? "The category can't be changed later." : "The category can't be changed."}</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4">
          <div className="flex justify-center">
            <UserBadge badge={{ ...draft, name: draft.name || "Badge name", description: draft.description || "What it means" }} variant="full" />
          </div>
          <Field id="badge-name" label="Name" count={draft.name.length} max={BADGE_LIMITS.nameMax}>
            <Input id="badge-name" value={draft.name} maxLength={BADGE_LIMITS.nameMax} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field id="badge-description" label="Description" count={draft.description.length} max={BADGE_LIMITS.descriptionMax}>
            <Textarea
              id="badge-description"
              rows={2}
              value={draft.description}
              maxLength={BADGE_LIMITS.descriptionMax}
              onChange={(e) => set("description", e.target.value)}
            />
          </Field>
          {isNew && (
            <div role="group" aria-label="Category" className="space-y-1.5">
              <p className="text-sm font-semibold">Category</p>
              <div className="flex flex-wrap gap-2">
                {BADGE_CATEGORIES.map((c) => (
                  <ToggleChip key={c} pressed={draft.category === c} onClick={() => set("category", c)}>
                    {BADGE_CATEGORY_LABELS[c]}
                  </ToggleChip>
                ))}
              </div>
            </div>
          )}
          <div role="group" aria-label="Icon" className="space-y-1.5">
            <p className="text-sm font-semibold">Icon</p>
            <div className="flex flex-wrap gap-2">
              {BADGE_ICONS.map((icon) => {
                const Icon = BADGE_ICON_COMPONENTS[icon];
                return (
                  <ToggleChip key={icon} pressed={draft.icon === icon} onClick={() => set("icon", icon)} aria-label={icon.replace("-", " ")}>
                    <Icon aria-hidden />
                  </ToggleChip>
                );
              })}
            </div>
          </div>
          <div role="group" aria-label="Colour" className="space-y-1.5">
            <p className="text-sm font-semibold">Colour</p>
            <div className="flex flex-wrap gap-2">
              {BADGE_COLORS.map((color) => (
                <ToggleChip key={color} pressed={draft.color === color} onClick={() => set("color", color)}>
                  {color}
                </ToggleChip>
              ))}
            </div>
          </div>
          <Field id="badge-order" label="Order" hint="Lower numbers come first.">
            <Input
              id="badge-order"
              type="number"
              min={0}
              max={BADGE_LIMITS.sortOrderMax}
              value={draft.sortOrder}
              onChange={(e) => set("sortOrder", Number(e.target.value) || 0)}
            />
          </Field>
          {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        </div>
        <SheetFooter>
          <Button onClick={submit} disabled={isPending}>
            {isPending ? "Saving…" : isNew ? "Create badge" : "Save"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

type FoundUser = { id: string; username: string | null; name: string | null; image: string | null };

function AssignByUsername({
  open,
  onOpenChange,
  assignable,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignable: ManagedBadge[];
}) {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<FoundUser[]>([]);
  const [user, setUser] = useState<FoundUser | null>(null);
  const [badgeId, setBadgeId] = useState<string | null>(null);
  const [error, setError] = useFormError("The badge wasn't assigned.");
  const [isPending, send] = useSend();

  useEffect(() => {
    if (user || query.trim().length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await callAction(() => findUsersForBadgesAction(query));
      if (cancelled) return;
      setUsers(result.ok ? result.data : []);
      setError(result.ok ? null : result.error);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, user, setError]);

  const reset = () => {
    setQuery("");
    setUsers([]);
    setUser(null);
    setBadgeId(null);
    setError(null);
  };
  const submit = () =>
    send(async () => {
      if (!user || !badgeId) return setError("Pick a user and a badge.");
      const result = await callAction(() => assignBadgeAction({ userId: user.id, badgeId }));
      if (!result.ok) return setError(result.error);
      toast.success(`${result.message} (u/${user.username})`);
      reset();
      onOpenChange(false);
    });

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <SheetContent side="bottom" className="mx-auto max-h-[90dvh] max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Assign a badge</SheetTitle>
          <SheetDescription>A university staff title replaces the person&apos;s current one.</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4">
          {user ? (
            <div className="flex items-center gap-3 rounded-control bg-surface-2 p-2">
              <Avatar name={user.username ?? "user"} src={user.image} size="sm" />
              <span className="flex-1 truncate font-semibold">u/{user.username}</span>
              <Button variant="ghost" size="sm" onClick={() => setUser(null)}>
                Change
              </Button>
            </div>
          ) : (
            <Field id="badge-user" label="Username">
              <Input
                id="badge-user"
                value={query}
                autoComplete="off"
                placeholder="u/username"
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (e.target.value.trim().length < 2) setUsers([]);
                }}
              />
            </Field>
          )}
          {!user && users.length > 0 && (
            <ul aria-label="Matching users" className="-mt-2 space-y-0.5">
              {users.map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => setUser(u)}
                    className="flex w-full items-center gap-3 rounded-control p-2 text-left text-sm font-semibold hover:bg-surface-2"
                  >
                    <Avatar name={u.username ?? "user"} src={u.image} size="xs" />
                    u/{u.username}
                    {u.name && <span className="truncate font-normal text-fg-muted">{u.name}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <BadgePicker badges={assignable} value={badgeId} onChange={setBadgeId} label="Badge" />
          {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        </div>
        <SheetFooter>
          <Button onClick={submit} disabled={isPending || !user || !badgeId}>
            {isPending ? "Assigning…" : "Assign"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
