"use client";

import * as React from "react";
import { Eye, EyeOff, Lightbulb, Ruler, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { solidTone, type Tone } from "@/components/ui/tones";
import type { PasswordStrengthState } from "@/hooks/use-password-strength";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { cn } from "@/lib/utils";

/** Password input with a show / hide toggle. */
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="relative">
      <Input type={visible ? "text" : "password"} className={cn("pr-12", className)} {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-fg-subtle transition-colors hover:bg-surface-3 hover:text-fg"
      >
        {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
      </button>
    </div>
  );
}

const LEVELS: { label: string; tone: Extract<Tone, "danger" | "warning" | "success"> }[] = [
  { label: "Very weak", tone: "danger" },
  { label: "Weak", tone: "danger" },
  { label: "Fair", tone: "warning" },
  { label: "Strong", tone: "success" },
  { label: "Very strong", tone: "success" },
];

const TEXT_TONE = { danger: "text-danger", warning: "text-warning", success: "text-success" } as const;

/**
 * zxcvbn strength meter: a 4-step bar, a rating with the estimated time to
 * crack, and zxcvbn's own warning and suggestions. Feed it the state from
 * `usePasswordStrength` so the form and the meter agree.
 */
export function PasswordStrengthMeter({
  password,
  state: { strength, tooShort, unavailable },
  min = AUTH_LIMITS.passwordMin,
  id,
}: {
  password: string;
  state: PasswordStrengthState;
  min?: number;
  id?: string;
}) {
  if (!password) return null;
  const level = strength ? LEVELS[strength.score] : null;
  const filled = strength ? Math.max(1, strength.score) : 0;

  return (
    <div id={id} className="space-y-2.5">
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-300",
              level && step <= filled ? solidTone[level.tone] : "bg-surface-3",
              !strength && !unavailable && "animate-pulse"
            )}
          />
        ))}
      </div>

      <div aria-live="polite" className="space-y-1.5 text-xs">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          {level ? (
            <span className={cn("font-semibold", TEXT_TONE[level.tone])}>
              <span className="sr-only">Password strength: </span>
              {level.label}
            </span>
          ) : (
            <span className="text-fg-subtle">{unavailable ? "The strength is checked when you continue." : "Checking strength…"}</span>
          )}
          {strength && <span className="text-fg-subtle">Time to crack: {strength.crackTime}</span>}
        </p>

        {tooShort && (
          <p className="flex items-center gap-1.5 text-fg-muted">
            <Ruler className="size-3.5 shrink-0" aria-hidden />
            Use at least {min} characters.
          </p>
        )}
        {strength?.warning && (
          <p className={cn("flex items-start gap-1.5", strength.score < 2 ? "text-danger" : "text-warning")}>
            <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
            {strength.warning}
          </p>
        )}
        {strength && strength.suggestions.length > 0 && (
          <ul className="space-y-1 text-fg-subtle">
            {strength.suggestions.map((s) => (
              <li key={s} className="flex items-start gap-1.5">
                <Lightbulb className="mt-px size-3.5 shrink-0" aria-hidden />
                {s}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
