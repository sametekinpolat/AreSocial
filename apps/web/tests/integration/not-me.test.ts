import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import { sendNewSignInEmail, sendPasswordResetEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { mobileLogin } from "@/lib/services/mobile-auth";
import { checkNotMeToken, confirmNotMe } from "@/lib/services/not-me";
import { NOT_ME_TTL_DAYS } from "@/lib/services/sessions";
import { checkSessionToken } from "@/lib/services/session-version";
import { hashEmailToken } from "@/lib/tokens";
import { expectFail, expectOk, makeUser } from "./factories";

/**
 * The new sign-in email and "This wasn't me" (#266). Mail is mocked
 * (setup.ts); the token is read from the email's arguments.
 */

const PASSWORD = "old-Password-for-tests-1";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SWEDEN = { ip: "89.160.20.112", userAgent: CHROME };
let ipSeq = 0;
const ip = () => `10.88.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

const makePasswordUser = async () => makeUser({ passwordHash: await bcrypt.hash(PASSWORD, 4) });

const webSignIn = (userId: string, extra: { previousSid?: string; notify?: boolean } = {}) =>
  checkSessionToken({ id: userId }, { signedIn: true, trigger: "signIn", client: SWEDEN, ...extra }).then((t) => t!);

type Alert = Parameters<typeof sendNewSignInEmail>[1];
const lastAlert = () => vi.mocked(sendNewSignInEmail).mock.calls.at(-1) as [string, Alert];

describe("the new sign-in email", () => {
  it("goes out for a web sign-in with the browser, place and a 14-day \"This wasn't me\" token", async () => {
    const user = await makePasswordUser();
    const token = await webSignIn(user.id);

    expect(sendNewSignInEmail).toHaveBeenCalledTimes(1);
    const [to, alert] = lastAlert();
    expect(to).toBe(user.email);
    expect(alert).toMatchObject({
      label: "Chrome on Windows",
      kind: "web",
      origin: "Linköping, Sweden · Bredband2 AB · 89.160.20.112",
      notMeDays: NOT_ME_TTL_DAYS,
    });
    const row = await prisma.webSession.findUniqueOrThrow({ where: { id: token.sid! } });
    // Only the hash is stored.
    expect(row.notMeTokenHash).toBe(hashEmailToken(alert.notMeToken));
    const days = (row.notMeExpiresAt!.getTime() - row.createdAt.getTime()) / 86_400_000;
    expect(Math.round(days)).toBe(14);
  });

  it("goes out for an app sign-in", async () => {
    const user = await makePasswordUser();
    expectOk(await mobileLogin({ identifier: user.email, password: PASSWORD, deviceName: "Pixel 8", platform: "android" }, ip()));
    expect(lastAlert()[1]).toMatchObject({ label: "Pixel 8 (Android)", kind: "mobile" });
  });

  it("isn't sent right after sign-up, nor when the browser keeps its session (connecting GitHub)", async () => {
    const user = await makePasswordUser();
    await webSignIn(user.id, { notify: false });
    expect(sendNewSignInEmail).not.toHaveBeenCalled();

    const first = await webSignIn(user.id);
    vi.mocked(sendNewSignInEmail).mockClear();
    const again = await webSignIn(user.id, { previousSid: first.sid });
    expect(again.sid).toBe(first.sid);
    expect(sendNewSignInEmail).not.toHaveBeenCalled();
    expect(await prisma.webSession.count({ where: { userId: user.id } })).toBe(2);
  });

  it("doesn't let a sign-in adopt someone else's session", async () => {
    const user = await makePasswordUser();
    const other = await makePasswordUser();
    const theirs = await webSignIn(other.id);
    const mine = await webSignIn(user.id, { previousSid: theirs.sid });
    expect(mine.sid).not.toBe(theirs.sid);
  });
});

describe("\"This wasn't me\"", () => {
  async function setUp() {
    const user = await makePasswordUser();
    const other = await webSignIn(user.id);
    expectOk(await mobileLogin({ identifier: user.email, password: PASSWORD, deviceName: "Pixel 8", platform: "android" }, ip()));
    const intruder = await webSignIn(user.id);
    return { user, other, intruder, token: lastAlert()[1].notMeToken };
  }

  it("shows the sign-in without changing anything", async () => {
    const { user, token } = await setUp();
    expect(expectOk(await checkNotMeToken(token, ip()))).toMatchObject({
      label: "Chrome on Windows",
      origin: "Linköping, Sweden · Bredband2 AB · 89.160.20.112",
    });
    expect(await prisma.webSession.count({ where: { userId: user.id, revokedAt: null } })).toBe(2);
  });

  it("ends every web and app session, raises the session version and sends a reset link", async () => {
    const { user, other, intruder, token } = await setUp();

    expectOk(await confirmNotMe(token, ip()));
    expect(await prisma.webSession.count({ where: { userId: user.id, revokedReason: "NOT_ME" } })).toBe(2);
    expect(await prisma.mobileSession.count({ where: { userId: user.id, revokedReason: "NOT_ME" } })).toBe(1);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).sessionVersion).toBe(1);
    expect(sendPasswordResetEmail).toHaveBeenCalledWith(user.email, expect.any(String), expect.any(Number));
    for (const t of [other, intruder]) {
      expect(await checkSessionToken({ ...t }, { signedIn: false, client: SWEDEN })).toBeNull();
    }
    // Every link of the account is spent.
    expect(await prisma.webSession.count({ where: { userId: user.id, notMeTokenHash: { not: null } } })).toBe(0);
  });

  it("works once", async () => {
    const { token } = await setUp();
    expectOk(await confirmNotMe(token, ip()));
    expectFail(await confirmNotMe(token, ip()), "NOT_FOUND");
    expectFail(await checkNotMeToken(token, ip()), "NOT_FOUND");
  });

  it("expires after 14 days", async () => {
    const { token } = await setUp();
    const later = new Date(Date.now() + (NOT_ME_TTL_DAYS + 1) * 86_400_000);
    expectFail(await checkNotMeToken(token, ip(), later), "NOT_FOUND");
    expectFail(await confirmNotMe(token, ip(), later), "NOT_FOUND");
  });

  it("refuses made-up tokens", async () => {
    await setUp();
    for (const bad of [undefined, "", "short", "x".repeat(43), "y".repeat(500)]) {
      expectFail(await confirmNotMe(bad, ip()), "NOT_FOUND");
    }
  });
});
