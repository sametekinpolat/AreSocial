"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Flag, Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { RetryAlert } from "@/components/ui/retry-alert";
import { SkeletonText } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ToggleChip } from "@/components/ui/toggle-chip";
import { toast } from "@/components/ui/toast";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { getReportOptionsAction, reportAction } from "@/actions/reports";
import {
  COMMUNITY_RULE,
  REPORT_CATEGORIES,
  REPORT_CATEGORY_KEYS,
  type CategoryDefinition,
  type ReportCategoryKey,
} from "@aresocial/shared/reports/categories";
import type { ReportOptions, ReportTarget } from "@/lib/services/reports";
import { REPORT_LIMITS } from "@aresocial/shared/validations/report";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/utils";

const TITLE = { post: "Report post", comment: "Report comment", user: "Report user", message: "Report message" } as const;

type Choice = typeof COMMUNITY_RULE | ReportCategoryKey;

/**
 * Report a post, comment, user or message (#113), in two steps: what's wrong, then
 * the details. "Breaks c/name rules" goes to that community's moderators;
 * the site-wide categories also reach the global moderators.
 */
export function ReportSheet({
  open,
  onOpenChange,
  target,
  subject,
  note,
  onCloseAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: ReportTarget;
  /** Shown in the description, e.g. "u/ada" or "this post". */
  subject: string;
  /** Something to know before reporting, above the form. */
  note?: string;
  /** Where focus goes after closing. */
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const isDesktop = useMediaQuery("(min-width: 768px)");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isDesktop ? "right" : "bottom"}
        className="overflow-y-auto sm:max-w-md"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SheetHeader>
          <SheetTitle>{TITLE[target.kind]}</SheetTitle>
          <SheetDescription>
            What&apos;s wrong with {subject}? Moderators see who sent a report;{" "}
            {target.kind === "user" ? "the user" : "the author"} never does.
          </SheetDescription>
        </SheetHeader>
        {note && (
          <div className="px-4">
            <InlineAlert tone="info">{note}</InlineAlert>
          </div>
        )}
        {/* Mounted only while open, so every opening starts from step one. */}
        {open && <ReportForm target={target} onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function ReportForm({ target, onDone }: { target: ReportTarget; onDone: () => void }) {
  const [options, setOptions] = useState<ReportOptions | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [choice, setChoice] = useState<Choice | null>(null);

  // The target is fixed while the sheet is open.
  const targetKey = JSON.stringify(target);
  useEffect(() => {
    let cancelled = false;
    callAction(() => getReportOptionsAction(JSON.parse(targetKey) as ReportTarget)).then((result) => {
      if (cancelled) return;
      if ("error" in result) setLoadError(result.error);
      else setOptions(result);
    });
    return () => {
      cancelled = true;
    };
  }, [targetKey, attempt]);

  if (loadError) {
    return (
      <div className="px-4 pb-6">
        <RetryAlert
          onRetry={() => {
            setLoadError(null);
            setAttempt((n) => n + 1);
          }}
        >
          {loadError}
        </RetryAlert>
      </div>
    );
  }
  if (!options) {
    return (
      <div className="px-4 pb-6">
        <SkeletonText lines={5} />
      </div>
    );
  }
  if (!choice) return <ChoiceStep community={options.community} onChoose={setChoice} />;
  return (
    <DetailsStep
      target={target}
      choice={choice}
      community={options.community}
      onBack={() => setChoice(null)}
      onDone={onDone}
    />
  );
}

/** One tappable row: title, a line of description, a chevron. */
function OptionRow({
  title,
  description,
  icon,
  onClick,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-surface-2"
      >
        {icon}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{title}</span>
          <span className="block text-xs text-fg-subtle">{description}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-fg-subtle" />
      </button>
    </li>
  );
}

function ChoiceStep({ community, onChoose }: { community: ReportOptions["community"]; onChoose: (c: Choice) => void }) {
  return (
    <div className="px-4 pb-6">
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {community && (
          <OptionRow
            title={`Breaks c/${community.name} rules`}
            description="Goes to this community's moderators."
            icon={<Users className="size-4 shrink-0 text-tint-text" />}
            onClick={() => onChoose(COMMUNITY_RULE)}
          />
        )}
        {REPORT_CATEGORY_KEYS.map((key) => (
          <OptionRow
            key={key}
            title={REPORT_CATEGORIES[key].label}
            description={REPORT_CATEGORIES[key].description}
            onClick={() => onChoose(key)}
          />
        ))}
      </ul>
    </div>
  );
}

function DetailsStep({
  target,
  choice,
  community,
  onBack,
  onDone,
}: {
  target: ReportTarget;
  choice: Choice;
  community: ReportOptions["community"];
  onBack: () => void;
  onDone: () => void;
}) {
  const [ruleId, setRuleId] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useFormError("Your report wasn't sent.");
  const [isPending, send] = useSend();

  const isRule = choice === COMMUNITY_RULE;
  const definition: CategoryDefinition | null = isRule ? null : REPORT_CATEGORIES[choice];
  const followUp = definition?.followUp;
  const noteRequired = !!definition?.requiresNote;
  const canSubmit =
    !isPending && (isRule ? !!ruleId : !followUp || !!detail) && (!noteRequired || note.trim().length > 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    send(async () => {
      const result = await callAction(() =>
        reportAction(target, {
          category: choice,
          ruleId: isRule ? ruleId : null,
          detail: isRule ? null : detail,
          note: note.trim() || null,
        })
      );
      if ("error" in result) {
        setError(result.error);
        return;
      }
      toast.success(result.duplicate ? "Already reported" : "Report sent", { description: result.success });
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5 px-4 pb-6">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon-sm" onClick={onBack} aria-label="Back" disabled={isPending}>
          <ArrowLeft />
        </Button>
        <p className="font-semibold">{isRule ? `Breaks c/${community?.name} rules` : definition!.label}</p>
      </div>

      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      {definition?.notice && <InlineAlert tone="info">{definition.notice}</InlineAlert>}

      {isRule && community && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Which rule does it break?</legend>
          <RadioGroup aria-label="Rule" value={ruleId} onValueChange={setRuleId} className="grid gap-2">
            {community.rules.map((rule) => {
              const checked = rule.id === ruleId;
              return (
                <RadioGroupItem
                  key={rule.id}
                  value={rule.id}
                  className={cn(
                    "block w-full rounded-control border px-3 py-2.5 text-left transition-colors",
                    checked ? "border-tint bg-surface ring-2 ring-tint-line" : "border-line bg-surface hover:border-line-strong"
                  )}
                >
                  <span className="block text-sm font-semibold">{rule.title}</span>
                  {rule.description && <span className="block text-xs text-fg-subtle">{rule.description}</span>}
                </RadioGroupItem>
              );
            })}
          </RadioGroup>
        </fieldset>
      )}

      {followUp && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">{followUp.question}</legend>
          <div className="flex flex-wrap gap-2">
            {followUp.options.map((option) => (
              <ToggleChip key={option.value} pressed={detail === option.value} onClick={() => setDetail(option.value)}>
                {option.label}
              </ToggleChip>
            ))}
          </div>
        </fieldset>
      )}

      <Field
        id="report-note"
        label={noteRequired ? "What's wrong?" : "Anything to add?"}
        optional={!noteRequired}
        count={note.length}
        max={REPORT_LIMITS.noteMax}
      >
        <Textarea
          id="report-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={REPORT_LIMITS.noteMax}
          placeholder={noteRequired ? "Describe the problem" : "Context that helps the moderators decide"}
          required={noteRequired}
          className="min-h-24"
        />
      </Field>

      <Button type="submit" variant="danger" size="md" disabled={!canSubmit} className="w-full">
        {isPending ? (
          <>
            <Loader2 className="animate-spin" /> Sending…
          </>
        ) : (
          <>
            <Flag /> Send report
          </>
        )}
      </Button>
    </form>
  );
}
