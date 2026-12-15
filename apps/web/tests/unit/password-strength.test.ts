import { describe, expect, it } from "vitest";
import { estimatePasswordStrength, passwordStrengthError } from "@aresocial/shared/password-strength";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";

const STRONG = "correct-Horse-battery-staple-91";

describe("estimatePasswordStrength", () => {
  it("scores common passwords low", () => {
    expect(estimatePasswordStrength("password").score).toBeLessThan(AUTH_LIMITS.passwordMinScore);
    expect(estimatePasswordStrength("12345678").score).toBeLessThan(AUTH_LIMITS.passwordMinScore);
  });

  it("scores long, unusual passphrases high", () => {
    const result = estimatePasswordStrength(STRONG);
    expect(result.score).toBeGreaterThanOrEqual(AUTH_LIMITS.passwordMinScore);
    expect(result.crackTime).toEqual(expect.any(String));
  });

  it("penalises the user's own username and email", () => {
    const password = "samet.ekinpolat";
    const without = estimatePasswordStrength(password).score;
    const withInputs = estimatePasswordStrength(password, ["samet_e", "samet.ekinpolat@example.com"]).score;
    expect(withInputs).toBeLessThanOrEqual(without);
    expect(withInputs).toBeLessThan(AUTH_LIMITS.passwordMinScore);
  });

  it("penalises site words", () => {
    expect(estimatePasswordStrength("aresocial2026").score).toBeLessThan(AUTH_LIMITS.passwordMinScore);
  });

  it("copes with passwords longer than the maximum", () => {
    expect(() => estimatePasswordStrength("x".repeat(AUTH_LIMITS.passwordMax * 10))).not.toThrow();
  });
});

describe("passwordStrengthError", () => {
  it("returns null for strong passwords", () => {
    expect(passwordStrengthError(STRONG)).toBeNull();
  });

  it("explains why weak passwords fail", () => {
    expect(passwordStrengthError("password")).toMatch(/^Password is too easy to guess\. /);
  });
});
