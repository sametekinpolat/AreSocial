"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ListChecks, Plus, Trash2 } from "lucide-react";
import { addRuleAction, reorderRulesAction } from "@/actions/communities";
import { deleteRuleAction } from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SectionCard } from "@/components/ui/section-card";
import { ActionAlert } from "@/components/ui/inline-alert";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/hooks/use-confirm";
import { useMoveOrder } from "@/hooks/use-move-order";
import { useModAction } from "@/hooks/use-mod-action";
import { cn } from "@/lib/utils";
import { RULE_LIMITS } from "@aresocial/shared/validations/community";

export type EditableRule = {
  id: string;
  title: string;
  description: string | null;
  displayOrder: number;
};

const { titleMax, descriptionMax, perCommunityMax } = RULE_LIMITS;

/**
 * Add, reorder and (optionally) delete community rules. Used by the settings
 * page and the moderation panel's Settings tab. The list comes from the
 * server and refreshes after each change (#381).
 */
export function RulesEditor({
  community,
  rules,
  allowDelete = true,
}: {
  community: { id: string; name: string };
  rules: EditableRule[];
  allowDelete?: boolean;
}) {
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const adding = useModAction();
  const changing = useModAction();
  const isPending = adding.isPending || changing.isPending;
  const { shown, move } = useMoveOrder(rules, changing.run);
  const { isArmed, confirm } = useConfirm();
  const full = rules.length >= perCommunityMax;

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("communityId", community.id);
    fd.set("communityName", community.name);
    fd.set("title", newTitle);
    fd.set("description", newDescription);
    adding.run(() => addRuleAction(fd), "Rule added.", () => {
      setNewTitle("");
      setNewDescription("");
    });
  }

  const handleMove = (index: number, direction: -1 | 1) =>
    move(index, direction, (ids) => reorderRulesAction(ids, community.id, community.name));

  function handleDelete(ruleId: string) {
    if (!confirm(ruleId)) return;
    changing.run(() => deleteRuleAction(ruleId, community.id), "Rule deleted.");
  }

  return (
    <div className="space-y-5">
      <SectionCard
        title="Add a rule"
        description="Rules show on the community page and can be picked when someone reports a post."
        icon={<Plus />}
      >
        {full ? (
          <p className="text-sm text-fg-muted">
            This community has {rules.length} rules, and it can have up to {perCommunityMax}. Delete one you no longer need to add another.
          </p>
        ) : (
          <form onSubmit={handleAdd} className="flex flex-col gap-3">
            <Field id="rule-title" label="Title" count={newTitle.length} max={titleMax}>
              <Input
                id="rule-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value.slice(0, titleMax))}
                placeholder="Be kind to each other"
                disabled={isPending}
                required
              />
            </Field>
            <Field id="rule-description" label="Details" optional count={newDescription.length} max={descriptionMax}>
              <Textarea
                id="rule-description"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value.slice(0, descriptionMax))}
                placeholder="What counts, and what happens if it's broken"
                disabled={isPending}
                className="min-h-20"
              />
            </Field>
            <Button type="submit" disabled={isPending || !newTitle.trim()} className="self-start max-sm:w-full">
              <Plus />
              {adding.isPending ? "Adding…" : "Add rule"}
            </Button>
          </form>
        )}
        <ActionAlert message={adding.message} className="mt-3" />
      </SectionCard>

      <div>
        <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">
          Current rules · {rules.length}/{perCommunityMax}
        </h2>
        <ActionAlert message={changing.message} className="mb-2" />
        {rules.length === 0 ? (
          <EmptyState size="sm" icon={<ListChecks />} title="No rules yet" description="Add the first one above." />
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
            {shown.map((rule, index) => (
              <li key={rule.id} className="flex items-start gap-3 p-3 sm:p-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-tint-soft font-display text-sm font-bold text-tint-text">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 pt-1">
                  <p className="font-semibold leading-snug">{rule.title}</p>
                  {rule.description && <p className="mt-1 text-sm text-fg-muted">{rule.description}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleMove(index, -1)}
                    disabled={index === 0 || isPending}
                    aria-label={`Move "${rule.title}" up`}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleMove(index, 1)}
                    disabled={index === shown.length - 1 || isPending}
                    aria-label={`Move "${rule.title}" down`}
                  >
                    <ArrowDown />
                  </Button>
                  {allowDelete && (
                    <Button
                      variant={isArmed(rule.id) ? "danger" : "ghost"}
                      size={isArmed(rule.id) ? "sm" : "icon-sm"}
                      onClick={() => handleDelete(rule.id)}
                      disabled={isPending}
                      aria-label={isArmed(rule.id) ? `Confirm delete "${rule.title}"` : `Delete "${rule.title}"`}
                      className={cn(!isArmed(rule.id) && "text-fg-subtle hover:text-danger")}
                    >
                      <Trash2 />
                      {isArmed(rule.id) && "Delete?"}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
