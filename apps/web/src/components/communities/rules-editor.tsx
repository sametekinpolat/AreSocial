"use client";

import { toast } from "@/components/ui/toast";
import { useState } from "react";
import { ArrowDown, ArrowUp, ListChecks, Plus, Trash2 } from "lucide-react";
import { addRuleAction, reorderRulesAction } from "@/actions/communities";
import { deleteRuleAction } from "@/actions/moderation";
import { callAction } from "@/lib/call-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SectionCard } from "@/components/ui/section-card";
import { ActionAlert } from "@/components/ui/inline-alert";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/hooks/use-confirm";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { cn } from "@/lib/utils";
import { RULE_LIMITS } from "@aresocial/shared/validations/community";

export type EditableRule = {
  id: string;
  title: string;
  description: string | null;
  displayOrder: number;
};

const { titleMax, descriptionMax } = RULE_LIMITS;

/**
 * Add, reorder and (optionally) delete community rules. Used by the settings
 * page and the moderation panel's Settings tab.
 */
export function RulesEditor({
  community,
  rules: initialRules,
  allowDelete = true,
}: {
  community: { id: string; name: string };
  rules: EditableRule[];
  allowDelete?: boolean;
}) {
  const [rules, setRules] = useState(initialRules);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [message, setMessage] = useFormMessage("The rules weren't changed.");
  const [isAddPending, sendAdd] = useSend();
  const [isReorderPending, sendReorder] = useSend();
  const [isDeletePending, sendDelete] = useSend();
  const { isArmed, confirm } = useConfirm();

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const fd = new FormData();
    fd.set("communityId", community.id);
    fd.set("communityName", community.name);
    fd.set("title", newTitle);
    fd.set("description", newDescription);
    sendAdd(async () => {
      const result = await callAction(() => addRuleAction(fd));
      if ("requestFailed" in result) return setMessage({ type: "error", text: result.error });
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      toast.success(result.success ?? "Rule added.");
      setNewTitle("");
      setNewDescription("");
    });
  }

  function move(index: number, direction: -1 | 1) {
    const swap = index + direction;
    if (swap < 0 || swap >= rules.length) return;
    const previous = rules;
    const updated = [...rules];
    [updated[index], updated[swap]] = [updated[swap], updated[index]];
    setRules(updated);
    sendReorder(async () => {
      const result = await callAction(() => reorderRulesAction(updated.map((r) => r.id), community.id, community.name));
      if (result.error) {
        setRules(previous);
        setMessage({ type: "error", text: result.error });
      }
    });
  }

  function handleDelete(ruleId: string) {
    if (!confirm(ruleId)) return;
    setMessage(null);
    sendDelete(async () => {
      const result = await callAction(() => deleteRuleAction(ruleId, community.id));
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setRules((prev) => prev.filter((r) => r.id !== ruleId));
      toast.success("Rule deleted.");
    });
  }

  return (
    <div className="space-y-5">
      <SectionCard
        title="Add a rule"
        description="Rules show on the community page and can be picked when someone reports a post."
        icon={<Plus />}
      >
        <form onSubmit={handleAdd} className="flex flex-col gap-3">
          <Field id="rule-title" label="Title" count={newTitle.length} max={titleMax}>
            <Input
              id="rule-title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value.slice(0, titleMax))}
              placeholder="Be kind to each other"
              disabled={isAddPending}
              required
            />
          </Field>
          <Field id="rule-description" label="Details" optional count={newDescription.length} max={descriptionMax}>
            <Textarea
              id="rule-description"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value.slice(0, descriptionMax))}
              placeholder="What counts, and what happens if it's broken"
              disabled={isAddPending}
              className="min-h-20"
            />
          </Field>
          <ActionAlert message={message} />
          <Button type="submit" disabled={isAddPending || !newTitle.trim()} className="self-start max-sm:w-full">
            <Plus />
            {isAddPending ? "Adding…" : "Add rule"}
          </Button>
        </form>
      </SectionCard>

      <div>
        <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">
          Current rules · {rules.length}
        </h2>
        {rules.length === 0 ? (
          <EmptyState size="sm" icon={<ListChecks />} title="No rules yet" description="Add the first one above." />
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
            {rules.map((rule, index) => (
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
                    onClick={() => move(index, -1)}
                    disabled={index === 0 || isReorderPending}
                    aria-label={`Move "${rule.title}" up`}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => move(index, 1)}
                    disabled={index === rules.length - 1 || isReorderPending}
                    aria-label={`Move "${rule.title}" down`}
                  >
                    <ArrowDown />
                  </Button>
                  {allowDelete && (
                    <Button
                      variant={isArmed(rule.id) ? "danger" : "ghost"}
                      size={isArmed(rule.id) ? "sm" : "icon-sm"}
                      onClick={() => handleDelete(rule.id)}
                      disabled={isDeletePending}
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
