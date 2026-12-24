import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  sendNewSignInEmail,
  sendTwoFactorChangeEmail,
  sendTwoFactorCodeEmail,
  sendTwoFactorLockedEmail,
  sendTwoFactorResetDoneEmail,
  sendTwoFactorResetRequestedEmail,
} from "@/lib/mail";
import { authenticateBearer, mobileLogin, mobileLoginTwoFactor, mobileRefresh } from "@/lib/services/mobile-auth";
import { isGlobalModerator } from "@/lib/services/moderation";
import { changePassword } from "@/lib/services/settings";
import {
  beginSecondStep,
  cancelTwoFactorResetAsModerator,
  cancelTwoFactorResetByLink,
  checkTwoFactorResetLink,
  completeSecondStep,
  confirmMethod,
  disableTwoFactor,
  forgetTrustedDevice,
  getTwoFactorStatus,
  listTrustedDevices,
  lookUpAccount,
  removeMethod,
  renewRecoveryCodes,
  requestTwoFactorReset,
  runTwoFactorMaintenance,
  sendSettingsEmailCode,
  sendSignInEmailCode,
  shouldSuggestTwoFactor,
  startEmailSetup,
  startTotpSetup,
} from "@/lib/services/two-factor";
import { totpCode, totpStep } from "@/lib/two-factor/totp";
import { POST as loginRoute } from "@/app/api/v1/auth/login/route";
import { POST as twoFactorLoginRoute } from "@/app/api/v1/auth/login/two-factor/route";
import { GET as trustedDevicesRoute } from "@/app/api/v1/me/trusted-devices/route";
import { GET as statusRoute } from "@/app/api/v1/me/two-factor/route";
import type { MobileLoginResponse, MobileSignedIn, TrustedDevicesResponse, TwoFactorRequired, TwoFactorStatus } from "@aresocial/shared/api";
import { addAuthenticatorApp, expectFail, expectOk, makeCommunity, makeGlobalModerator, makeUser, TEST_TOTP_SECRET } from "./factories";
import { ctx, json, postJson, request } from "./api-helpers";

/**
 * Two-factor authentication (#348): the sign-in challenge, each method,
 * remembered devices, limits, settings and the moderator rules.
 */

const PASSWORD = "two-Factor-password-for-tests-1";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

let ipSeq = 0;
const ip = () => `10.48.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

const makePasswordUser = async () => makeUser({ passwordHash: await bcrypt.hash(PASSWORD, 4) });

/** A user with 2FA on through the authenticator app. */
async function makeTwoFactorUser() {
  const user = await makePasswordUser();
  await addAuthenticatorApp(user);
  return prisma.user.findUniqueOrThrow({ where: { id: user.id } });
}

const codeAt = (at: Date, secret = TEST_TOTP_SECRET) => totpCode(secret, totpStep(at.getTime()));
/** Times far enough apart that each has its own authenticator code. */
const later = (n: number) => new Date(Date.now() + n * 31_000);

const loginInput = (user: { email: string | null }, extra: Record<string, unknown> = {}) => ({
  identifier: user.email,
  password: PASSWORD,
  deviceName: "Pixel 8",
  platform: "android",
  ...extra,
});

async function challengeFor(user: { email: string | null }, extra: Record<string, unknown> = {}): Promise<TwoFactorRequired> {
  const data = expectOk(await mobileLogin(loginInput(user, extra), ip()));
  if (data.status !== "two_factor_required") expect.fail("Expected a two-factor challenge");
  return data;
}

function signedIn(data: MobileLoginResponse): MobileSignedIn {
  if (data.status !== "signed_in") expect.fail("Expected a sign-in");
  return data;
}

const lastEmailCode = () => vi.mocked(sendTwoFactorCodeEmail).mock.calls.at(-1)?.[1] as string;

beforeEach(() => vi.clearAllMocks());

describe("sign-in with two-factor authentication", () => {
  it("answers a correct password with a challenge and opens no session", async () => {
    const user = await makeTwoFactorUser();
    const data = await challengeFor(user);

    expect(data.methods).toEqual(["totp"]);
    expect(new Date(data.challengeExpiresAt).getTime() - Date.now()).toBeGreaterThan(9 * MINUTE);
    expect(await prisma.mobileSession.count({ where: { userId: user.id } })).toBe(0);
    expect(sendNewSignInEmail).not.toHaveBeenCalled();
    // Only a hash of the challenge is kept.
    const row = await prisma.twoFactorChallenge.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.tokenHash).not.toContain(data.challenge);
  });

  it("still refuses a wrong password the same way as before", async () => {
    const user = await makeTwoFactorUser();
    expectFail(await mobileLogin({ ...loginInput(user), password: "wrong-password" }, ip()), "UNAUTHORIZED");
    expect(await prisma.twoFactorChallenge.count({ where: { userId: user.id } })).toBe(0);
  });

  it("signs in with the authenticator code, once per challenge", async () => {
    const user = await makeTwoFactorUser();
    const { challenge } = await challengeFor(user);

    const session = expectOk(await mobileLoginTwoFactor({ challenge, code: codeAt(new Date()) }, ip()));
    expect(session).toMatchObject({ status: "signed_in", user: { id: user.id } });
    expect(session.trustedDeviceToken).toBeUndefined();
    expect(expectOk(await authenticateBearer(new Request("http://x", { headers: { authorization: `Bearer ${session.accessToken}` } }))).userId).toBe(user.id);
    expect(await prisma.mobileSession.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ deviceName: "Pixel 8", platform: "ANDROID" });

    expectFail(await mobileLoginTwoFactor({ challenge, code: codeAt(later(1)) }, ip()), "UNAUTHORIZED");
  });

  it("refuses an authenticator code that was already used", async () => {
    const user = await makeTwoFactorUser();
    const now = new Date();
    const first = await challengeFor(user);
    expectOk(await completeSecondStep({ challenge: first.challenge, code: codeAt(now) }, MOBILE, { now }));

    const second = await challengeFor(user);
    expectFail(await completeSecondStep({ challenge: second.challenge, code: codeAt(now) }, MOBILE, { now }), "INVALID");
  });

  it("ends a challenge after 5 wrong codes, after 10 minutes, and when the password changes", async () => {
    const user = await makeTwoFactorUser();
    const tooMany = await challengeFor(user);
    for (let i = 0; i < 4; i++) {
      expectFail(await completeSecondStep({ challenge: tooMany.challenge, code: "000000" }, MOBILE), "INVALID");
    }
    expectFail(await completeSecondStep({ challenge: tooMany.challenge, code: "000000" }, MOBILE), "NOT_FOUND");
    expectFail(await completeSecondStep({ challenge: tooMany.challenge, code: codeAt(new Date()) }, MOBILE), "NOT_FOUND");

    const expired = await challengeFor(user);
    const after = new Date(Date.now() + 11 * MINUTE);
    expectFail(await completeSecondStep({ challenge: expired.challenge, code: codeAt(after) }, MOBILE, { now: after }), "NOT_FOUND");

    const stale = await challengeFor(user);
    await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });
    expectFail(await completeSecondStep({ challenge: stale.challenge, code: codeAt(later(2)) }, MOBILE, { now: later(2) }), "NOT_FOUND");
  });

  it("does not let a web challenge open an app session, or the reverse", async () => {
    const user = await makeTwoFactorUser();
    const web = await beginSecondStep(user, { kind: "web", userAgent: "Mozilla/5.0" });
    if (!web.needed) expect.fail("Expected a challenge");
    expectFail(await completeSecondStep({ challenge: web.challenge, code: codeAt(new Date()) }, MOBILE), "NOT_FOUND");
  });

  it("locks the second step after 10 wrong codes in an hour, and emails the account", async () => {
    const user = await makeTwoFactorUser();
    for (let round = 0; round < 2; round++) {
      const { challenge } = await challengeFor(user);
      for (let i = 0; i < 5; i++) await completeSecondStep({ challenge, code: "000000" }, MOBILE);
    }
    expect(sendTwoFactorLockedEmail).toHaveBeenCalledWith(user.email);

    const { challenge } = await challengeFor(user);
    const locked = await completeSecondStep({ challenge, code: codeAt(new Date()) }, MOBILE);
    expectFail(locked, "RATE_LIMITED");
    expect(locked).toMatchObject({ error: expect.stringContaining("15 minutes") });
  });
});

const MOBILE = { kind: "mobile", deviceName: "", platform: "android" } as const;

describe("email codes and recovery codes", () => {
  async function makeEmailUser() {
    const user = await makePasswordUser();
    expectOk(await startEmailSetup(user.id, { password: PASSWORD }));
    expectOk(await confirmMethod(user.id, "email", { code: lastEmailCode() }, null));
    vi.clearAllMocks();
    return user;
  }

  it("turns 2FA on with email codes, and signs in with the newest code only", async () => {
    const user = await makeEmailUser();
    const { challenge, methods } = await challengeFor(user);
    expect(methods).toEqual(["email"]);

    expectOk(await sendSignInEmailCode({ challenge }));
    const older = lastEmailCode();
    expectOk(await sendSignInEmailCode({ challenge }));
    const newer = lastEmailCode();
    expect(sendTwoFactorCodeEmail).toHaveBeenLastCalledWith(user.email, newer);

    if (older !== newer) expectFail(await completeSecondStep({ challenge, code: older }, MOBILE), "INVALID");
    expectOk(await completeSecondStep({ challenge, code: newer }, MOBILE));
  });

  it("says when a code can't be sent, and what else works (#404)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failOnce = () => vi.mocked(sendTwoFactorCodeEmail).mockRejectedValueOnce(new Error("Email not sent (EAUTH 535)"));
    try {
      const user = await makeEmailUser();
      const { challenge } = await challengeFor(user);
      failOnce();
      expect(await sendSignInEmailCode({ challenge })).toMatchObject({
        code: "INTERNAL",
        error: "We couldn't send the code. Use a recovery code, or try again in a few minutes.",
      });
      await addAuthenticatorApp(user);
      failOnce();
      expect(await sendSettingsEmailCode(user.id)).toMatchObject({
        code: "INTERNAL",
        error: "We couldn't send the code. Use your authenticator app or a recovery code, or try again in a few minutes.",
      });

      // While setting up there is no other code yet; asking again carries on with the setup.
      const newcomer = await makePasswordUser();
      const notSent = { code: "INTERNAL", error: "We couldn't send the code. Please try again in a few minutes." };
      failOnce();
      expect(await startEmailSetup(newcomer.id, { password: PASSWORD })).toMatchObject(notSent);
      failOnce();
      expect(await sendSettingsEmailCode(newcomer.id)).toMatchObject(notSent);
      expectOk(await startEmailSetup(newcomer.id, { password: PASSWORD }));
      expectOk(await confirmMethod(newcomer.id, "email", { code: lastEmailCode() }, null));
    } finally {
      log.mockRestore();
    }
  });

  it("sends at most 3 codes in 10 minutes", async () => {
    const user = await makeEmailUser();
    const { challenge } = await challengeFor(user);
    // Setup already sent one.
    expectOk(await sendSignInEmailCode({ challenge }));
    expectOk(await sendSignInEmailCode({ challenge }));
    expectFail(await sendSignInEmailCode({ challenge }), "RATE_LIMITED");
  });

  it("only emails codes to accounts that use email codes", async () => {
    const user = await makeTwoFactorUser();
    const { challenge } = await challengeFor(user);
    expectFail(await sendSignInEmailCode({ challenge }), "FORBIDDEN");
  });

  it("gives 10 single-use recovery codes, and says in the sign-in email that one was used", async () => {
    const user = await makePasswordUser();
    const { secret } = expectOk(await startTotpSetup(user.id, { password: PASSWORD }));
    const turnedOn = expectOk(await confirmMethod(user.id, "totp", { code: codeAt(new Date(), secret) }, null));
    expect(turnedOn.recoveryCodes).toHaveLength(10);
    expect(new Set(turnedOn.recoveryCodes).size).toBe(10);
    const [code] = turnedOn.recoveryCodes!;
    expect(code).toMatch(/^[a-z2-9]{5}-[a-z2-9]{5}$/);
    // Only hashes are kept.
    const stored = await prisma.recoveryCode.findMany({ where: { userId: user.id } });
    expect(stored.some((row) => row.codeHash.includes(code.replace("-", "")))).toBe(false);

    const first = await challengeFor(user);
    expectOk(await mobileLoginTwoFactor({ challenge: first.challenge, code: code.toUpperCase() }, ip()));
    expect(sendNewSignInEmail).toHaveBeenLastCalledWith(user.email, expect.objectContaining({ twoFactor: { recoveryCodesLeft: 9 } }));

    const second = await challengeFor(user);
    expectFail(await completeSecondStep({ challenge: second.challenge, code }, MOBILE), "INVALID");
  });
});

describe("remember this device", () => {
  it("skips the code, never the password, on the remembered phone", async () => {
    const user = await makeTwoFactorUser();
    const { challenge } = await challengeFor(user);
    const first = expectOk(await mobileLoginTwoFactor({ challenge, code: codeAt(new Date()), rememberDevice: true }, ip()));
    const token = first.trustedDeviceToken!;
    expect(token).toBeTruthy();
    expect(sendNewSignInEmail).toHaveBeenLastCalledWith(user.email, expect.objectContaining({ twoFactor: { deviceRemembered: true } }));

    const again = signedIn(expectOk(await mobileLogin(loginInput(user, { trustedDeviceToken: token }), ip())));
    expect(again.user.id).toBe(user.id);
    expectFail(await mobileLogin({ ...loginInput(user, { trustedDeviceToken: token }), password: "wrong-password" }, ip()), "UNAUTHORIZED");

    // A web sign-in can't use the app's token.
    expect((await beginSecondStep(user, { kind: "web", userAgent: null }, token)).needed).toBe(true);
  });

  it("stops working after 30 days, when forgotten, and after a password change", async () => {
    const user = await makeTwoFactorUser();
    const remember = async (n: number) => {
      const { challenge } = await challengeFor(user);
      return expectOk(await completeSecondStep({ challenge, code: codeAt(later(n)), rememberDevice: true }, MOBILE, { now: later(n) }))
        .trustedDeviceToken!;
    };
    const account = () => prisma.user.findUniqueOrThrow({ where: { id: user.id } });

    const old = await remember(1);
    const in31Days = new Date(Date.now() + 31 * 24 * HOUR);
    expect((await beginSecondStep(await account(), MOBILE, old, in31Days)).needed).toBe(true);

    const forgotten = await remember(2);
    const [listed] = (await listTrustedDevices(user.id, forgotten)).filter((d) => d.current);
    expect(listed).toMatchObject({ kind: "mobile", current: true });
    expectOk(await forgetTrustedDevice(user.id, listed.id));
    expect((await beginSecondStep(await account(), MOBILE, forgotten)).needed).toBe(true);

    const beforeChange = await remember(3);
    expect((await beginSecondStep(await account(), MOBILE, beforeChange)).needed).toBe(false);
    expectOk(await changePassword(user.id, { currentPassword: PASSWORD, password: "a-New-strong-Password-77", confirm: "a-New-strong-Password-77" }));
    expect((await beginSecondStep(await account(), MOBILE, beforeChange)).needed).toBe(true);
    expect(await listTrustedDevices(user.id)).toEqual([]);
  });
});

describe("settings", () => {
  it("turns 2FA on with the authenticator app: other devices sign out, this one stays", async () => {
    const user = await makePasswordUser();
    const here = signedIn(expectOk(await mobileLogin(loginInput(user), ip())));
    const other = signedIn(expectOk(await mobileLogin(loginInput(user), ip())));
    const hereId = here.refreshToken.split(".")[0];

    const setup = expectOk(await startTotpSetup(user.id, { password: PASSWORD }));
    expect(setup.uri).toContain(`secret=${setup.secret}`);
    expectFail(await confirmMethod(user.id, "totp", { code: "000000" }, { kind: "mobile", id: hereId }), "INVALID");
    const on = expectOk(await confirmMethod(user.id, "totp", { code: codeAt(new Date(), setup.secret) }, { kind: "mobile", id: hereId }));

    expect(on.sessionVersion).toBe(user.sessionVersion + 1);
    expect(sendTwoFactorChangeEmail).toHaveBeenCalledWith(user.email, { change: "enabled" }, expect.any(String));
    expectOk(await mobileRefresh({ refreshToken: here.refreshToken }, ip()));
    expectFail(await mobileRefresh({ refreshToken: other.refreshToken }, ip()), "UNAUTHORIZED");
    expect(await prisma.mobileSession.findFirstOrThrow({ where: { id: other.refreshToken.split(".")[0] } })).toMatchObject({
      revokedReason: "TWO_FACTOR_CHANGED",
    });
    expect((await getTwoFactorStatus(user.id))!).toMatchObject({ enabled: true, methods: [{ method: "totp" }], recoveryCodesLeft: 10 });
  });

  it("starts adding a method only with the right password (#349)", async () => {
    const user = await makePasswordUser();
    for (const start of [startTotpSetup, startEmailSetup]) {
      expectFail(await start(user.id, {}), "INVALID");
      expectFail(await start(user.id, { password: "wrong" }), "INVALID");
    }
    expect(await prisma.twoFactorMethod.count({ where: { userId: user.id } })).toBe(0);
    expect(sendTwoFactorCodeEmail).not.toHaveBeenCalled();

    // An account that only signs in with a provider sets a password first.
    expectFail(await startTotpSetup((await makeUser()).id, { password: PASSWORD }), "FORBIDDEN");
  });

  it("adds a second method, and removes one only with the password and a code", async () => {
    const user = await makeTwoFactorUser();
    expectOk(await startEmailSetup(user.id, { password: PASSWORD }));
    const added = expectOk(await confirmMethod(user.id, "email", { code: lastEmailCode() }, null));
    expect(added.recoveryCodes).toBeUndefined();
    expect(added.sessionVersion).toBeUndefined();
    expect(sendTwoFactorChangeEmail).toHaveBeenCalledWith(user.email, { change: "method_added", method: "Email codes" }, null);

    expectFail(await removeMethod(user.id, "email", { password: "wrong", code: codeAt(new Date()) }, null), "INVALID");
    expectFail(await removeMethod(user.id, "email", { password: PASSWORD, code: "000000" }, null), "INVALID");
    expectOk(await removeMethod(user.id, "email", { password: PASSWORD, code: codeAt(new Date()) }, null));
    expect((await getTwoFactorStatus(user.id))!.methods.map((m) => m.method)).toEqual(["totp"]);

    // The last method stays: turning 2FA off is the way.
    expectFail(await removeMethod(user.id, "totp", { password: PASSWORD, code: codeAt(later(1)) }, null), "CONFLICT");
  });

  it("makes new recovery codes and turns 2FA off, each with proof", async () => {
    const user = await makeTwoFactorUser();
    const renewed = expectOk(await renewRecoveryCodes(user.id, { password: PASSWORD, code: codeAt(new Date()) }, null));
    expect(renewed.recoveryCodes).toHaveLength(10);

    const off = expectOk(await disableTwoFactor(user.id, { password: PASSWORD, code: renewed.recoveryCodes![0] }, null));
    expect(off.sessionVersion).toBe(user.sessionVersion + 1);
    expect(await getTwoFactorStatus(user.id)).toMatchObject({ enabled: false, methods: [], recoveryCodesLeft: 0 });
    expect(await prisma.recoveryCode.count({ where: { userId: user.id } })).toBe(0);
    expect(signedIn(expectOk(await mobileLogin(loginInput(user), ip()))).user.id).toBe(user.id);
  });
});

describe("global moderators", () => {
  it("need an authenticator app for their tools", async () => {
    const mod = await makePasswordUser();
    await makeGlobalModerator(mod, { withAuthenticator: false });
    expect(await isGlobalModerator(mod.id)).toBe(false);
    expect((await getTwoFactorStatus(mod.id))!.required).toBe(true);

    // Email codes alone don't count.
    expectOk(await startEmailSetup(mod.id, { password: PASSWORD }));
    expectOk(await confirmMethod(mod.id, "email", { code: lastEmailCode() }, null));
    expect(await isGlobalModerator(mod.id)).toBe(false);

    await addAuthenticatorApp(mod);
    expect(await isGlobalModerator(mod.id)).toBe(true);
    expect((await getTwoFactorStatus(mod.id))!.required).toBe(false);
  });

  it("can reset someone's 2FA: it waits 72 hours, can be cancelled, and is logged", async () => {
    const mod = await makeUser();
    await makeGlobalModerator(mod);
    const user = await makeTwoFactorUser();
    const { challenge } = await challengeFor(user);
    const phone = expectOk(await mobileLoginTwoFactor({ challenge, code: codeAt(new Date()) }, ip()));

    expectFail(await requestTwoFactorReset(mod.id, user.id, ""), "INVALID");
    const { takesEffectAt } = expectOk(await requestTwoFactorReset(mod.id, user.id, "Video call with student ID"));
    expect(new Date(takesEffectAt).getTime() - Date.now()).toBeGreaterThan(71 * HOUR);
    expect(await prisma.modLog.findFirstOrThrow({ where: { targetUserId: user.id } })).toMatchObject({
      moderatorId: mod.id,
      action: "RESET_TWO_FACTOR",
    });
    const cancelToken = vi.mocked(sendTwoFactorResetRequestedEmail).mock.calls.at(-1)![2];
    expectFail(await requestTwoFactorReset(mod.id, user.id, "again"), "CONFLICT");

    // Nothing happens before the wait is over.
    expect((await runTwoFactorMaintenance(new Date(Date.now() + 71 * HOUR))).reset).toBe(0);

    // The account can cancel it from the email, signed out. Opening the page changes nothing.
    expect(expectOk(await checkTwoFactorResetLink(cancelToken)).takesEffectAt).toBe(takesEffectAt);
    expect((await getTwoFactorStatus(user.id))!.pendingResetAt).toBe(takesEffectAt);
    expectOk(await cancelTwoFactorResetByLink(cancelToken));
    expect((await runTwoFactorMaintenance(new Date(Date.now() + 73 * HOUR))).reset).toBe(0);
    expectFail(await cancelTwoFactorResetByLink(cancelToken), "NOT_FOUND");
    expectFail(await checkTwoFactorResetLink(cancelToken), "NOT_FOUND");
    expectFail(await checkTwoFactorResetLink(undefined), "NOT_FOUND");

    // A second request that isn't cancelled takes effect.
    expectOk(await requestTwoFactorReset(mod.id, user.id, "Video call with student ID"));
    expect((await runTwoFactorMaintenance(new Date(Date.now() + 73 * HOUR))).reset).toBe(1);
    expect(sendTwoFactorResetDoneEmail).toHaveBeenCalledWith(user.email);
    expect((await getTwoFactorStatus(user.id))!.enabled).toBe(false);
    expectFail(await mobileRefresh({ refreshToken: phone.refreshToken }, ip()), "UNAUTHORIZED");
    expect(signedIn(expectOk(await mobileLogin(loginInput(user), ip()))).user.id).toBe(user.id);
  });

  it("look an account up by username, and see and cancel a waiting reset (#349)", async () => {
    const mod = await makeUser();
    await makeGlobalModerator(mod);
    const user = await makeTwoFactorUser();
    const find = async () => expectOk(await lookUpAccount(mod.id, `@${user.username!.toUpperCase()}`));

    expect(await find()).toMatchObject({ id: user.id, twoFactor: { enabled: true, pendingResetAt: null } });
    const { takesEffectAt } = expectOk(await requestTwoFactorReset(mod.id, user.id, "Student ID at the desk"));
    expect((await find()).twoFactor.pendingResetAt).toBe(takesEffectAt);
    expectOk(await cancelTwoFactorResetAsModerator(mod.id, user.id));
    expect((await find()).twoFactor.pendingResetAt).toBeNull();

    expectFail(await lookUpAccount(mod.id, " "), "INVALID");
    expectFail(await lookUpAccount(mod.id, "nobody_has_this_name"), "NOT_FOUND");
    // Anyone else learns nothing about the account.
    expectFail(await lookUpAccount(user.id, user.username!), "FORBIDDEN");
  });

  it("can't be used by moderators without an authenticator app, or on themselves", async () => {
    const mod = await makeUser();
    await makeGlobalModerator(mod, { withAuthenticator: false });
    const user = await makeTwoFactorUser();
    expectFail(await requestTwoFactorReset(mod.id, user.id, "checked"), "FORBIDDEN");

    const real = await makeTwoFactorUser();
    await makeGlobalModerator(real, { withAuthenticator: false });
    expectFail(await requestTwoFactorReset(real.id, real.id, "checked"), "FORBIDDEN");
  });
});

describe("Protect your account (#349)", () => {
  it("is suggested to community moderators and staff who could turn 2FA on and haven't", async () => {
    const plain = await makePasswordUser();
    expect(await shouldSuggestTwoFactor(plain.id)).toBe(false);

    const owner = await makePasswordUser();
    await makeCommunity(owner);
    expect(await shouldSuggestTwoFactor(owner.id)).toBe(true);
    expect((await getTwoFactorStatus(owner.id))!.suggested).toBe(true);
    await addAuthenticatorApp(owner);
    expect(await shouldSuggestTwoFactor(owner.id)).toBe(false);

    const badge = await prisma.badge.create({
      data: { slug: "lecturer-349", name: "Lecturer", description: "Staff.", icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" },
    });
    await prisma.userBadge.create({ data: { userId: plain.id, badgeId: badge.id, source: "MANUAL" } });
    expect(await shouldSuggestTwoFactor(plain.id)).toBe(true);

    // Global moderators must have it, so they get the set-up prompt instead.
    const mod = await makePasswordUser();
    await makeCommunity(mod);
    await makeGlobalModerator(mod, { withAuthenticator: false });
    expect(await shouldSuggestTwoFactor(mod.id)).toBe(false);
  });
});

describe("the API", () => {
  it("issues no tokens before the second step", async () => {
    const user = await makeTwoFactorUser();
    const response = await loginRoute(postJson("/api/v1/auth/login", loginInput(user)));
    const body = await json<Record<string, unknown>>(response, 200);
    expect(body).toMatchObject({ status: "two_factor_required", methods: ["totp"] });
    expect(body).not.toHaveProperty("accessToken");
    expect(body).not.toHaveProperty("refreshToken");

    const wrong = await twoFactorLoginRoute(postJson("/api/v1/auth/login/two-factor", { challenge: body.challenge, code: "000000" }));
    expect(wrong.status).toBe(400);
    const done = await json<MobileSignedIn>(
      await twoFactorLoginRoute(postJson("/api/v1/auth/login/two-factor", { challenge: body.challenge, code: codeAt(new Date()), rememberDevice: true })),
      200
    );
    expect(done.trustedDeviceToken).toBeTruthy();

    const status = await json<TwoFactorStatus>(await statusRoute(request("/api/v1/me/two-factor", { token: done.accessToken }), ctx()), 200);
    expect(status).toMatchObject({ enabled: true, required: false, pendingResetAt: null });

    // The phone's own token marks its row in the list (#350).
    const devices = async (init?: RequestInit) =>
      (await json<TrustedDevicesResponse>(
        await trustedDevicesRoute(request("/api/v1/me/trusted-devices", { token: done.accessToken }, init), ctx()),
        200
      )).items.map((d) => d.current);
    expect(await devices()).toEqual([false]);
    expect(await devices({ headers: { "x-trusted-device": done.trustedDeviceToken! } })).toEqual([true]);

    const expired = await twoFactorLoginRoute(postJson("/api/v1/auth/login/two-factor", { challenge: body.challenge, code: codeAt(later(1)) }));
    expect(expired.status).toBe(401);
  });
});
