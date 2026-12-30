"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { addRuleAction, reorderRulesAction } from "@/actions/communities";
import { deleteRuleAction, updateRuleAction } from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SectionCard } from "@/components/ui/section-card";
import { ActionAlert, InlineAlert } from "@/components/ui/inline-alert";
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

type RuleDraft = { title: string; description: string };

const EMPTY_DRAFT: RuleDraft = { title: "", description: "" };

const { titleMax, descriptionMax, perCommunityMax } = RULE_LIMITS;

/**
 * Add, edit, reorder and (optionally) delete community rules. Used by the settings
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
  const [newRule, setNewRule] = useState(EMPTY_DRAFT);
  // Kept here, so the text outlives its row when someone else deletes the rule.
  const [editing, setEditing] = useState<(RuleDraft & { id: string }) | null>(null);
  /** The rule whose form closed last: its edit button takes the focus when it's back. */
  const [closedId, setClosedId] = useState<string | null>(null);
  const adding = useModAction();
  const saving = useModAction();
  const changing = useModAction();
  const isPending = adding.isPending || saving.isPending || changing.isPending;
  const { shown, move } = useMoveOrder(rules, changing.run);
  const { isArmed, confirm } = useConfirm();
  const editingDeleted = editing !== null && !rules.some((rule) => rule.id === editing.id);
  const full = rules.length >= perCommunityMax;

  function handleAdd() {
    const fd = new FormData();
    fd.set("communityId", community.id);
    fd.set("communityName", community.name);
    fd.set("title", newRule.title);
    fd.set("description", newRule.description);
    adding.run(() => addRuleAction(fd), "Rule added.", () => setNewRule(EMPTY_DRAFT));
  }

  function openEdit(rule: EditableRule) {
    saving.clearMessage();
    setEditing({ id: rule.id, title: rule.title, description: rule.description ?? "" });
  }

  function closeEdit() {
    setClosedId(editing?.id ?? null);
    setEditing(null);
  }

  function handleSave() {
    if (!editing) return;
    const { id, title, description } = editing;
    saving.run(() => updateRuleAction(id, community.id, { title, description }), "Rule updated.", closeEdit);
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
          <RuleForm idPrefix="rule" draft={newRule} onChange={setNewRule} onSubmit={handleAdd} disabled={isPending}>
            <Button type="submit" disabled={isPending || !newRule.title.trim()} className="self-start max-sm:w-full">
              <Plus />
              {adding.isPending ? "Adding…" : "Add rule"}
            </Button>
          </RuleForm>
        )}
        <ActionAlert message={adding.message} className="mt-3" />
      </SectionCard>

      <div>
        <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">
          Current rules · {rules.length}/{perCommunityMax}
        </h2>
        <ActionAlert message={changing.message} className="mb-2" />
        {editing && editingDeleted && (
          <SectionCard title="Edit rule" className="mb-2">
            <RuleForm idPrefix="deleted-rule" draft={editing} onChange={() => {}} onSubmit={() => {}} readOnly autoFocus>
              <InlineAlert tone="danger">
                This rule was deleted while you were editing it, so your changes weren&apos;t saved. Copy your text if you still need it.
              </InlineAlert>
              <Button type="button" variant="outline" onClick={closeEdit} className="self-start max-sm:w-full">
                Close
              </Button>
            </RuleForm>
          </SectionCard>
        )}
        {rules.length === 0 ? (
          <EmptyState size="sm" icon={<ListChecks />} title="No rules yet" description="Add the first one above." />
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
            {shown.map((rule, index) => (
              <li key={rule.id} className="p-3 sm:p-4">
                {editing?.id === rule.id ? (
                  <RuleForm
                    idPrefix={`rule-${rule.id}`}
                    draft={editing}
                    onChange={(draft) => setEditing({ ...draft, id: rule.id })}
                    onSubmit={handleSave}
                    disabled={isPending}
                    autoFocus
                  >
                    <ActionAlert message={saving.message} />
                    <div className="flex gap-2">
                      <Button type="submit" disabled={isPending || !editing.title.trim()} className="max-sm:flex-1">
                        {saving.isPending ? "Saving…" : "Save rule"}
                      </Button>
                      <Button type="button" variant="ghost" onClick={closeEdit} disabled={isPending}>
                        Cancel
                      </Button>
                    </div>
                  </RuleForm>
                ) : (
                  <div className="flex items-start gap-3">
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
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(rule)}
                        disabled={isPending || editing !== null}
                        autoFocus={closedId === rule.id}
                        aria-label={`Edit "${rule.title}"`}
                      >
                        <Pencil />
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

/** The fields of a new rule, or of one being edited, with their buttons as children. */
function RuleForm({
  idPrefix,
  draft,
  onChange,
  onSubmit,
  disabled,
  readOnly,
  autoFocus,
  children,
}: {
  idPrefix: string;
  draft: RuleDraft;
  onChange: (draft: RuleDraft) => void;
  onSubmit: () => void;
  disabled?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  children: React.ReactNode;
}) {
  const { title, description } = draft;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex flex-col gap-3"
    >
      <Field id={`${idPrefix}-title`} label="Title" count={title.length} max={titleMax}>
        <Input
          id={`${idPrefix}-title`}
          value={title}
          onChange={(e) => onChange({ title: e.target.value.slice(0, titleMax), description })}
          placeholder="Be kind to each other"
          disabled={disabled}
          readOnly={readOnly}
          autoFocus={autoFocus}
          required
        />
      </Field>
      <Field id={`${idPrefix}-description`} label="Description" optional count={description.length} max={descriptionMax}>
        <Textarea
          id={`${idPrefix}-description`}
          value={description}
          onChange={(e) => onChange({ title, description: e.target.value.slice(0, descriptionMax) })}
          placeholder="What counts, and what happens if it's broken"
          disabled={disabled}
          readOnly={readOnly}
          className="min-h-20"
        />
      </Field>
      {children}
    </form>
  );
}
