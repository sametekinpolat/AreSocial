import { ChevronDown, ScrollText } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";

export type CommunityRule = { id: string; title: string; description: string | null };

/** Numbered, expandable rule list. Renders nothing when there are no rules. */
export function CommunityRulesCard({ rules, className }: { rules: CommunityRule[]; className?: string }) {
  if (rules.length === 0) return null;
  return (
    <SectionCard title="Rules" icon={<ScrollText />} className={className}>
      <ol className="-mx-2 space-y-1">
        {rules.map((rule, index) => (
          <li key={rule.id}>
            <details className="group rounded-[0.9rem] open:bg-surface-2">
              <summary className="flex cursor-pointer list-none items-center gap-3 rounded-[0.9rem] p-2 text-sm font-semibold transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-tint-soft font-display text-sm font-bold text-tint-text">
                  {index + 1}
                </span>
                <span className="flex-1">{rule.title}</span>
                {rule.description && (
                  <ChevronDown className="size-4 text-fg-subtle transition-transform group-open:rotate-180" />
                )}
              </summary>
              {rule.description && (
                <p className="px-2 pb-3 pl-12 text-sm leading-relaxed text-fg-muted">{rule.description}</p>
              )}
            </details>
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}
