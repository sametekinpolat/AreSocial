import { isPushAvailable } from "@/lib/push";

describe("push in this build (#273)", () => {
  const phone = { isDevice: true, projectId: "p-1", os: "android", firebase: true };

  it("stays off in local APKs without an EAS project id or Firebase", () => {
    expect(isPushAvailable({ ...phone, projectId: undefined })).toBe(false);
    expect(isPushAvailable({ ...phone, firebase: false })).toBe(false);
    expect(isPushAvailable({ ...phone, isDevice: false })).toBe(false);
  });

  it("is on with both on Android, and with a project id on iOS", () => {
    expect(isPushAvailable(phone)).toBe(true);
    expect(isPushAvailable({ ...phone, os: "ios", firebase: false })).toBe(true);
    expect(isPushAvailable({ ...phone, os: "web" })).toBe(false);
  });
});
