"use client";

import { useState } from "react";
import { ArchiveRestore, ArrowDown, ArrowUp, Archive, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { FLAIR_LIMITS, type ManagedFlair } from "@aresocial/shared/validations/flair";
import {
  createFlairAction,
  deleteFlairAction,
  reorderFlairsAction,
  setFlairRequiredAction,
  updateFlairAction,
} from "@/actions/flairs";
import { FlairColorField } from "@/components/flairs/flair-color-field";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { ActionAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/ui/section-card";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/hooks/use-confirm";
import { useModAction } from "@/hooks/use-mod-action";
import { useMoveOrder } from "@/hooks/use-move-order";
import { isHexColor } from "@/lib/theme/community-theme";
import { cn } from "@/lib/utils";

/**
 * A community's post flairs (#320): add, rename, recolour, reorder, retire
 * and delete, and whether new posts need one. The list comes from the server
 * and refreshes after each change.
 */
export function FlairsEditor({
  communityId,
  flairs,
  required,
}: {
  communityId: string;
  flairs: ManagedFlair[];
  required: boolean;
}) {
  const { message, isPending: pending, run } = useModAction();
  const [editing, setEditing] = useState<string | null>(null);
  const { shown, move } = useMoveOrder(flairs, run);
  const { isArmed, confirm } = useConfirm();

  const full = flairs.length >= FLAIR_LIMITS.perCommunityMax;
  const hasActive = flairs.some((f) => f.active);

  const handleMove = (index: number, direction: -1 | 1) => move(index, direction, (ids) => reorderFlairsAction(communityId, ids));

  return (
    <div className="space-y-5">
      <SectionCard
        title="Post flairs"
        description="Labels like Question or Event. Authors pick one when they post, and readers can filter the feed by them."
        icon={<Tag />}
        action={
          <label className="flex items-center gap-2 text-sm font-semibold">
            Required
            <Switch
              checked={required}
              onCheckedChange={(next) => run(() => setFlairRequiredAction(communityId, next), "Flairs updated.")}
              disabled={pending || (!required && !hasActive)}
              aria-label="Require a flair on new posts"
            />
          </label>
        }
      >
        {full ? (
          <p className="text-sm text-fg-muted">
            This community has {FLAIR_LIMITS.perCommunityMax} flairs, the most it can have. Delete one you no longer use to add another.
          </p>
        ) : (
          <FlairForm
            idPrefix="new-flair"
            submitLabel="Add flair"
            submitIcon={<Plus />}
            disabled={pending}
            onSubmit={(input, reset) => run(() => createFlairAction(communityId, input), "Flair added.", reset)}
          />
        )}
        <ActionAlert message={message} className="mt-3" />
      </SectionCard>

      <div>
        <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">
          Flairs · {flairs.length}/{FLAIR_LIMITS.perCommunityMax}
        </h2>
        {shown.length === 0 ? (
          <EmptyState size="sm" icon={<Tag />} title="No flairs yet" description="Add the first one above." />
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
            {shown.map((flair, index) => (
              <li key={flair.id} className="p-3 sm:p-4">
                {editing === flair.id ? (
                  <FlairForm
                    idPrefix={`flair-${flair.id}`}
                    initial={flair}
                    submitLabel="Save"
                    disabled={pending}
                    onCancel={() => setEditing(null)}
                    onSubmit={(input) => run(() => updateFlairAction(communityId, flair.id, input), "Flair updated.", () => setEditing(null))}
                  />
                ) : (
                  <div className="flex items-center gap-3">
                    <div className={cn("flex min-w-0 flex-1 flex-wrap items-center gap-2", !flair.active && "opacity-60")}>
                      <Chip tone="tint" color={flair.colorHex} size="md">
                        {flair.name}
                      </Chip>
                      <span className="text-xs text-fg-subtle">
                        {flair.postCount === 1 ? "1 post" : `${flair.postCount} posts`}
                        {!flair.active && " · retired"}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button variant="ghost" size="icon-sm" onClick={() => handleMove(index, -1)} disabled={index === 0 || pending} aria-label={`Move "${flair.name}" up`}>
                        <ArrowUp />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleMove(index, 1)}
                        disabled={index === shown.length - 1 || pending}
                        aria-label={`Move "${flair.name}" down`}
                      >
                        <ArrowDown />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => setEditing(flair.id)} disabled={pending} aria-label={`Edit "${flair.name}"`}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => run(() => updateFlairAction(communityId, flair.id, { active: !flair.active }), "Flair updated.")}
                        disabled={pending}
                        aria-label={flair.active ? `Retire "${flair.name}"` : `Bring back "${flair.name}"`}
                        title={flair.active ? "Retire: stays on old posts, can't be picked" : "Bring back"}
                      >
                        {flair.active ? <Archive /> : <ArchiveRestore />}
                      </Button>
                      {flair.postCount === 0 && (
                        <Button
                          variant={isArmed(flair.id) ? "danger" : "ghost"}
                          size={isArmed(flair.id) ? "sm" : "icon-sm"}
                          onClick={() => confirm(flair.id) && run(() => deleteFlairAction(communityId, flair.id), "Flair deleted.")}
                          disabled={pending}
                          aria-label={isArmed(flair.id) ? `Confirm delete "${flair.name}"` : `Delete "${flair.name}"`}
                          className={cn(!isArmed(flair.id) && "text-fg-subtle hover:text-danger")}
                        >
                          <Trash2 />
                          {isArmed(flair.id) && "Delete?"}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

/** Name and colour of a new flair, or of one being edited. */
function FlairForm({
  idPrefix,
  initial,
  submitLabel,
  submitIcon,
  disabled,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial?: { name: string; colorHex: string | null };
  submitLabel: string;
  submitIcon?: React.ReactNode;
  disabled?: boolean;
  onSubmit: (input: { name: string; colorHex: string | null }, reset: () => void) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.colorHex ?? "");
  const colorOk = color.trim() === "" || isHexColor(color.trim());

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ name, colorHex: color.trim() || null }, () => {
          setName("");
          setColor("");
        });
      }}
    >
      <Field id={`${idPrefix}-name`} label="Name" count={name.length} max={FLAIR_LIMITS.nameMax}>
        <Input
          id={`${idPrefix}-name`}
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, FLAIR_LIMITS.nameMax))}
          placeholder="Question"
          disabled={disabled}
          required
        />
      </Field>
      <Field id={`${idPrefix}-color`} label="Colour">
        <FlairColorField id={`${idPrefix}-color`} value={color} onChange={setColor} disabled={disabled} />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-fg-subtle">Preview</span>
        <Chip tone="tint" color={isHexColor(color.trim()) ? color.trim() : null} size="md">
          {name.trim() || "Flair"}
        </Chip>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={disabled || !name.trim() || !colorOk} className="max-sm:flex-1">
          {submitIcon}
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={disabled}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
