import { describe, expect, it } from "vitest";
import { AUTH_LIMITS, RESERVED_USERNAMES, usernameSchema } from "@aresocial/shared/validations/auth";

const parse = (value: string) => usernameSchema.safeParse(value);
const message = (value: string) => {
  const result = parse(value);
  return result.success ? null : result.error.issues[0].message;
};

describe("usernameSchema (#140)", () => {
  it("accepts lowercase letters, numbers and underscores", () => {
    for (const name of ["ada", "ayse_k", "user_42", "__", "a1"]) {
      expect(parse(name)).toEqual({ success: true, data: name });
    }
  });

  it("trims and lowercases instead of refusing capitals", () => {
    expect(parse("  Ayse_K ")).toEqual({ success: true, data: "ayse_k" });
  });

  it("refuses spaces, punctuation and letters outside a–z", () => {
    for (const name of ["Explorer One!", "ada.k", "ada-k", "ayşe", "ömer", "ada@x"]) {
      expect(message(name)).toBe("Use only letters, numbers and underscores");
    }
  });

  it("enforces the length limits", () => {
    expect(message("a")).toMatch(/at least/);
    expect(parse("a".repeat(AUTH_LIMITS.usernameMax)).success).toBe(true);
    expect(message("a".repeat(AUTH_LIMITS.usernameMax + 1))).toMatch(/cannot exceed/);
  });

  it("refuses reserved names in any case", () => {
    expect(RESERVED_USERNAMES.has("admin")).toBe(true);
    for (const name of ["admin", "Admin", "ARESOCIAL", "support", "moderator"]) {
      expect(message(name)).toBe("That username is reserved");
    }
  });
});
