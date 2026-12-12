import { ZxcvbnFactory, type Score } from "@zxcvbn-ts/core";
import { adjacencyGraphs, dictionary as commonDictionary } from "@zxcvbn-ts/language-common";
import { dictionary as enDictionary, translations } from "@zxcvbn-ts/language-en";
import { AUTH_LIMITS } from "./validations/auth";

/**
 * zxcvbn password-strength estimation, shared by the server (enforcement),
 * the web's live meter and the mobile app's (#162), so all three agree. The
 * dictionaries are large, so web client code must load this module lazily
 * (see `usePasswordStrength`).
 */

const zxcvbn = new ZxcvbnFactory({
  dictionary: { ...commonDictionary, ...enDictionary },
  graphs: adjacencyGraphs,
  translations,
  useLevenshteinDistance: true,
});

/** Words tied to this site that should never make a password stronger. */
const SITE_WORDS = ["arel", "aresocial", "sociarel", "arelsocial"];

export type PasswordStrength = {
  score: Score;
  warning: string | null;
  suggestions: string[];
  /** Human-readable time to crack offline against a slow hash (we use bcrypt). */
  crackTime: string;
};

/** Expands user inputs (username, email) into the pieces zxcvbn should penalise. */
function userInputWords(inputs: readonly (string | null | undefined)[]) {
  const words = new Set<string>(SITE_WORDS);
  for (const raw of inputs) {
    const value = raw?.trim().toLowerCase();
    if (!value) continue;
    words.add(value);
    const local = value.split("@")[0];
    if (local) {
      words.add(local);
      for (const part of local.split(/[._+-]+/)) if (part.length > 2) words.add(part);
    }
  }
  return [...words];
}

export function estimatePasswordStrength(
  password: string,
  userInputs: readonly (string | null | undefined)[] = []
): PasswordStrength {
  // zxcvbn's cost grows with length; anything past the max is rejected anyway.
  const result = zxcvbn.check(password.slice(0, AUTH_LIMITS.passwordMax), userInputWords(userInputs));
  return {
    score: result.score,
    warning: result.feedback.warning,
    suggestions: result.feedback.suggestions,
    crackTime: result.crackTimes.offlineSlowHashingXPerSecond.display,
  };
}

/** Server-side gate: an error message when the password is too guessable, else null. */
export function passwordStrengthError(password: string, userInputs: readonly (string | null | undefined)[] = []) {
  const { score, warning } = estimatePasswordStrength(password, userInputs);
  if (score >= AUTH_LIMITS.passwordMinScore) return null;
  return `Password is too easy to guess. ${warning ?? "Try a longer, less common one."}`;
}
