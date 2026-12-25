import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handlers } from "@/auth";
import { sendNewSignInEmail, sendPasswordResetEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { isRateLimited, loginAccountRateLimit } from "@/lib/rate-limit";
import { requestAccountDeletion } from "@/lib/services/account-deletion";
import { changeIdentifier } from "@/lib/services/account-tokens";
import { verifyPasswordLogin } from "@/lib/services/login";
import { mobileLogin } from "@/lib/services/mobile-auth";
import { confirmNotMe } from "@/lib/services/not-me";
import { resetPassword } from "@/lib/services/password-reset";
import { checkSessionToken } from "@/lib/services/session-version";
import { startWebSession } from "@/lib/services/sessions";
import { changePassword, confirmEmailChange, requestEmailChange } from "@/lib/services/settings";
import { disableTwoFactor, twoFactorEnabled } from "@/lib/services/two-factor";
import { hashEmailToken, newEmailToken } from "@/lib/tokens";
import { totpCode, totpStep } from "@/lib/two-factor/totp";
import { addAuthenticatorApp, expectFail, expectOk, makeUser, TEST_TOTP_SECRET } from "./factories";

/** "This wasn't me" turns the password off, and a reset brings the account back (#396). */

const { jar } = vi.hoisted(() => {
  // auth.ts reads this when it loads.
  process.env.AUTH_URL = "http://localhost:3000";
  return { jar: new Map<string, string>() };
});
const ORIGIN = "http://localhost:3000";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "not-me-tests" }),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => jar.set(name, value),
  }),
}));

const OLD = "old-Password-for-tests-1";
const STRONG = "correct-Horse-battery-staple-91";
const CLIENT = { ip: "89.160.20.112", userAgent: "not-me-tests" };
let ipSeq = 0;
const ip = () => `10.96.0.${(ipSeq++ % 250) + 1}`;

type User = Awaited<ReturnType<typeof makeUser>>;
const makeMember = async () => makeUser({ passwordHash: await bcrypt.hash(OLD, 4) });
const account = (user: User) => prisma.user.findUniqueOrThrow({ where: { id: user.id } });

/** Signs in on the web and returns the token of the email's "This wasn't me" link. */
async function notMeLink(user: User) {
  await checkSessionToken({ id: user.id }, { signedIn: true, trigger: "signIn", client: CLIENT });
  return vi.mocked(sendNewSignInEmail).mock.lastCall![1].notMeToken;
}
const pressNotMe = async (user: User) => expectOk(await confirmNotMe(await notMeLink(user), ip()));
const resetToken = () => vi.mocked(sendPasswordResetEmail).mock.lastCall![1];
const reset = () => resetPassword(resetToken(), { password: STRONG, confirm: STRONG });
const appLogin = (user: User, password: string) =>
  mobileLogin({ identifier: user.email, password, deviceName: "Pixel 8", platform: "android" }, ip());

/** Runs `work` once, right after the next password check has compared. */
function afterNextPasswordCheck(work: () => Promise<unknown>) {
  const compare = bcrypt.compare.bind(bcrypt);
  vi.spyOn(bcrypt, "compare").mockImplementationOnce((async (password: string, hash: string) => {
    const matches = await compare(password, hash);
    await work();
    return matches;
  }) as typeof bcrypt.compare);
}

beforeEach(() => jar.clear());
afterEach(() => vi.restoreAllMocks());

describe("the old password after \"This wasn't me\"", () => {
  it("fails like a wrong password on the web and in the app", async () => {
    const user = await makeMember();
    expect((await verifyPasswordLogin(user.email!, OLD, ip())).ok).toBe(true);
    expect(await pressNotMe(user)).toEqual({ next: "reset" });

    expect(await verifyPasswordLogin(user.email!, OLD, ip())).toEqual(await verifyPasswordLogin(user.email!, "wrong-password-1", ip()));
    expect(await verifyPasswordLogin(user.username!, OLD, ip())).toEqual({ ok: false, reason: "INVALID" });
    expect(await appLogin(user, OLD)).toEqual(await appLogin(user, "wrong-password-1"));
    // As slow to check as any other password.
    expect(bcrypt.getRounds((await account(user)).passwordHash!)).toBeGreaterThanOrEqual(10);
  });

  it("confirms nothing in Settings", async () => {
    const user = await makeMember();
    await pressNotMe(user);
    const before = await account(user);

    expectFail(await changePassword(user.id, { currentPassword: OLD, password: STRONG, confirm: STRONG }), "INVALID");
    expectFail(await requestEmailChange(user.id, { email: "new@example.com", password: OLD }), "INVALID");
    expectFail(await requestAccountDeletion(user.id, { confirmUsername: user.username, password: OLD }), "INVALID");
    await addAuthenticatorApp(user);
    const code = totpCode(TEST_TOTP_SECRET, totpStep(Date.now()));
    expectFail(await disableTwoFactor(user.id, { password: OLD, code }, null), "INVALID");
    expect((await account(user)).passwordHash).toBe(before.passwordHash);
  });

  it("leaves two-factor authentication on", async () => {
    const user = await makeMember();
    await addAuthenticatorApp(user);
    await pressNotMe(user);
    expectOk(await reset());
    expect(await twoFactorEnabled(user.id)).toBe(true);
    expect(expectOk(await appLogin(user, STRONG))).toMatchObject({ status: "two_factor_required" });
  });
});

describe("requests in progress when the button is pressed", () => {
  /** Signs in through Auth.js's own route; returns where it redirects and the session cookie it sets. */
  async function webLogin(identifier: string, password: string) {
    const csrf = await handlers.GET(new NextRequest(`${ORIGIN}/api/auth/csrf`));
    const { csrfToken } = (await csrf.json()) as { csrfToken: string };
    const response = await handlers.POST(
      new NextRequest(`${ORIGIN}/api/auth/callback/credentials`, {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          cookie: csrf.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "),
        },
        body: new URLSearchParams({ csrfToken, identifier, password }),
      })
    );
    const session = response.headers.getSetCookie().find((c) => /session-token=[^;]/.test(c));
    return { location: response.headers.get("location") ?? "", session };
  }

  it("a web sign-in gets no session", async () => {
    const user = await makeMember();
    expect((await webLogin(user.email!, OLD)).session).toBeDefined();
    const link = vi.mocked(sendNewSignInEmail).mock.lastCall![1].notMeToken;

    afterNextPasswordCheck(async () => expectOk(await confirmNotMe(link, ip())));
    const { location, session } = await webLogin(user.email!, OLD);
    expect(session).toBeUndefined();
    expect(location).toContain("error=CredentialsSignin");
    expect(await prisma.webSession.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
  });

  it("no session starts for an earlier version of the account", async () => {
    const user = await makeMember();
    const { sessionVersion } = await account(user);
    await pressNotMe(user);
    expect(await startWebSession(user.id, CLIENT, sessionVersion)).toBeNull();
    expect(await startWebSession(user.id, CLIENT, sessionVersion + 1)).not.toBeNull();
  });

  it("a password change saves nothing and keeps the reset link", async () => {
    const user = await makeMember();
    const link = await notMeLink(user);
    const other = "another-Horse-battery-staple-92";

    afterNextPasswordCheck(async () => expectOk(await confirmNotMe(link, ip())));
    expectFail(await changePassword(user.id, { currentPassword: OLD, password: other, confirm: other }), "INVALID");
    expect((await verifyPasswordLogin(user.email!, other, ip())).ok).toBe(false);
    expectOk(await reset());
  });
});

describe("getting back in", () => {
  it("works at once with the new password, also after 10 failed tries", async () => {
    const user = await makeMember();
    await pressNotMe(user);
    for (let i = 0; i < 10; i++) await verifyPasswordLogin(user.email!, OLD, ip());
    expect(await isRateLimited(loginAccountRateLimit, `user:${user.id}`)).toBe(true);

    expectOk(await reset());
    expect((await verifyPasswordLogin(user.email!, STRONG, ip())).ok).toBe(true);
    expect((await verifyPasswordLogin(user.email!, OLD, ip())).ok).toBe(false);
  });

  it("an older link does nothing after a reset", async () => {
    const user = await makeMember();
    const older = await notMeLink(user);
    await prisma.verificationToken.create({
      data: { identifier: `password-reset:${user.id}`, token: hashEmailToken("reset-token-for-this-test"), expires: new Date(Date.now() + 60_000) },
    });
    expectOk(await resetPassword("reset-token-for-this-test", { password: STRONG, confirm: STRONG }));

    expectFail(await confirmNotMe(older, ip()), "NOT_FOUND");
    expect((await verifyPasswordLogin(user.email!, STRONG, ip())).ok).toBe(true);
  });

  it("an older link still works after a password change in Settings", async () => {
    const user = await makeMember();
    const older = await notMeLink(user);
    expectOk(await changePassword(user.id, { currentPassword: OLD, password: STRONG, confirm: STRONG }));

    expect(expectOk(await confirmNotMe(older, ip()))).toEqual({ next: "reset" });
    expect((await verifyPasswordLogin(user.email!, STRONG, ip())).ok).toBe(false);
  });

  it("keeps an account without a password on its linked sign-in", async () => {
    const user = await makeUser();
    expect(await pressNotMe(user)).toEqual({ next: "linked" });
    expect((await account(user)).passwordHash).toBeNull();
    expect(sendPasswordResetEmail).toHaveBeenCalledWith(user.email, expect.any(String), expect.any(Number));
  });

  it("keeps the password when the contact address is no longer the one the link went to", async () => {
    const user = await makeMember();
    const link = await notMeLink(user);
    const token = newEmailToken();
    await prisma.verificationToken.create({
      data: { identifier: changeIdentifier("contact", user.id, "moved@example.com"), token: hashEmailToken(token), expires: new Date(Date.now() + 60_000) },
    });
    expectOk(await confirmEmailChange(user.id, token));

    expect(expectOk(await confirmNotMe(link, ip()))).toEqual({ next: "log_in" });
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    expect(await prisma.webSession.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
    expect((await verifyPasswordLogin(user.username!, OLD, ip())).ok).toBe(true);

    // A link sent to the new address works as usual.
    expect(await pressNotMe(user)).toEqual({ next: "reset" });
  });
});
