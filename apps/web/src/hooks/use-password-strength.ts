"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import type { PasswordStrength } from "@aresocial/shared/password-strength";

type StrengthModule = typeof import("@aresocial/shared/password-strength");

export type PasswordStrengthState = {
  /** null while the estimator loads or the password is empty. */
  strength: PasswordStrength | null;
  tooShort: boolean;
  /** The estimator couldn't load (#460): only the length is checked here, the rest by the server. */
  unavailable: boolean;
  /** Passes the same checks the server enforces (length + minimum zxcvbn score), as far as they can run. */
  acceptable: boolean;
};

/**
 * Live zxcvbn estimate for a new password. `userInputs` (username, email…)
 * are penalised when they appear in the password, matching the server check.
 */
export function usePasswordStrength(
  password: string,
  { min = AUTH_LIMITS.passwordMin, userInputs = [] }: { min?: number; userInputs?: (string | null | undefined)[] } = {}
): PasswordStrengthState {
  const [mod, setMod] = useState<StrengthModule | null>(null);
  const [failed, setFailed] = useState(false);
  // zxcvbn's dictionaries are large, so they are in their own chunk. After a
  // failed load, typing tries again.
  const attempt = failed ? password : "";
  useEffect(() => {
    if (mod) return;
    let alive = true;
    import("@aresocial/shared/password-strength").then(
      (m) => alive && setMod(m),
      (error) => {
        console.error("The password strength check didn't load", error);
        if (alive) setFailed(true);
      }
    );
    return () => {
      alive = false;
    };
  }, [mod, attempt]);

  const deferred = useDeferredValue(password);
  const inputsKey = JSON.stringify(userInputs);
  const strength = useMemo(
    () => (mod && deferred ? mod.estimatePasswordStrength(deferred, JSON.parse(inputsKey)) : null),
    [mod, deferred, inputsKey]
  );

  const tooShort = password.length < min;
  // Only trust an estimate computed for the current value.
  const current = deferred === password ? strength : null;
  const unavailable = failed && !mod;
  const acceptable = !tooShort && (unavailable || (current !== null && current.score >= AUTH_LIMITS.passwordMinScore));
  return { strength, tooShort, unavailable, acceptable };
}
