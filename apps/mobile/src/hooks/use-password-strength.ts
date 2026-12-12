import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import type { PasswordStrength } from "@aresocial/shared/password-strength";

type StrengthModule = typeof import("@aresocial/shared/password-strength");

// zxcvbn's dictionaries are large: load them once, when a password field first shows.
let loader: Promise<StrengthModule> | null = null;
const loadStrength = () => (loader ??= import("@aresocial/shared/password-strength"));

export type PasswordStrengthState = {
  /** null while the estimator loads or the password is empty. */
  strength: PasswordStrength | null;
  tooShort: boolean;
  /** Passes the same checks the server enforces (length + minimum zxcvbn score). */
  acceptable: boolean;
};

/**
 * Live zxcvbn estimate for a new password, the same as the web's hook and
 * the server's check (shared `password-strength`). `userInputs` (username,
 * email) make a password weaker when they appear in it.
 */
export function usePasswordStrength(
  password: string,
  { min = AUTH_LIMITS.passwordMin, userInputs = [] }: { min?: number; userInputs?: (string | null | undefined)[] } = {}
): PasswordStrengthState {
  const [mod, setMod] = useState<StrengthModule | null>(null);
  useEffect(() => {
    let alive = true;
    void loadStrength().then((m) => alive && setMod(m));
    return () => {
      alive = false;
    };
  }, []);

  const deferred = useDeferredValue(password);
  const inputsKey = JSON.stringify(userInputs);
  const strength = useMemo(
    () => (mod && deferred ? mod.estimatePasswordStrength(deferred, JSON.parse(inputsKey)) : null),
    [mod, deferred, inputsKey]
  );

  const tooShort = password.length < min;
  const current = deferred === password ? strength : null;
  const acceptable = !tooShort && current !== null && current.score >= AUTH_LIMITS.passwordMinScore;
  return { strength, tooShort, acceptable };
}
