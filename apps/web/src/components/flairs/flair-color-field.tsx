"use client";

import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { COMMUNITY_SWATCHES, isHexColor } from "@/lib/theme/community-theme";
import { cn } from "@/lib/utils";

/**
 * A flair's colour (#320): any `#RRGGBB`, with the community swatches as
 * one-tap presets, or none for the community's own colour. `value` is what
 * was typed, so a half-typed hex isn't lost; check it with `isHexColor`.
 */
export function FlairColorField({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const typed = value.trim();
  const invalid = typed !== "" && !isHexColor(typed);
  return (
    <div className="flex flex-col gap-2">
      <RadioGroup
        aria-label="Preset colours"
        value={typed.toUpperCase()}
        onValueChange={onChange}
        disabled={disabled}
        className="flex flex-wrap gap-2"
      >
        <Swatch
          value=""
          label="Community colour"
          on={typed === ""}
          className="w-auto bg-tint-soft px-3 text-xs font-semibold text-tint-text"
        >
          Auto
        </Swatch>
        {COMMUNITY_SWATCHES.map((hex) => (
          <Swatch
            key={hex}
            value={hex}
            label={hex}
            on={typed.toUpperCase() === hex}
            style={{ background: hex }}
          />
        ))}
      </RadioGroup>
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="size-9 shrink-0 rounded-control ring-1 ring-line"
          style={isHexColor(typed) ? { background: typed } : undefined}
        />
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, 7))}
          placeholder="#47A0FF"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-error` : undefined}
          disabled={disabled}
          spellCheck={false}
          autoComplete="off"
          className="max-w-40 font-mono uppercase"
        />
      </div>
      {invalid && (
        <p id={`${id}-error`} className="text-xs text-danger">
          Use a colour like #47A0FF.
        </p>
      )}
    </div>
  );
}

function Swatch({
  label,
  on,
  className,
  children,
  ...props
}: React.ComponentProps<typeof RadioGroupItem> & { label: string; on: boolean }) {
  return (
    <RadioGroupItem
      aria-label={label}
      title={label}
      className={cn(
        "flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-surface transition-transform hover:scale-110 disabled:opacity-50",
        on && "ring-2 ring-fg",
        className
      )}
      {...props}
    >
      {children ?? (on && <Check className="size-4 text-white drop-shadow" aria-hidden />)}
    </RadioGroupItem>
  );
}
