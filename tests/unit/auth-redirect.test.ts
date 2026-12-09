import { describe, expect, it } from "vitest";
import { loginHref, safeCallbackUrl } from "@/lib/auth-redirect";

describe("safeCallbackUrl", () => {
  it("keeps same-site paths", () => {
    expect(safeCallbackUrl("/communities/arel")).toBe("/communities/arel");
    expect(safeCallbackUrl("/settings?tab=account")).toBe("/settings?tab=account");
  });

  it("takes the first value of an array", () => {
    expect(safeCallbackUrl(["/a", "/b"])).toBe("/a");
  });

  it.each([
    ["absolute URL", "https://evil.example"],
    ["protocol-relative URL", "//evil.example"],
    ["backslash trick", "/\\evil.example"],
    ["relative path", "settings"],
    ["empty string", ""],
  ])("rejects %s", (_, raw) => {
    expect(safeCallbackUrl(raw)).toBe("/");
  });

  it("falls back for null and undefined", () => {
    expect(safeCallbackUrl(null)).toBe("/");
    expect(safeCallbackUrl(undefined, "/home")).toBe("/home");
  });

  it.each(["/login", "/login?x=1", "/register", "/register/verify"])("never returns to the auth screen %s", (raw) => {
    expect(safeCallbackUrl(raw)).toBe("/");
  });

  it("does not treat lookalike paths as auth screens", () => {
    expect(safeCallbackUrl("/loginhelp")).toBe("/loginhelp");
  });
});

describe("loginHref", () => {
  it("carries a safe return path", () => {
    expect(loginHref("/c/arel?sort=new")).toBe(`/login?callbackUrl=${encodeURIComponent("/c/arel?sort=new")}`);
  });

  it("drops unsafe, empty and root return paths", () => {
    expect(loginHref("https://evil.example")).toBe("/login");
    expect(loginHref(null)).toBe("/login");
    expect(loginHref("/")).toBe("/login");
  });
});
