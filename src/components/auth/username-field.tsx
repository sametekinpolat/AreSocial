"use client";

import { useEffect, useState } from "react";
import { AtSign, Check, Loader2, X } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { checkUsernameAvailability } from "@/actions/auth";
import { AUTH_LIMITS } from "@/lib/validations/auth";

type Availability = "idle" | "checking" | "available" | "taken";

/** Debounced "is this username free?" check against the server. */
export function useUsernameAvailability(username: string, delay = 450) {
  const [result, setResult] = useState<{ name: string; available: boolean } | null>(null);
  const name = username.trim();
  const checkable = name.length >= AUTH_LIMITS.usernameMin;

  useEffect(() => {
    if (!checkable) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      const available = await checkUsernameAvailability(name);
      if (!cancelled) setResult({ name, available: available !== false });
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [name, checkable, delay]);

  const status: Availability = !checkable
    ? "idle"
    : result?.name !== name
      ? "checking"
      : result.available
        ? "available"
        : "taken";
  return status;
}

/** Username input with live availability feedback. */
export function UsernameField({
  value,
  onChange,
  status,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  status: Availability;
  disabled?: boolean;
}) {
  return (
    <Field
      id="username"
      label="Username"
      count={value.length}
      max={AUTH_LIMITS.usernameMax}
      error={status === "taken" ? "That username is taken." : undefined}
      hint={
        status === "available" ? (
          <span className="font-medium text-success">u/{value.trim()} is yours if you want it.</span>
        ) : (
          "This is how people will see you around AreSocial."
        )
      }
    >
      <div className="relative">
        <AtSign className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-fg-subtle" />
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={AUTH_LIMITS.usernameMin}
          maxLength={AUTH_LIMITS.usernameMax}
          placeholder="your_name"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-invalid={status === "taken" || undefined}
          aria-describedby={status === "taken" ? "username-error" : undefined}
          className="pl-11 pr-11"
        />
        <span className="absolute right-4 top-1/2 -translate-y-1/2" aria-live="polite">
          {status === "checking" && <Loader2 className="size-[18px] animate-spin text-fg-subtle" aria-label="Checking" />}
          {status === "available" && <Check className="size-[18px] text-success" aria-label="Available" />}
          {status === "taken" && <X className="size-[18px] text-danger" aria-label="Taken" />}
        </span>
      </div>
    </Field>
  );
}
