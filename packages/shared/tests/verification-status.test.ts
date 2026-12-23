import { describe, expect, it } from "vitest";
import { VERIFICATION_POLL, verificationPollActive, verificationPollDelay } from "../src/verification-status";

describe("verification poll schedule (#306)", () => {
  it("starts at 3 s and backs off to 15 s", () => {
    expect(verificationPollDelay(0)).toBe(3_000);
    expect(verificationPollDelay(1)).toBe(4_500);
    expect(verificationPollDelay(2)).toBe(6_750);
    expect(verificationPollDelay(10)).toBe(15_000);
    expect(verificationPollDelay(-1)).toBe(3_000);
  });

  it("stops after 15 minutes", () => {
    expect(verificationPollActive(0)).toBe(true);
    expect(verificationPollActive(VERIFICATION_POLL.stopAfterMs - 1)).toBe(true);
    expect(verificationPollActive(VERIFICATION_POLL.stopAfterMs)).toBe(false);
  });

  it("asks well under the server's per-IP limit in one page's lifetime", () => {
    let elapsed = 0;
    let checks = 0;
    while (verificationPollActive(elapsed)) elapsed += verificationPollDelay(checks++);
    expect(checks).toBeLessThan(80);
  });
});
