import { describe, expect, it } from "vitest";
import { supportEmail } from "@/lib/support";

describe("SUPPORT_EMAIL (#349)", () => {
  it("is optional", () => {
    expect(supportEmail({})).toBeNull();
    expect(supportEmail({ SUPPORT_EMAIL: "  " })).toBeNull();
  });

  it("gives the address, and ignores anything that isn't one", () => {
    expect(supportEmail({ SUPPORT_EMAIL: " help@example.com " })).toBe("help@example.com");
    expect(supportEmail({ SUPPORT_EMAIL: "help" })).toBeNull();
    expect(supportEmail({ SUPPORT_EMAIL: "help@example.com?bcc=x@example.com" })).toBeNull();
  });
});
