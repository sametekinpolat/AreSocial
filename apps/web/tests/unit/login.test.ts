import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The shared password check (#160). Prisma and the rate limiter are mocked:
 * these tests pin down that bcrypt runs on every path, so response time
 * doesn't reveal which accounts exist.
 */
const db = vi.hoisted(() => ({ user: { findFirst: vi.fn() } }));
const limits = vi.hoisted(() => ({
  isRateLimited: vi.fn(async () => false),
  recordRateLimitHit: vi.fn(async () => false),
  clearRateLimit: vi.fn(async () => {}),
  checkRateLimit: vi.fn(async () => ({ success: true })),
  checkNetworkRateLimit: vi.fn(async () => ({ success: true })),
}));

vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/rate-limit", () => ({
  ...limits,
  loginAccountRateLimit: "account",
  loginFailureRateLimit: "network failures",
  loginRateLimit: "network",
  loginSuccessRateLimit: "successes",
}));
vi.mock("@/lib/services/account", () => ({ BCRYPT_ROUNDS: 4 }));

import { verifyPasswordLogin } from "@/lib/services/login";

const IP = "203.0.113.5";

const account = async (password: string | null) => ({
  id: "user-1",
  name: null,
  email: "maya@example.test",
  username: "maya",
  emailVerified: new Date(),
  mustSetPassword: false,
  mustChooseUsername: false,
  sessionVersion: 0,
  passwordHash: password === null ? null : await bcrypt.hash(password, 4),
});

beforeEach(() => {
  limits.isRateLimited.mockResolvedValue(false);
});

describe("verifyPasswordLogin", () => {
  it("runs bcrypt even when no account matches", async () => {
    db.user.findFirst.mockResolvedValue(null);
    const compare = vi.spyOn(bcrypt, "compare");

    expect(await verifyPasswordLogin("nobody", "guess", IP)).toEqual({ ok: false, reason: "INVALID" });
    expect(compare).toHaveBeenCalledTimes(1);
    expect(limits.recordRateLimitHit).toHaveBeenCalledWith(expect.anything(), "unknown:nobody");
  });

  it("runs bcrypt for accounts without a password too", async () => {
    db.user.findFirst.mockResolvedValue(await account(null));
    const compare = vi.spyOn(bcrypt, "compare");

    expect(await verifyPasswordLogin("maya", "guess", IP)).toEqual({ ok: false, reason: "INVALID" });
    expect(compare).toHaveBeenCalledTimes(1);
  });

  it("counts a wrong password against the account, not the identifier", async () => {
    db.user.findFirst.mockResolvedValue(await account("right"));

    expect(await verifyPasswordLogin("MAYA@example.test", "wrong", IP)).toEqual({ ok: false, reason: "INVALID" });
    expect(limits.recordRateLimitHit).toHaveBeenCalledWith(expect.anything(), "user:user-1");
  });

  it("returns the account without its hash and clears the failures", async () => {
    db.user.findFirst.mockResolvedValue(await account("right"));

    const result = await verifyPasswordLogin("maya", "right", IP);
    expect(result).toMatchObject({ ok: true, account: { id: "user-1", username: "maya" } });
    expect(result.ok && "passwordHash" in result.account).toBe(false);
    expect(limits.clearRateLimit).toHaveBeenCalledWith(expect.anything(), "user:user-1");
  });

  it("refuses a locked account before checking the password", async () => {
    db.user.findFirst.mockResolvedValue(await account("right"));
    limits.isRateLimited.mockImplementation(async (limiter?: unknown) => limiter === "account");
    const compare = vi.spyOn(bcrypt, "compare");

    expect(await verifyPasswordLogin("maya", "right", IP)).toEqual({ ok: false, reason: "RATE_LIMITED" });
    expect(compare).not.toHaveBeenCalled();
  });
});
