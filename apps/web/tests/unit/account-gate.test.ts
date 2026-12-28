import { beforeEach, describe, expect, it, vi } from "vitest";
import { authConfig } from "@/auth.config";
import { accountGate, GATE_ERRORS, GATE_PAGES, refusingGate, type AccountGate, type GatedAccount } from "@/lib/account-gate";

/** What an account has to do first (#469), and how the proxy and the web's actions apply it. */

const auth = vi.hoisted(() => vi.fn());
vi.mock("@/auth", () => ({ auth }));
const { optionalViewer, requireViewer } = await import("@/lib/viewer");

const deletionScheduledAt = "2027-01-30T00:00:00.000Z";
const ACCOUNTS: [string, GatedAccount, AccountGate | null][] = [
  ["nothing to do", {}, null],
  ["nothing to do, as a database row", { deletionScheduledAt: null, mustSetPassword: false, mustChooseUsername: false }, null],
  ["deletion", { deletionScheduledAt }, "deletion"],
  ["password", { mustSetPassword: true }, "set-password"],
  ["username", { mustChooseUsername: true }, "choose-username"],
  ["deletion and password", { deletionScheduledAt, mustSetPassword: true }, "deletion"],
  ["deletion and username", { deletionScheduledAt, mustChooseUsername: true }, "deletion"],
  ["password and username", { mustSetPassword: true, mustChooseUsername: true }, "set-password"],
  ["all three", { deletionScheduledAt, mustSetPassword: true, mustChooseUsername: true }, "deletion"],
];

describe.each(ACCOUNTS)("an account with: %s", (_name, account, gate) => {
  beforeEach(() => auth.mockResolvedValue({ user: { id: "u1", sessionId: "s1", ...account }, expires: "" }));

  it("has the expected first step", () => {
    expect(accountGate(account)).toBe(gate);
  });

  it("only passes with the option for that step", () => {
    expect(refusingGate(account)).toBe(gate);
    expect(refusingGate(account, { allowPendingDeletion: true })).toBe(gate === "deletion" ? null : gate);
    expect(refusingGate(account, { allowIncompleteOnboarding: true })).toBe(gate === "deletion" ? gate : null);
    expect(refusingGate(account, { allowPendingDeletion: true, allowIncompleteOnboarding: true })).toBeNull();
  });

  it.each(["/", "/settings/profile", "/account-deletion", "/onboarding/set-password", "/onboarding/username", "/verify"])(
    "ends on a page from %s",
    (start) => {
      let path = start;
      for (let hop = 0; hop < 5; hop++) {
        const answer = authConfig.callbacks.authorized({
          auth: { user: { id: "u1", ...account }, expires: "" },
          request: { nextUrl: new URL(path, "http://localhost") },
        } as unknown as Parameters<typeof authConfig.callbacks.authorized>[0]);
        if (answer === true) {
          if (gate === "deletion") expect(path).toBe(GATE_PAGES.deletion);
          else if (gate) expect(path).toMatch(/^\/(onboarding|verify)/);
          else expect(path).toBe(start);
          return;
        }
        path = new URL((answer as Response).headers.get("location")!).pathname;
      }
      expect.fail(`Still redirecting, last to ${path}`);
    }
  );

  it("is refused by requireViewer, and reads as a guest, until the step is done", async () => {
    const viewer = await requireViewer("Please log in.");
    const reader = await optionalViewer();
    if (gate) {
      expect(viewer).toEqual({ refused: { ok: false, code: "FORBIDDEN", error: GATE_ERRORS[gate].error }, status: 403 });
      expect(reader).toBeNull();
    } else {
      expect(viewer).toMatchObject({ userId: "u1", user: { id: "u1" }, current: { kind: "web", id: "s1" } });
      expect(viewer.refused).toBeUndefined();
      expect(reader?.user.id).toBe("u1");
    }
  });

  it("passes requireViewer with the option for its step", async () => {
    const option = gate === "deletion" ? { allowPendingDeletion: true } : { allowIncompleteOnboarding: true };
    expect((await requireViewer("Please log in.", option)).userId).toBe("u1");
  });
});

describe("a guest", () => {
  it("gets the caller's own text", async () => {
    auth.mockResolvedValue(null);
    expect(await requireViewer("Please log in to vote.")).toEqual({
      refused: { ok: false, code: "FORBIDDEN", error: "Please log in to vote." },
      status: 401,
    });
    expect(await optionalViewer()).toBeNull();
  });
});
