"use client";

import { ToggleChip } from "@/components/ui/toggle-chip";
import { BADGE_ICON_COMPONENTS } from "@/components/ui/user-badge";
import { BADGE_CATEGORY_LABELS, type BadgeCategory, type BadgeDisplay } from "@aresocial/shared/badges";

type Pickable = BadgeDisplay & { id: string };

/** Active badges as chips, grouped by category, to pick one (#138). */
export function BadgePicker({
  badges,
  value,
  onChange,
  label,
}: {
  badges: Pickable[];
  value: string | null;
  onChange: (id: string) => void;
  label: string;
}) {
  const groups = (Object.keys(BADGE_CATEGORY_LABELS) as BadgeCategory[])
    .map((category) => ({ category, items: badges.filter((b) => b.category === category) }))
    .filter((g) => g.items.length > 0);
  return (
    <div role="group" aria-label={label} className="space-y-3">
      {groups.map((g) => (
        <div key={g.category} className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">{BADGE_CATEGORY_LABELS[g.category]}</p>
          <div className="flex flex-wrap gap-2">
            {g.items.map((b) => {
              const Icon = BADGE_ICON_COMPONENTS[b.icon];
              return (
                <ToggleChip key={b.id} pressed={value === b.id} onClick={() => onChange(b.id)}>
                  <Icon aria-hidden /> {b.name}
                </ToggleChip>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
