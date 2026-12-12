import { useEffect, useState } from "react";
import { AUTH_LIMITS, usernameSchema } from "@aresocial/shared/validations/auth";
import { api } from "@/lib/api";

export type UsernameAvailability =
  | { status: "idle" | "checking" | "available" | "taken" | "unknown" }
  | { status: "invalid"; message: string };

/** True while the name can't be submitted: taken or breaking the rules. */
export const usernameBlocked = (a: UsernameAvailability) => a.status === "taken" || a.status === "invalid";

/**
 * Debounced "is this username free?" check, like the web's. The rules are
 * checked here first with the server's schema, so a name that breaks them
 * is never shown as available (#140); only valid names go to the server.
 * If the check can't reach the server, the status is `unknown` and the
 * server decides on submit.
 */
export function useUsernameAvailability(username: string, delay = 450): UsernameAvailability {
  const [result, setResult] = useState<{ name: string; availability: UsernameAvailability } | null>(null);
  const name = username.trim();
  const checkable = name.length >= AUTH_LIMITS.usernameMin;
  const parsed = checkable ? usernameSchema.safeParse(name) : null;
  const ruleError = parsed && !parsed.success ? parsed.error.issues[0].message : null;

  useEffect(() => {
    if (!checkable || ruleError) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      let availability: UsernameAvailability;
      try {
        const check = await api.auth.usernameAvailable(name);
        availability = check.status === "invalid" ? { status: "invalid", message: check.message } : { status: check.status };
      } catch {
        availability = { status: "unknown" };
      }
      if (!cancelled) setResult({ name, availability });
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [name, checkable, ruleError, delay]);

  if (!checkable) return { status: "idle" };
  if (ruleError) return { status: "invalid", message: ruleError };
  if (result?.name !== name) return { status: "checking" };
  return result.availability;
}
