import { describe, expect, it } from "vitest";
import { MOBILE_AUTH_LIMITS, MobileLoginSchema, RefreshTokenSchema } from "../src/validations/mobile-auth";

const base = { identifier: " maya ", password: "pw", deviceName: "Pixel 8", platform: "android" };

describe("MobileLoginSchema", () => {
  it("accepts a sign-in and trims the identifier", () => {
    expect(MobileLoginSchema.parse(base)).toEqual({ ...base, identifier: "maya" });
  });

  it("keeps device names on one line without invisible characters", () => {
    expect(MobileLoginSchema.parse({ ...base, deviceName: "  Maya​'s\r\n\tPhone " }).deviceName).toBe("Maya's Phone");
  });

  it("refuses empty or long device names and unknown platforms", () => {
    expect(MobileLoginSchema.safeParse({ ...base, deviceName: "​ \n" }).success).toBe(false);
    expect(MobileLoginSchema.safeParse({ ...base, deviceName: "x".repeat(MOBILE_AUTH_LIMITS.deviceNameMax + 1) }).success).toBe(false);
    expect(MobileLoginSchema.safeParse({ ...base, platform: "web" }).success).toBe(false);
  });
});

describe("RefreshTokenSchema", () => {
  it("refuses empty and oversized tokens", () => {
    expect(RefreshTokenSchema.safeParse({ refreshToken: "" }).success).toBe(false);
    expect(RefreshTokenSchema.safeParse({ refreshToken: "x".repeat(MOBILE_AUTH_LIMITS.refreshTokenMax + 1) }).success).toBe(false);
  });
});
