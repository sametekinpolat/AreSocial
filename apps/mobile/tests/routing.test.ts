import { screenAccess } from "@/lib/routing";

const done = { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false };
const unfinished = { ...done, complete: false, mustSetPassword: true };

describe("screenAccess", () => {
  it("lets guests read, with sign-in available", () => {
    expect(screenAccess("signed-out", null)).toEqual({ app: true, auth: true, onboarding: false, offline: false, deletion: false, update: false });
  });

  it("lets set-up accounts read, without the sign-in screens", () => {
    expect(screenAccess("signed-in", done)).toEqual({ app: true, auth: false, onboarding: false, offline: false, deletion: false, update: false });
  });

  it("puts onboarding before everything else for unfinished accounts", () => {
    expect(screenAccess("signed-in", unfinished)).toEqual({ app: false, auth: false, onboarding: true, offline: false, deletion: false, update: false });
  });

  it.each(["offline", "storage-error"] as const)("shows only the offline screen when a saved session can't be checked or read: %s", (status) => {
    expect(screenAccess(status, null)).toEqual({ app: false, auth: false, onboarding: false, offline: true, deletion: false, update: false });
  });

  it("shows only the deletion screen while the account waits for deletion (#144)", () => {
    const pending = { scheduledAt: "2027-01-14T10:00:00.000Z", removesContent: false };
    expect(screenAccess("signed-in", done, pending)).toEqual({ app: false, auth: false, onboarding: false, offline: false, deletion: true, update: false });
    expect(screenAccess("signed-in", unfinished, pending)).toMatchObject({ onboarding: false, deletion: true });
  });

  it.each(["loading", "signed-out", "signed-in", "offline", "storage-error"] as const)("shows only the update screen in a build that is too old (#432): %s", (status) => {
    const pending = { scheduledAt: "2027-01-14T10:00:00.000Z", removesContent: false };
    for (const [onboarding, deletion] of [[null, null], [done, null], [unfinished, null], [done, pending]] as const) {
      expect(screenAccess(status, onboarding, deletion, true)).toEqual({
        app: false,
        auth: false,
        onboarding: false,
        offline: false,
        deletion: false,
        update: true,
      });
    }
  });
});
