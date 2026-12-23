"use client";

import { useEffect, useState } from "react";
import { AtSign, Check, Loader2, X } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { checkUsernameAvailability } from "@/actions/auth";
import { callAction } from "@/lib/call-action";
import { AUTH_LIMITS, usernameSchema } from "@aresocial/shared/validations/auth";

export type UsernameAvailability =
  | { status: "idle" | "checking" | "available" | "taken" | "unknown" }
  | { status: "invalid"; message: string };

/** True while the name can't be submitted: taken or breaking the rules. */
export const usernameBlocked = (a: UsernameAvailability) => a.status === "taken" || a.status === "invalid";

/**
 * Debounced "is this username free?" check. The rules are checked here first
 * with the same schema the server uses, so a name that breaks them is never
 * shown as available (#140); only valid names go to the server. If the
 * check fails, the status is `unknown` and the server decides on submit.
 */
export function useUsernameAvailability(username: string, delay = 450): UsernameAvailability {
  const [result, setResult] = useState<{ name: string; status: "available" | "taken" | "invalid" | "unknown"; message?: string } | null>(
    null,
  );
  const name = username.trim();
  const checkable = name.length >= AUTH_LIMITS.usernameMin;
  const parsed = checkable ? usernameSchema.safeParse(name) : null;
  const ruleError = parsed && !parsed.success ? parsed.error.issues[0].message : null;

  useEffect(() => {
    if (!checkable || ruleError) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      const check = await callAction(() => checkUsernameAvailability(name));
      if (cancelled) return;
      setResult(
        !check || "requestFailed" in check
          ? { name, status: "unknown" }
          : check.status === "invalid"
          ? { name, status: "invalid", message: check.message }
          : { name, status: check.status },
      );
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [name, checkable, ruleError, delay]);

  if (!checkable) return { status: "idle" };
  if (ruleError) return { status: "invalid", message: ruleError };
  if (result?.name !== name) return { status: "checking" };
  if (result.status === "invalid") return { status: "invalid", message: result.message ?? "That username isn't allowed" };
  return { status: result.status };
}

/** Username input with live availability feedback. */
export function UsernameField({
  value,
  onChange,
  status: availability,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  status: UsernameAvailability;
  disabled?: boolean;
}) {
  return (
    <Field
      id="username"
      label="Username"
      count={value.length}
      max={AUTH_LIMITS.usernameMax}
      error={
        availability.status === "taken"
          ? "That username is taken."
          : availability.status === "invalid"
            ? `${availability.message}.`
            : undefined
      }
      hint={
        availability.status === "available" ? (
          <span className="font-medium text-success">u/{value.trim()} is yours if you want it.</span>
        ) : (
          "Lowercase letters, numbers and underscores. This is how people will see you around AreSocial."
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
          // Usernames are lowercase: show what will be saved while typing.
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          disabled={disabled}
          aria-invalid={usernameBlocked(availability) || undefined}
          aria-describedby={usernameBlocked(availability) ? "username-error" : undefined}
          className="pl-11 pr-11"
        />
        <span className="absolute right-4 top-1/2 -translate-y-1/2" aria-live="polite">
          {availability.status === "checking" && <Loader2 className="size-[18px] animate-spin text-fg-subtle" aria-label="Checking" />}
          {availability.status === "available" && <Check className="size-[18px] text-success" aria-label="Available" />}
          {usernameBlocked(availability) && (
            <X
              className="size-[18px] text-danger"
              aria-label={availability.status === "taken" ? "Taken" : "Not allowed"}
            />
          )}
        </span>
      </div>
    </Field>
  );
}
