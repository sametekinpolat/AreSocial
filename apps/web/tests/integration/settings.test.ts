import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { hashEmailToken } from "@/lib/tokens";
import { sendEmailChangeEmail } from "@/lib/mail";
import {
  cancelEmailChange,
  changePassword,
  checkEmailChange,
  confirmEmailChange,
  refuseEmailChange,
  getAccountSettings,
  getThemePreference,
  requestEmailChange,
  updatePreferences,
  updateProfile,
} from "@/lib/services/settings";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { SETTINGS_LIMITS } from "@aresocial/shared/validations/settings";
import { expectFail, expectOk, makeUser } from "./factories";

const CURRENT = "old-Password-for-tests-1";
const STRONG = "correct-Horse-battery-staple-91";

/** A password user; bcrypt cost 4 keeps the tests fast. */
const makePasswordUser = async (overrides: { email?: string } = {}) =>
  makeUser({ ...overrides, passwordHash: await bcrypt.hash(CURRENT, 4) });

/** Token from the last email-change mail the service "sent". */
const lastEmailToken = () => vi.mocked(sendEmailChangeEmail).mock.lastCall![1];

describe("profile and preferences", () => {
  it("reports defaults for a fresh account", async () => {
    const user = await makePasswordUser();
    expect(await getAccountSettings(user.id)).toMatchObject({
      username: user.username,
      hasPassword: true,
      theme: "system",
      linkedProviders: [],
      pendingEmail: null,
    });
    expect(await getThemePreference(user.id)).toBeNull();
    expect(await getAccountSettings("00000000-0000-0000-0000-000000000000")).toBeNull();
  });

  it("saves and clears the display name", async () => {
    const user = await makeUser();
    expectOk(await updateProfile(user.id, { name: "  Ada Lovelace " }));
    expect((await getAccountSettings(user.id))?.name).toBe("Ada Lovelace");

    expectOk(await updateProfile(user.id, { name: "" }));
    expect((await getAccountSettings(user.id))?.name).toBeNull();

    expectFail(await updateProfile(user.id, { name: "x".repeat(SETTINGS_LIMITS.nameMax + 1) }), "INVALID");
  });

  it("saves the theme", async () => {
    const user = await makeUser();
    expectOk(await updatePreferences(user.id, { theme: "dark" }));
    expectOk(await updatePreferences(user.id, { theme: "light" }));
    expect(await getThemePreference(user.id)).toBe("light");
    expectFail(await updatePreferences(user.id, { theme: "neon" }), "INVALID");
  });
});

describe("email change", () => {
  it("keeps the old email until the link is confirmed, then swaps in the new one", async () => {
    const user = await makePasswordUser({ email: "old@example.test" });

    expectOk(await requestEmailChange(user.id, { email: "new@example.test", password: CURRENT }));
    expect(sendEmailChangeEmail).toHaveBeenCalledWith("new@example.test", expect.any(String), user.username);
    expect(await getAccountSettings(user.id)).toMatchObject({ email: "old@example.test", pendingEmail: "new@example.test" });

    const token = lastEmailToken();
    expect(expectOk(await confirmEmailChange(user.id, token))).toEqual({ email: "new@example.test", kind: "contact" });

    const settings = await getAccountSettings(user.id);
    expect(settings).toMatchObject({ email: "new@example.test", pendingEmail: null });
    expect(settings?.emailVerified).toBeInstanceOf(Date);
    expectFail(await confirmEmailChange(user.id, token), "NOT_FOUND");
  });

  it("refuses the current email and emails used by others", async () => {
    await makeUser({ email: "taken@example.test" });
    const user = await makePasswordUser({ email: "mine@example.test" });

    expectFail(await requestEmailChange(user.id, { email: "mine@example.test", password: CURRENT }), "CONFLICT");
    expectFail(await requestEmailChange(user.id, { email: "taken@example.test", password: CURRENT }), "CONFLICT");
    expectFail(await requestEmailChange(user.id, { email: "not-an-email", password: CURRENT }), "INVALID");
    expect(sendEmailChangeEmail).not.toHaveBeenCalled();
  });

  it("rejects expired links and can be cancelled", async () => {
    const user = await makePasswordUser();
    expectOk(await requestEmailChange(user.id, { email: "later@example.test", password: CURRENT }));
    const token = lastEmailToken();

    await prisma.verificationToken.update({ where: { token: hashEmailToken(token) }, data: { expires: new Date(Date.now() - 1000) } });
    expectFail(await confirmEmailChange(user.id, token), "INVALID");
    expectFail(await checkEmailChange(token, user.id), "INVALID");
    // Opening an expired link doesn't touch it either; the next request cleans up.
    expect(await prisma.verificationToken.count()).toBe(1);

    await prisma.verificationToken.create({
      data: { identifier: `email-change:${user.id}:again@example.test`, token: "t2", expires: new Date(Date.now() + 60_000) },
    });
    expectOk(await cancelEmailChange(user.id));
    expect((await getAccountSettings(user.id))?.pendingEmail).toBeNull();
  });

  it("stores only a hash of the link's token (#213)", async () => {
    const user = await makePasswordUser();
    expectOk(await requestEmailChange(user.id, { email: "hashed@example.test", password: CURRENT }));
    const token = lastEmailToken();
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    const row = await prisma.verificationToken.findFirstOrThrow();
    expect(row.token).toBe(hashEmailToken(token));
    // The stored hash itself is not a working link.
    expectFail(await confirmEmailChange(user.id, row.token), "NOT_FOUND");
  });

  it("does not accept sign-up verification tokens as email-change links", async () => {
    const user = await makePasswordUser();
    await prisma.verificationToken.create({
      data: { identifier: "someone@example.test", token: hashEmailToken("signup-token"), expires: new Date(Date.now() + 60_000) },
    });
    expectFail(await confirmEmailChange(user.id, "signup-token"), "NOT_FOUND");
    expectFail(await confirmEmailChange(user.id, undefined), "INVALID");
    // Nor can they be refused away here.
    expectFail(await refuseEmailChange("signup-token"), "NOT_FOUND");
    expect(await prisma.verificationToken.count()).toBe(1);
  });
});

describe("changePassword", () => {
  const input = (overrides: Record<string, string> = {}) => ({
    currentPassword: CURRENT,
    password: STRONG,
    confirm: STRONG,
    ...overrides,
  });

  it("replaces the hash when the current password matches", async () => {
    const user = await makePasswordUser();

    expectOk(await changePassword(user.id, input()));

    const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await bcrypt.compare(STRONG, passwordHash!)).toBe(true);
    expect(await bcrypt.compare(CURRENT, passwordHash!)).toBe(false);
  });

  it("refuses a wrong current password, weak or mismatched new ones", async () => {
    const user = await makePasswordUser();
    const weak = "a".repeat(AUTH_LIMITS.passwordMin);

    expectFail(await changePassword(user.id, input({ currentPassword: "wrong-password" })), "INVALID");
    expectFail(await changePassword(user.id, input({ password: weak, confirm: weak })), "INVALID");
    expectFail(await changePassword(user.id, input({ confirm: "something-else-entirely" })), "INVALID");

    const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await bcrypt.compare(CURRENT, passwordHash!)).toBe(true);
  });

  it("refuses accounts that sign in through a provider", async () => {
    const user = await makeUser({ passwordHash: null });
    expectFail(await changePassword(user.id, input()), "FORBIDDEN");
  });
});
