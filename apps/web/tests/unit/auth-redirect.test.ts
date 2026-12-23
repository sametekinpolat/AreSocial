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
    ["tab between slashes", "/\t/evil.example"],
    ["line feed between slashes", "/\n/evil.example"],
    ["carriage return between slashes", "/\r/evil.example"],
    ["tab before a backslash", "/\t\\evil.example"],
    ["dot segment", "/.//evil.example"],
    ["parent segment", "/x/..//evil.example"],
    ["encoded dot segment", "/%2e//evil.example"],
    ["tab and dot segment", "/\t.//evil.example"],
    ["unreadable address", "/\t/["],
    ["relative path", "settings"],
    ["empty string", ""],
  ])("rejects %s", (_, raw) => {
    expect(safeCallbackUrl(raw)).toBe("/");
  });

  it("falls back for null and undefined", () => {
    expect(safeCallbackUrl(null)).toBe("/");
    expect(safeCallbackUrl(undefined, "/home")).toBe("/home");
  });

  it.each([
    "/u/ada?tab=posts&from=%2Fsaved#comment-1",
    "/#compose",
    "/verify-staff?token=a%2Bb%3D",
    "/communities/a//b",
  ])("keeps the query and # part of %s", (raw) => {
    expect(safeCallbackUrl(raw)).toBe(raw);
  });

  it("encodes other letters without changing the page", () => {
    expect(safeCallbackUrl("/search?q=çalışma")).toBe(`/search?q=${encodeURIComponent("çalışma")}`);
  });

  it("stays on our site, and reads the same twice, for every mix of these parts", () => {
    const parts = ["/", "\\", "\t", "\n", "\r", ".", "..", "%2e", "%2F", "@", ":", "?", "#", "[", "evil.example", "login"];
    const site = "https://aresocial.test";
    const wrong: string[] = [];
    for (const a of parts) for (const b of parts) for (const c of parts) for (const d of parts) {
      const raw = `/${a}${b}${c}${d}`;
      const to = safeCallbackUrl(raw);
      const same = URL.canParse(to, site) && new URL(to, site).origin === site && safeCallbackUrl(to) === to;
      if (!same) wrong.push(raw);
    }
    expect(wrong).toEqual([]);
  });

  it.each([
    "/login",
    "/login?x=1",
    "/login#x",
    "/x/../login",
    "/\tlogin",
    "/register",
    "/register/verify",
    "/forgot-password",
  ])("never returns to the auth screen %s", (raw) => {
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
