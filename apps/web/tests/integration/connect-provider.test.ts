import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { decode, encode, type JWT } from "next-auth/jwt";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { handlers } from "@/auth";
import type { Prisma } from "@/generated/prisma/client";
import { sendNewSignInEmail, sendPasswordResetEmail, sendSignInMethodEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { requestAccountDeletion } from "@/lib/services/account-deletion";
import { mobileLogoutEverywhere } from "@/lib/services/mobile-auth";
import { confirmNotMe } from "@/lib/services/not-me";
import { issueNotMeToken } from "@/lib/services/sessions";
import { requestPasswordReset, resetPassword } from "@/lib/services/password-reset";
import { checkBrowserSession, checkSessionToken } from "@/lib/services/session-version";
import { endOtherSessions, endSession, endWebSession } from "@/lib/services/sessions";
import { changePassword } from "@/lib/services/settings";
import { isConnectProof, providerSignInError, startConnect } from "@/lib/services/sign-in-methods";
import { disableTwoFactor } from "@/lib/services/two-factor";
import { totpCode, totpStep } from "@/lib/two-factor/totp";
import { addAuthenticatorApp, expectFail, expectOk, makeUser, TEST_TOTP_SECRET } from "./factories";

/**
 * Connecting GitHub needs an active session and the password (#392). The
 * second half goes through Auth.js's real routes; only GitHub is faked.
 */

const ORIGIN = "http://localhost:3000";
const { jar, github } = vi.hoisted(() => {
  // auth.ts reads these when it loads.
  process.env.AUTH_URL = "http://localhost:3000";
  process.env.AUTH_GITHUB_ID = "test-client";
  process.env.AUTH_GITHUB_SECRET = "test-secret";
  return { jar: new Map<string, string>(), github: { id: 4242 } };
});

/** The browser's cookies, for our code (next/headers) and for the requests below. */
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "connect-tests" }),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string, options?: { maxAge?: number }) =>
      options?.maxAge === 0 ? jar.delete(name) : jar.set(name, value),
  }),
}));

vi.mock("@/lib/github-fetch", () => ({
  githubIPv4Fetch: async () => Response.json({ access_token: "token", token_type: "bearer", scope: "" }),
  githubUserinfoRequest: async () => ({ id: github.id, login: "octo", name: "Octo", email: "octo@github.test", avatar_url: null }),
}));

const PASSWORD = "old-Password-for-tests-1";
const STRONG = "correct-Horse-battery-staple-91";
const SESSION = "authjs.session-token";
const PROOF = "aresocial.connect-proof";
let ipSeq = 0;
const ip = () => `10.92.0.${(ipSeq++ % 250) + 1}`;
const code = () => totpCode(TEST_TOTP_SECRET, totpStep(Date.now()));

async function makeMember() {
  return makeUser({ passwordHash: await bcrypt.hash(PASSWORD, 4) });
}

/** The token a browser holds right after signing in. */
async function signIn(userId: string) {
  const token = await checkSessionToken({ id: userId, sub: userId }, { signedIn: true, trigger: "signIn", notify: false });
  return token as JWT & { sid: string };
}

const prove = async (userId: string, sid: string, provider = "github") =>
  expectOk(await startConnect({ userId, sid, provider }, { password: PASSWORD })).proof;

beforeEach(() => {
  jar.clear();
  github.id = 4242;
});

/** Every way a session ends; each leaves the cookie readable. */
const endings: Record<string, (user: { id: string; email: string | null; username: string | null }, sid: string) => Promise<unknown>> = {
  "signing out": (_, sid) => endWebSession(sid, "LOGOUT"),
  "Settings → Devices": async (user, sid) => expectOk(await endSession(user.id, "web", sid)),
  "Sign out all": async (user) => expectOk(await endOtherSessions(user.id, null)),
  "logging out everywhere": (user) => mobileLogoutEverywhere(user.id),
  "a password change": async (user) =>
    expectOk(await changePassword(user.id, { currentPassword: PASSWORD, password: STRONG, confirm: STRONG })),
  "a password reset": async (user) => {
    expectOk(await requestPasswordReset({ email: user.email }, ip()));
    expectOk(await resetPassword(vi.mocked(sendPasswordResetEmail).mock.lastCall![1], { password: STRONG, confirm: STRONG }));
  },
  "a two-factor change": async (user) => {
    await addAuthenticatorApp(user);
    expectOk(await disableTwoFactor(user.id, { password: PASSWORD, code: code() }, null));
  },
  "“This wasn't me”": async (user, sid) => expectOk(await confirmNotMe(await issueNotMeToken("web", sid, user.id), ip())),
  "a deletion request": async (user) =>
    expectOk(await requestAccountDeletion(user.id, { confirmUsername: user.username, password: PASSWORD })),
};

describe("checkBrowserSession", () => {
  it("accepts an active session", async () => {
    const user = await makeMember();
    const token = await signIn(user.id);
    expect(await checkBrowserSession(token)).toEqual({ status: "active", userId: user.id, sid: token.sid });
    expect(await checkBrowserSession(null)).toEqual({ status: "none" });
  });

  it.each(Object.keys(endings))("refuses the session after %s", async (how) => {
    const user = await makeMember();
    const token = await signIn(user.id);
    await endings[how](user, token.sid);
    expect(await checkBrowserSession(token)).toEqual({ status: "ended", userId: user.id });
  });

  it("refuses a missing session row, someone else's, and an old version within the recheck interval", async () => {
    const [ada, bob] = [await makeMember(), await makeMember()];
    const token = await signIn(ada.id);
    expect(await checkBrowserSession({ ...token, sid: undefined })).toMatchObject({ status: "ended" });
    expect(await checkBrowserSession({ ...token, sid: (await signIn(bob.id)).sid })).toMatchObject({ status: "ended" });

    await prisma.user.update({ where: { id: ada.id }, data: { sessionVersion: { increment: 1 } } });
    expect(await checkBrowserSession(token)).toMatchObject({ status: "ended" });
  });

  it("tells an account waiting for deletion apart, and it can't connect", async () => {
    const user = await makeMember();
    await prisma.user.update({ where: { id: user.id }, data: { deletionScheduledAt: new Date(Date.now() + 86_400_000) } });
    const token = await signIn(user.id);
    const session = await checkBrowserSession(token);
    expect(session).toEqual({ status: "deleting", userId: user.id });
    expect(
      await providerSignInError({ provider: "github", providerAccountId: "1", session, connectProof: await prove(user.id, token.sid) })
    ).toBe("OAuthNotLinked");
  });
});

describe("startConnect", () => {
  const connecting = (userId: string) => ({ userId, sid: "sid-1", provider: "github" });

  it("needs the password", async () => {
    const user = await makeMember();
    expectFail(await startConnect(connecting(user.id), {}), "INVALID");
    expectFail(await startConnect(connecting(user.id), { password: "wrong" }), "INVALID");
    expectOk(await startConnect(connecting(user.id), { password: PASSWORD }));
  });

  it("also needs a code when 2FA is on", async () => {
    const user = await makeMember();
    await addAuthenticatorApp(user);
    expectFail(await startConnect(connecting(user.id), { password: PASSWORD }), "INVALID");
    expectOk(await startConnect(connecting(user.id), { password: PASSWORD, code: code() }));
  });

  it("asks an account without a password to set one", async () => {
    const user = await makeUser();
    expect(await startConnect(connecting(user.id), { password: PASSWORD })).toMatchObject({
      code: "FORBIDDEN",
      error: "Set a password first.",
    });
  });

  it("gives a proof for that account, session and provider only, for a short time", async () => {
    const user = await makeMember();
    const mine = connecting(user.id);
    const proof = await prove(user.id, mine.sid);
    expect(isConnectProof(mine, proof)).toBe(true);
    expect(isConnectProof({ ...mine, userId: "someone-else" }, proof)).toBe(false);
    expect(isConnectProof({ ...mine, sid: "sid-2" }, proof)).toBe(false);
    expect(isConnectProof({ ...mine, provider: "microsoft-entra-id" }, proof)).toBe(false);
    expect(isConnectProof(mine, proof, Date.now() + AUTH_LIMITS.connectProofTtlMinutes * 60_000 + 1_000)).toBe(false);
    for (const bad of [undefined, "", "1.x", `${Date.now()}.`, `${Date.now()}.${proof.split(".")[1]}`]) {
      expect(isConnectProof(mine, bad)).toBe(false);
    }
  });
});

describe("Auth.js's callback", () => {
  function takeCookies(response: Response) {
    for (const cookie of response.headers.getSetCookie()) {
      const [pair, ...attributes] = cookie.split(";");
      const at = pair.indexOf("=");
      const [name, value] = [pair.slice(0, at), decodeURIComponent(pair.slice(at + 1))];
      const cleared = !value || attributes.some((a) => /^\s*max-age=0$/i.test(a) || /^\s*expires=Thu, 01 Jan 1970/i.test(a));
      if (cleared) jar.delete(name);
      else jar.set(name, value);
    }
    return response;
  }

  const send = (path: string, form?: Record<string, string>) => {
    const cookie = [...jar].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; ");
    const request = new NextRequest(`${ORIGIN}/api/auth${path}`, {
      headers: { cookie, ...(form ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
      ...(form ? { method: "POST", body: new URLSearchParams(form).toString() } : {}),
    });
    return form ? handlers.POST(request) : handlers.GET(request);
  };

  /** Starts GitHub's sign-in directly at Auth.js, as anyone can. */
  async function start() {
    const { csrfToken } = (await takeCookies(await send("/csrf")).json()) as { csrfToken: string };
    const toGithub = takeCookies(await send("/signin/github", { csrfToken, callbackUrl: "/settings/account" }));
    const url = new URL(toGithub.headers.get("location")!);
    expect(url.host).toBe("github.com");
    return url.searchParams.get("state");
  }

  /** GitHub sends the browser back; returns where it ends up. */
  async function comeBack(state: string | null) {
    const back = takeCookies(await send(`/callback/github?code=abc${state ? `&state=${state}` : ""}`));
    return back.headers.get("location")!.replace(ORIGIN, "");
  }

  async function openBrowser(userId: string) {
    const token = await signIn(userId);
    jar.set(SESSION, await encode({ token, secret: process.env.AUTH_SECRET!, salt: SESSION }));
    return token;
  }

  const sessionInJar = async () => decode({ token: jar.get(SESSION), secret: process.env.AUTH_SECRET!, salt: SESSION });
  const linkedTo = async () => (await prisma.account.findMany({ select: { userId: true } })).map((a) => a.userId);

  async function expectNothingHappened(sessions: number) {
    expect(await linkedTo()).toEqual([]);
    expect(await prisma.webSession.count()).toBe(sessions);
    expect(sendSignInMethodEmail).not.toHaveBeenCalled();
    expect(sendNewSignInEmail).not.toHaveBeenCalled();
  }

  it("connects from an active session with the proof, and keeps that session", async () => {
    const user = await makeMember();
    const { sid } = await openBrowser(user.id);
    jar.set(PROOF, await prove(user.id, sid));

    expect(await comeBack(await start())).toBe("/settings/account");
    expect(await linkedTo()).toEqual([user.id]);
    expect(await prisma.webSession.count()).toBe(1);
    expect((await sessionInJar())?.sid).toBe(sid);
    expect(sendSignInMethodEmail).toHaveBeenCalledWith(user.email, { change: "added", method: "GitHub" });
    // Used up in this browser.
    expect(jar.has(PROOF)).toBe(false);
  });

  it("links nothing from an active session that skipped the password", async () => {
    const user = await makeMember();
    await openBrowser(user.id);
    expect(await comeBack(await start())).toBe("/login?error=ConnectNotConfirmed");
    await expectNothingHappened(1);
    expect(jar.has(SESSION)).toBe(true);
  });

  it.each(Object.keys(endings))("links nothing after %s, even with the proof, and clears the cookie", async (how) => {
    const user = await makeMember();
    const { sid } = await openBrowser(user.id);
    jar.set(PROOF, await prove(user.id, sid));
    const state = await start();
    await endings[how](user, sid);
    vi.mocked(sendNewSignInEmail).mockClear();

    expect(await comeBack(state)).toBe("/login?error=SessionEnded");
    await expectNothingHappened(1);
    expect(jar.has(SESSION)).toBe(false);
  });

  it("links nothing when the session can't be checked", async () => {
    const user = await makeMember();
    const { sid } = await openBrowser(user.id);
    jar.set(PROOF, await prove(user.id, sid));
    const state = await start();
    const down = vi.spyOn(prisma.webSession, "findUnique").mockRejectedValue(new Error("database down"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await comeBack(state)).toContain("error=AccessDenied");
    } finally {
      down.mockRestore();
      log.mockRestore();
    }
    await expectNothingHappened(1);
  });

  it("refuses at the write when the session ends after the callback's own check", async () => {
    const user = await makeMember();
    const { sid } = await openBrowser(user.id);
    jar.set(PROOF, await prove(user.id, sid));
    const state = await start();
    // Runs between the signIn callback's check and the link.
    const real = prisma.user.findUnique.bind(prisma.user);
    const spy = vi.spyOn(prisma.user, "findUnique").mockImplementation(((args: Prisma.UserFindUniqueArgs) => {
      if (args.select?.emailVerified) return endWebSession(sid, "REVOKED").then(() => real(args));
      return real(args);
    }) as unknown as typeof real);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await comeBack(state)).toContain("error=");
    } finally {
      spy.mockRestore();
      log.mockRestore();
    }
    await expectNothingHappened(1);
  });

  it("signs in with a linked account without a password, also with that account's ended cookie", async () => {
    const user = await makeMember();
    await prisma.account.create({ data: { userId: user.id, type: "oauth", provider: "github", providerAccountId: "4242" } });
    expect(await comeBack(await start())).toBe("/settings/account");
    const first = await sessionInJar();
    expect(first?.id).toBe(user.id);

    await endWebSession(first!.sid, "REVOKED");
    expect(await comeBack(await start())).toBe("/settings/account");
    const second = await sessionInJar();
    expect(second?.id).toBe(user.id);
    expect(second?.sid).not.toBe(first?.sid);
  });

  it("clears another account's ended cookie, so the second try signs in", async () => {
    const [ada, bob] = [await makeMember(), await makeMember()];
    await prisma.account.create({ data: { userId: bob.id, type: "oauth", provider: "github", providerAccountId: "4242" } });
    const { sid } = await openBrowser(ada.id);
    await endWebSession(sid, "REVOKED");

    expect(await comeBack(await start())).toBe("/login?error=SessionEnded");
    expect(await comeBack(await start())).toBe("/settings/account");
    expect((await sessionInJar())?.id).toBe(bob.id);
  });

  it("still refuses a GitHub account that belongs to someone else", async () => {
    const [ada, bob] = [await makeMember(), await makeMember()];
    await prisma.account.create({ data: { userId: bob.id, type: "oauth", provider: "github", providerAccountId: "4242" } });
    const { sid } = await openBrowser(ada.id);
    jar.set(PROOF, await prove(ada.id, sid));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await comeBack(await start())).toContain("error=OAuthAccountNotLinked");
    log.mockRestore();
    expect(await linkedTo()).toEqual([bob.id]);
  });

  it("signs in nobody with an unlinked account", async () => {
    expect(await comeBack(await start())).toBe("/login?error=OAuthNotLinked");
    await expectNothingHappened(0);
    expect(await prisma.user.count()).toBe(0);
  });
});
