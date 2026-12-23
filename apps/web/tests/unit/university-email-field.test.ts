import { describe, expect, it } from "vitest";
import { emailBlocked, emailFieldState } from "@/components/auth/university-email-field";

/** The sign-up form's live email check (#274). */

const config = { universityEmailDomains: ["istanbularel.edu.tr", "arel.edu.tr"], staffEmailDomains: ["arel.edu.tr"] };

describe("emailFieldState", () => {
  it("ticks a student or staff university address, case and spaces aside", () => {
    expect(emailFieldState(" Ali@IstanbulArel.edu.tr ", config)).toEqual({ status: "checked", kind: "university", staff: false });
    expect(emailFieldState("hoca@arel.edu.tr", config)).toEqual({ status: "checked", kind: "university", staff: true });
  });

  it("warns about other addresses but lets them be sent, for invited people", () => {
    const state = emailFieldState("ali@gmail.com", config);
    expect(state).toEqual({ status: "checked", kind: "other", suggestion: null });
    expect(emailBlocked(state)).toBe(false);
  });

  it("suggests the right domain for near-misses", () => {
    expect(emailFieldState("ali@arel.edu.com", config)).toMatchObject({ kind: "other", suggestion: "ali@arel.edu.tr" });
    expect(emailFieldState("ali@istanbularel.edu.rt", config)).toMatchObject({ suggestion: "ali@istanbularel.edu.tr" });
  });

  it("blocks only empty or malformed addresses, still offering a fix for a missing @", () => {
    expect(emailBlocked(emailFieldState("", config))).toBe(true);
    expect(emailBlocked(emailFieldState("ali@", config))).toBe(true);
    const noAt = emailFieldState("aliistanbularel.edu.tr", config);
    expect(noAt).toEqual({ status: "malformed", suggestion: "ali@istanbularel.edu.tr" });
    expect(emailBlocked(noAt)).toBe(true);
  });
});
