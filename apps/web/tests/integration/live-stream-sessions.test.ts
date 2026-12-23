import type { JWT } from "next-auth/jwt";
import { encode } from "next-auth/jwt";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StreamEvent } from "@aresocial/shared/api";

/**
 * Live streams and the session behind them (#458), through the real routes:
 * an ended session gets nothing more, and the devices that stay signed in
 * keep their updates. Redis is reached through a proxy, so a test can take
 * it away.
 */
const { jar, proxy } = await vi.hoisted(async () => {
  const { redisProxy } = await import("../helpers/redis-proxy");
  const proxy = await redisProxy(process.env.REDIS_URL!);
  // Before the imports: they read these when they load.
  process.env.REDIS_URL = proxy.url;
  process.env.AUTH_URL = "http://localhost:3000";
  return { jar: new Map<string, string>(), proxy };
});

/** The browser's cookies. */
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ "user-agent": "stream-tests", cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") }),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void jar.set(name, value),
  }),
}));

import { GET as webStream } from "@/app/api/stream/route";
import { GET as appStream } from "@/app/api/v1/stream/route";
import { sendNewSignInEmail, sendPasswordResetEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { publishEvent, signalUnread } from "@/lib/realtime/bus";
import { requestAccountDeletion } from "@/lib/services/account-deletion";
import { finalizeAccountDeletion } from "@/lib/services/account-deletion-final";
import { sendMessage } from "@/lib/services/messages";
import { mobileLogout, mobileLogoutEverywhere, mobileRefresh, REFRESH_REUSE_GRACE_MS } from "@/lib/services/mobile-auth";
import { confirmNotMe } from "@/lib/services/not-me";
import { requestPasswordReset, resetPassword } from "@/lib/services/password-reset";
import { checkSessionToken } from "@/lib/services/session-version";
import { endOtherSessions, endSession, endWebSession } from "@/lib/services/sessions";
import { changePassword } from "@/lib/services/settings";
import { confirmMethod, disableTwoFactor, startTotpSetup } from "@/lib/services/two-factor";
import { totpCode, totpStep } from "@/lib/two-factor/totp";
import { ctx, freshIp, makeAppUser, PASSWORD, request, signInAs } from "./api-helpers";
import { addAuthenticatorApp, expectOk, makeUser, TEST_TOTP_SECRET } from "./factories";

const COOKIE = "authjs.session-token";
const NEW_PASSWORD = "correct-Horse-battery-staple-91";
const newPassword = { currentPassword: PASSWORD, password: NEW_PASSWORD, confirm: NEW_PASSWORD };
const code = (secret = TEST_TOTP_SECRET) => totpCode(secret, totpStep(Date.now()));

type Live = { text: () => string; closed: () => boolean };
const aborts: AbortController[] = [];

function read(response: Response): Live {
  expect(response.status).toBe(200);
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let closed = false;
  void (async () => {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return void (closed = true);
      text += decoder.decode(value, { stream: true });
    }
  })().catch(() => (closed = true));
  return { text: () => text, closed: () => closed };
}

function signal() {
  const abort = new AbortController();
  aborts.push(abort);
  return abort.signal;
}

/** A browser that signs in and opens its stream with its cookie. */
async function browser(userId: string) {
  const token = (await checkSessionToken({ id: userId, sub: userId }, { signedIn: true, trigger: "signIn" })) as JWT & { sid: string };
  jar.clear();
  jar.set(COOKIE, await encode({ token, secret: process.env.AUTH_SECRET!, salt: COOKIE }));
  const live = read(await webStream(new Request("http://localhost:3000/api/stream", { signal: signal() })));
  return { ...live, sid: token.sid };
}

/** A phone that signs in and opens its stream with its access token. */
async function phone(user: { id: string; email: string | null }) {
  const { accessToken, refreshToken } = await signInAs(user);
  const live = read(await appStream(request("/api/v1/stream", { token: accessToken }, { signal: signal() }), ctx()));
  return { ...live, refreshToken, sessionId: refreshToken.split(".")[0]! };
}

const messageEvent = (body: string): StreamEvent => ({
  type: "message",
  message: { id: body, conversationId: "c1", senderId: "u2", body, createdAt: new Date().toISOString(), state: "visible" },
});

/** Sends until every stream has it: a new stream needs a moment to subscribe. */
const reaches = (userId: string, body: string, ...streams: Live[]) =>
  vi.waitFor(
    async () => {
      await publishEvent([userId], messageEvent(body));
      await new Promise((r) => setTimeout(r, 50));
      for (const s of streams) expect(s.text()).toContain(body);
    },
    { timeout: 10_000, interval: 50 },
  );

/** After the session ended, the next event closes the stream and isn't in it. */
async function getsNothing(userId: string, ...streams: Live[]) {
  const before = streams.map((s) => s.text());
  await publishEvent([userId], messageEvent("after-the-end"));
  await signalUnread([userId]);
  await vi.waitFor(() => expect(streams.map((s) => s.closed())).toEqual(streams.map(() => true)), { timeout: 5_000 });
  expect(streams.map((s) => s.text())).toEqual(before);
}

type Setup = {
  user: Awaited<ReturnType<typeof makeAppUser>>;
  web: Awaited<ReturnType<typeof browser>>;
  app: Awaited<ReturnType<typeof phone>>;
};

/** One browser and one phone, both live and past their first unread counts. */
async function twoDevices(user?: Setup["user"]): Promise<Setup> {
  user ??= await makeAppUser();
  const web = await browser(user.id);
  const app = await phone(user);
  await reaches(user.id, "before", web, app);
  await vi.waitFor(() => [web, app].forEach((s) => expect(s.text()).toContain("event: unread")));
  return { user, web, app };
}

beforeEach(() => jar.clear());
afterEach(async () => {
  aborts.splice(0).forEach((abort) => abort.abort());
  await proxy.start();
});
afterAll(() => proxy.stop());

describe("every device signed out", () => {
  const ways: Record<string, (s: Setup) => Promise<unknown>> = {
    "log out everywhere": async ({ user }) => mobileLogoutEverywhere(user.id),
    "password reset": async ({ user }) => {
      expectOk(await requestPasswordReset({ email: user.email }, freshIp()));
      const token = vi.mocked(sendPasswordResetEmail).mock.lastCall![1];
      expectOk(await resetPassword(token, { password: NEW_PASSWORD, confirm: NEW_PASSWORD }));
    },
    "password changed elsewhere": async ({ user }) => expectOk(await changePassword(user.id, newPassword)),
    "two-factor turned on elsewhere": async ({ user }) => {
      const { secret } = expectOk(await startTotpSetup(user.id, { password: PASSWORD }));
      expectOk(await confirmMethod(user.id, "totp", { code: code(secret) }, null));
    },
    "this wasn't me": async () => {
      const { notMeToken } = vi.mocked(sendNewSignInEmail).mock.lastCall![1];
      expectOk(await confirmNotMe(notMeToken, freshIp()));
    },
    "account deletion requested": async ({ user }) =>
      expectOk(await requestAccountDeletion(user.id, { confirmUsername: user.username, password: PASSWORD })),
    "account deleted": async ({ user }) => {
      await prisma.user.update({ where: { id: user.id }, data: { deletionScheduledAt: new Date(Date.now() - 1000) } });
      expect(await finalizeAccountDeletion(user.id)).toBe(true);
    },
  };

  it.each(Object.entries(ways))("%s", async (_name, end) => {
    const setup = await twoDevices();
    await end(setup);
    await getsNothing(setup.user.id, setup.web, setup.app);
  });

  it("two-factor turned off elsewhere", async () => {
    const user = await makeAppUser();
    await addAuthenticatorApp(user);
    const { web, app } = await twoDevices(user);
    expectOk(await disableTwoFactor(user.id, { password: PASSWORD, code: code() }, null));
    await getsNothing(user.id, web, app);
  });
});

describe("one device signed out, the other keeps its updates", () => {
  const web: Record<string, (s: Setup) => Promise<unknown>> = {
    "Settings → Devices": async ({ user, web }) => expectOk(await endSession(user.id, "web", web.sid)),
    "signing out": async ({ web }) => endWebSession(web.sid, "LOGOUT"),
    "Sign out all, from the phone": async ({ user, app }) =>
      expectOk(await endOtherSessions(user.id, { kind: "mobile", id: app.sessionId })),
    "password changed on the phone": async ({ user, app }) =>
      expectOk(await changePassword(user.id, newPassword, { mobileSessionId: app.sessionId })),
    "two-factor turned on from the phone": async ({ user, app }) => {
      const { secret } = expectOk(await startTotpSetup(user.id, { password: PASSWORD }));
      expectOk(await confirmMethod(user.id, "totp", { code: code(secret) }, { kind: "mobile", id: app.sessionId }));
    },
  };
  it.each(Object.entries(web))("browser: %s", async (_name, end) => {
    const setup = await twoDevices();
    await end(setup);
    await getsNothing(setup.user.id, setup.web);
    await reaches(setup.user.id, "still-here", setup.app);
    expect(setup.app.closed()).toBe(false);
  });

  const app: Record<string, (s: Setup) => Promise<unknown>> = {
    "Settings → Devices": async ({ user, app }) => expectOk(await endSession(user.id, "mobile", app.sessionId)),
    "signing out": async ({ app }) => expectOk(await mobileLogout({ refreshToken: app.refreshToken })),
    "a reused refresh token": async ({ app }) => {
      expectOk(await mobileRefresh({ refreshToken: app.refreshToken }, freshIp()));
      // Outside the window in which a repeated refresh is allowed.
      await prisma.mobileSession.update({ where: { id: app.sessionId }, data: { rotatedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 60_000) } });
      expect(await mobileRefresh({ refreshToken: app.refreshToken }, freshIp())).toMatchObject({ ok: false });
    },
    "Sign out all, from the browser": async ({ user, web }) =>
      expectOk(await endOtherSessions(user.id, { kind: "web", id: web.sid })),
    "password changed in the browser": async ({ user, web }) =>
      expectOk(await changePassword(user.id, newPassword, { webSessionId: web.sid })),
  };
  it.each(Object.entries(app))("phone: %s", async (_name, end) => {
    const setup = await twoDevices();
    await end(setup);
    await getsNothing(setup.user.id, setup.app);
    await reaches(setup.user.id, "still-here", setup.web);
    expect(setup.web.closed()).toBe(false);
  });
});

it("a real message reaches only the device still signed in", async () => {
  const { user, web, app } = await twoDevices();
  const friend = await makeUser();
  expectOk(await endSession(user.id, "web", web.sid));
  expectOk(await sendMessage(friend.id, user.id, "Are you there?"));
  await vi.waitFor(() => {
    expect(app.text()).toContain("Are you there?");
    expect(web.closed()).toBe(true);
  });
  expect(web.text()).not.toContain("Are you there?");
});

it("works the same without Redis", async () => {
  const { user, web, app } = await twoDevices();
  await proxy.stop();
  await reaches(user.id, "without-redis", web, app);
  expectOk(await endSession(user.id, "web", web.sid));
  await getsNothing(user.id, web);
  await reaches(user.id, "still-here", app);
});
