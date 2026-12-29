import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Addresses left for the next sign-in page, kept out of the page's address (#487). */

const EMAIL = "ada@arel.edu.tr";
/** The module as after a (re)load of the page: its memory is empty. */
async function load() {
  vi.resetModules();
  return import("@/lib/pending-email");
}

function fakeStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("with storage", () => {
  beforeEach(() => vi.stubGlobal("sessionStorage", fakeStorage()));

  it("keeps the two addresses apart, also after a reload", async () => {
    const before = await load();
    expect(before.pendingEmail("verify")).toBeNull();
    before.savePendingEmail("verify", EMAIL);
    const after = await load();
    expect(after.pendingEmail("verify")).toBe(EMAIL);
    expect(after.pendingEmail("login")).toBeNull();
  });

  it("clears only what it's asked to, for good", async () => {
    const before = await load();
    before.savePendingEmail("verify", EMAIL);
    before.savePendingEmail("login", EMAIL);
    before.clearPendingEmail("login");
    expect(before.pendingEmail("login")).toBeNull();
    const after = await load();
    expect(after.pendingEmail("login")).toBeNull();
    expect(after.pendingEmail("verify")).toBe(EMAIL);
    after.clearPendingEmail("verify", "login");
    expect((await load()).pendingEmail("verify")).toBeNull();
  });
});

describe("with storage blocked", () => {
  // Browsers throw when `sessionStorage` is read at all.
  beforeEach(() => {
    Object.defineProperty(globalThis, "sessionStorage", {
      configurable: true,
      get: () => {
        throw new DOMException("Blocked", "SecurityError");
      },
    });
  });
  afterEach(() => void Reflect.deleteProperty(globalThis, "sessionStorage"));

  it("keeps the address until a reload, and never fails", async () => {
    const before = await load();
    before.savePendingEmail("verify", EMAIL);
    expect(before.pendingEmail("verify")).toBe(EMAIL);
    before.clearPendingEmail("verify");
    expect(before.pendingEmail("verify")).toBeNull();
    before.savePendingEmail("verify", EMAIL);
    expect((await load()).pendingEmail("verify")).toBeNull();
  });
});
