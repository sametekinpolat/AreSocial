import { NextRequest } from "next/server";
import { decode, encode, type JWT } from "next-auth/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError, MeResponse } from "@aresocial/shared/api";
import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { GET as streamRoute } from "@/app/api/stream/route";
import { GET as suggestRoute } from "@/app/api/search/suggest/route";
import { GET as unreadRoute } from "@/app/api/unread/route";
import { auth, handlers, unstable_update } from "@/auth";
import { prisma } from "@/lib/prisma";
import { checkSessionToken } from "@/lib/services/session-version";
import { endWebSession } from "@/lib/services/sessions";
import { isUnavailable, SessionCheckError } from "@/lib/unavailable";
import { ctx, json, makeAppUser, request, signInAs } from "./api-helpers";
import { makeUser } from "./factories";

/**
 * A session that can't be checked (#388), through the real Auth.js: refused,
 * but not signed out. The outage is a failing query; the database stays up.
 */

const ORIGIN = "http://localhost:3000";
const SESSION = "authjs.session-token";
const { jar } = vi.hoisted(() => {
  process.env.AUTH_URL = "http://localhost:3000";
  return { jar: new Map<string, string>() };
});

const cookieHeader = () => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "session-check-tests", cookie: cookieHeader(), host: "localhost:3000" }),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    // Auth.js removes a cookie by setting it empty.
    set: (name: string, value: string, options?: { maxAge?: number }) =>
      options?.maxAge === 0 || value === "" ? jar.delete(name) : jar.set(name, value),
  }),
}));

async function signIn() {
  const user = await makeUser();
  const token = (await checkSessionToken({ id: user.id, sub: user.id }, { signedIn: true, trigger: "signIn", notify: false })) as JWT & {
    sid: string;
  };
  jar.set(SESSION, await encode({ token, secret: process.env.AUTH_SECRET!, salt: SESSION }));
  return { user, sid: token.sid };
}

const down = () => vi.spyOn(prisma.webSession, "findUnique").mockRejectedValue(new Error("timeout exceeded when trying to connect"));
/** What the browser asks for on load, on focus and every few minutes. */
const refetch = () => handlers.GET(new NextRequest(`${ORIGIN}/api/auth/session`, { headers: { cookie: cookieHeader() } }));

beforeEach(() => {
  jar.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => void vi.restoreAllMocks());

describe("while the session can't be checked", () => {
  it("auth() throws instead of answering “signed out”, and works again afterwards", async () => {
    const { user } = await signIn();
    expect((await auth())?.user?.id).toBe(user.id);

    const outage = down();
    await expect(auth()).rejects.toBeInstanceOf(SessionCheckError);
    expect(jar.has(SESSION)).toBe(true);

    outage.mockRestore();
    expect((await auth())?.user?.id).toBe(user.id);
  });

  it("any error counts, not only a known database error", async () => {
    await signIn();
    vi.spyOn(prisma.webSession, "findUnique").mockRejectedValue(new Error("something new"));
    await expect(auth()).rejects.toBeInstanceOf(SessionCheckError);
  });

  it("a failed recheck of the account is no answer either", async () => {
    const { user } = await signIn();
    jar.set(SESSION, await encode({
      token: { ...(await tokenOf()), checkedAt: 0 },
      secret: process.env.AUTH_SECRET!,
      salt: SESSION,
    }));
    const outage = vi.spyOn(prisma.user, "findUnique").mockRejectedValue(new Error("database down"));
    await expect(auth()).rejects.toBeInstanceOf(SessionCheckError);
    outage.mockRestore();
    expect((await auth())?.user?.id).toBe(user.id);
  });

  it("the browser's session request keeps the cookie and names nobody", async () => {
    await signIn();
    down();
    const response = await refetch();
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await response.json()).toEqual({ unchecked: true, expires: "" });
  });

  it("a refresh after a settings change keeps the cookie", async () => {
    const { user } = await signIn();
    const outage = down();
    await expect(unstable_update({})).rejects.toBeInstanceOf(SessionCheckError);
    outage.mockRestore();
    expect(jar.has(SESSION)).toBe(true);
    expect((await auth())?.user?.id).toBe(user.id);
  });

  it("the web's routes answer 503, not 401 or a guest's view", async () => {
    await signIn();
    down();
    for (const response of [
      await unreadRoute(),
      await streamRoute(new Request(`${ORIGIN}/api/stream`)),
      await suggestRoute(new NextRequest(`${ORIGIN}/api/search/suggest?q=chess`)),
    ]) {
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: UNAVAILABLE_MESSAGE });
    }
  });

  it("two requests at once don't mix up their answers", async () => {
    const { user } = await signIn();
    const real = prisma.webSession.findUnique.bind(prisma.webSession);
    vi.spyOn(prisma.webSession, "findUnique")
      .mockRejectedValueOnce(new Error("database down"))
      .mockImplementation(real as typeof prisma.webSession.findUnique);
    const results = await Promise.allSettled([auth(), auth()]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(results.find((r) => r.status === "fulfilled")).toMatchObject({ value: { user: { id: user.id } } });
  });
});

describe("answers stay answers", () => {
  it("an ended session is null, and its cookie goes with the reason left behind", async () => {
    const { sid } = await signIn();
    await endWebSession(sid, "PASSWORD_CHANGED");
    expect(await auth()).toBeNull();

    const response = await refetch();
    expect(await response.json()).toBeNull();
    expect(response.headers.getSetCookie().some((c) => c.startsWith(`${SESSION}=;`) && /max-age=0/i.test(c))).toBe(true);
    expect(jar.get("aresocial.signed-out")).toBe("password_changed");
  });

  it("a session that ended during an outage is refused right after it", async () => {
    const { sid } = await signIn();
    const outage = down();
    await expect(auth()).rejects.toBeInstanceOf(SessionCheckError);
    await endWebSession(sid, "REVOKED");
    outage.mockRestore();
    expect(await auth()).toBeNull();
  });

  it("no cookie or an unreadable one is a guest, also during an outage", async () => {
    down();
    expect(await auth()).toBeNull();
    jar.set(SESSION, "not-a-token");
    expect(await auth()).toBeNull();
  });
});

describe("the app's API", () => {
  it("answers 503 with the same message, and the token still works afterwards", async () => {
    const user = await makeAppUser();
    const { accessToken } = await signInAs(user);
    const me = () => meRoute(request("/api/v1/me", { token: accessToken }), ctx());

    const outage = vi.spyOn(prisma.mobileSession, "findUnique").mockRejectedValue(new Error("Connection terminated unexpectedly"));
    const response = await me();
    expect(response.headers.get("retry-after")).toBe("5");
    expect(await json<ApiError>(response, 503)).toEqual({ error: { code: "UNAVAILABLE", message: UNAVAILABLE_MESSAGE } });

    outage.mockRestore();
    expect((await json<MeResponse>(await me(), 200)).user.id).toBe(user.id);
  });
});

it("a query Postgres cancels for taking too long counts as unavailable", async () => {
  const errors = await Promise.all([
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout = 100`;
      await tx.$queryRaw`SELECT 1 FROM pg_sleep(2)`;
    }).catch((error: unknown) => error),
    // A cancelled model query, held up by a lock.
    lockedOut(),
  ]);
  for (const error of errors) expect(isUnavailable(error), String(error)).toBe(true);
});

/** The error of an update that waits for another transaction's row lock for too long. */
async function lockedOut(): Promise<unknown> {
  const user = await makeUser();
  return prisma.$transaction(async (holder) => {
    await holder.user.update({ where: { id: user.id }, data: { name: "Held" } });
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout = 100`;
      await tx.user.update({ where: { id: user.id }, data: { name: "Late" } });
    }).then(() => null, (error: unknown) => error);
  });
}

async function tokenOf(): Promise<JWT> {
  return (await decode({ token: jar.get(SESSION)!, secret: process.env.AUTH_SECRET!, salt: SESSION }))!;
}
