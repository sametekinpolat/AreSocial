"use client";

import { Tag } from "lucide-react";
import type { FlairOption } from "@aresocial/shared/validations/flair";
import { ToggleChip } from "@/components/ui/toggle-chip";
import { isHexColor, readableForeground } from "@/lib/theme/community-theme";
import { cn } from "@/lib/utils";

/** A picked flair's own colour; the tint when it has none. */
export function flairChipStyle(colorHex: string | null, pressed: boolean) {
  return pressed && isHexColor(colorHex) ? { backgroundColor: colorHex, color: readableForeground(colorHex) } : undefined;
}

/**
 * Picks one of a community's flairs (#320) for a post: the composer, the
 * edit form and moderators' "Change flair". `None` is offered unless a flair
 * is required. `current` is a flair the post already has that isn't in
 * `flairs` (retired since), so it can be kept.
 */
export function FlairPicker({
  flairs,
  value,
  onChange,
  required = false,
  current,
  disabled,
  className,
}: {
  flairs: FlairOption[];
  value: string | null;
  onChange: (flairId: string | null) => void;
  required?: boolean;
  current?: FlairOption | null;
  disabled?: boolean;
  className?: string;
}) {
  const options = current && !flairs.some((f) => f.id === current.id) ? [current, ...flairs] : flairs;
  if (options.length === 0) return null;
  return (
    <div role="group" aria-label={required ? "Flair (required)" : "Flair"} className={cn("flex flex-col gap-1.5", className)}>
      <p className="flex items-center gap-1.5 text-sm font-semibold text-fg-muted">
        <Tag className="size-4" aria-hidden />
        Flair
        {!required && <span className="font-normal text-fg-subtle">(optional)</span>}
      </p>
      <div className="flex flex-wrap gap-2">
        {!required && (
          <ToggleChip pressed={value === null} onClick={() => onChange(null)} disabled={disabled} tone="neutral">
            None
          </ToggleChip>
        )}
        {options.map((flair) => {
          const pressed = value === flair.id;
          return (
            <ToggleChip
              key={flair.id}
              pressed={pressed}
              onClick={() => onChange(flair.id)}
              disabled={disabled}
              style={flairChipStyle(flair.colorHex, pressed)}
            >
              {flair.name}
            </ToggleChip>
          );
        })}
      </div>
    </div>
  );
}
