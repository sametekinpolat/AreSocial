import { screenAccess } from "@/lib/routing";

const done = { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false };
const unfinished = { ...done, complete: false, mustSetPassword: true };

describe("screenAccess", () => {
  it("lets guests read, with sign-in available", () => {
    expect(screenAccess("signed-out", null)).toEqual({ app: true, auth: true, onboarding: false, offline: false });
  });

  it("lets set-up accounts read, without the sign-in screens", () => {
    expect(screenAccess("signed-in", done)).toEqual({ app: true, auth: false, onboarding: false, offline: false });
  });

  it("puts onboarding before everything else for unfinished accounts", () => {
    expect(screenAccess("signed-in", unfinished)).toEqual({ app: false, auth: false, onboarding: true, offline: false });
  });

  it("shows only the offline screen when a saved session can't be checked", () => {
    expect(screenAccess("offline", null)).toEqual({ app: false, auth: false, onboarding: false, offline: true });
  });
});
