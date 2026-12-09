"use client";

import * as React from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { passwordChecks } from "@/lib/validations/auth";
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

const STRENGTH = ["bg-danger", "bg-danger", "bg-warning", "bg-warning", "bg-success"] as const;

/**
 * Live strength bar + rule checklist, driven by the same rules the server
 * validates with. `min` is the required length.
 */
export function PasswordChecklist({ password, min, id }: { password: string; min?: number; id?: string }) {
  const checks = passwordChecks(password, min);
  const met = checks.filter((c) => c.met).length;

  return (
    <div id={id} className="space-y-2.5" aria-live="polite">
      <div className="flex gap-1" aria-hidden>
        {checks.map((c, i) => (
          <span
            key={c.id}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-300",
              i < met ? STRENGTH[met] : "bg-surface-3"
            )}
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        {checks.map((c) => (
          <li
            key={c.id}
            className={cn("flex items-center gap-1.5 transition-colors", c.met ? "text-success" : "text-fg-subtle")}
          >
            <span
              className={cn(
                "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                c.met ? "border-success bg-success text-white" : "border-line-strong"
              )}
            >
              {c.met && <Check className="size-2.5" strokeWidth={4} />}
            </span>
            {c.label}
            <span className="sr-only">{c.met ? " (done)" : " (missing)"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** True when every rule passes. */
export const isStrongPassword = (password: string, min?: number) => passwordChecks(password, min).every((c) => c.met);
