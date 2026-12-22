import bcrypt from "bcryptjs";
import type { JWT } from "next-auth/jwt";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { finalizeAccountDeletion } from "@/lib/services/account-deletion-final";
import { mobileLogin, mobileLogoutEverywhere } from "@/lib/services/mobile-auth";
import { checkSessionToken } from "@/lib/services/session-version";
import {
  checkWebSession,
  endOtherSessions,
  endSession,
  endWebSession,
  listSessions,
  WEB_SESSION_MAX_AGE_S,
  WEB_SESSION_TOUCH_MS,
  webSessionEndReason,
  type ClientInfo,
} from "@/lib/services/sessions";
import { changePassword } from "@/lib/services/settings";
import type { DeviceSessionsResponse } from "@aresocial/shared/sessions";
import { GET as listRoute } from "@/app/api/v1/me/sessions/route";
import { DELETE as endRoute } from "@/app/api/v1/me/sessions/[kind]/[id]/route";
import { POST as signOutAllRoute } from "@/app/api/v1/me/sessions/sign-out-all/route";
import { ctx, errorCode, json, makeAppUser, postJson, request as apiRequest, signInAs } from "./api-helpers";
import { expectFail, expectOk, makeUser } from "./factories";

/**
 * Settings → Devices (#266): web sessions next to phones, ended at once,
 * kept after they end. Locations come from MaxMind's test databases
 * (tests/fixtures/geoip): 89.160.20.112 is Linköping, Sweden on Bredband2.
 */

const PASSWORD = "old-Password-for-tests-1";
const STRONG = "correct-Horse-battery-staple-91";
const CHROME_WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SWEDEN: ClientInfo = { ip: "89.160.20.112", userAgent: CHROME_WINDOWS };
const LONDON: ClientInfo = { ip: "81.2.69.142", userAgent: CHROME_WINDOWS };

const makePasswordUser = async () => makeUser({ passwordHash: await bcrypt.hash(PASSWORD, 4) });

/** What auth.ts's jwt callback does on a browser sign-in. */
async function webSignIn(userId: string, client: ClientInfo = SWEDEN): Promise<JWT> {
  const token = await checkSessionToken({ id: userId }, { signedIn: true, trigger: "signIn", client });
  return token!;
}

/** The same browser on a later request. */
const visit = (token: JWT, client: ClientInfo = SWEDEN, now = Date.now()) =>
  checkSessionToken({ ...token }, { signedIn: false, client, now });

let ipSeq = 0;
async function phoneSignIn(user: { email: string | null }) {
  const data = expectOk(
    await mobileLogin(
      { identifier: user.email, password: PASSWORD, deviceName: "Pixel 8", platform: "android" },
      `89.160.20.${112 + (ipSeq++ % 2) * 16}`
    )
  );
  if (data.status !== "signed_in") throw new Error("Expected sign-in, got a two-factor challenge");
  return data.refreshToken.split(".")[0];
}

const webRow = (id: string) => prisma.webSession.findUniqueOrThrow({ where: { id } });

describe("web sign-in", () => {
  it("records the session with its address, place, network and browser", async () => {
    const user = await makePasswordUser();
    const token = await webSignIn(user.id);

    expect(token.sid).toEqual(expect.any(String));
    expect(await webRow(token.sid!)).toMatchObject({
      userId: user.id,
      signInIp: "89.160.20.112",
      lastIp: "89.160.20.112",
      city: "Linköping",
      country: "Sweden",
      network: "Bredband2 AB",
      userAgent: CHROME_WINDOWS,
      revokedAt: null,
    });
  });

  it("stores no address when the request has none it can trust", async () => {
    const user = await makePasswordUser();
    const token = await webSignIn(user.id, { ip: "127.0.0.1", userAgent: null });
    expect(await webRow(token.sid!)).toMatchObject({ signInIp: null, lastIp: null, city: null, country: null, network: null });
  });
});

describe("every web request", () => {
  it("refuses tokens from before #266, which carry no session id", async () => {
    const user = await makePasswordUser();
    expect(await visit({ id: user.id })).toBeNull();
    expect(await visit({ id: user.id, sid: "not-a-session" })).toBeNull();
  });

  it("refuses another account's session id", async () => {
    const user = await makePasswordUser();
    const other = await makePasswordUser();
    const token = await webSignIn(user.id);
    expect(await visit({ ...token, id: other.id })).toBeNull();
  });

  it("signs a browser out on its next request once its session ends, with no recheck delay", async () => {
    const user = await makePasswordUser();
    const token = await webSignIn(user.id);
    expect(await visit(token)).not.toBeNull();

    expectOk(await endSession(user.id, "web", token.sid));
    // Within the 5-minute account recheck, and still refused.
    expect(await visit(token, SWEDEN, token.checkedAt! + 1)).toBeNull();
  });

  it("writes lastUsedAt at most every few minutes, but follows a new address at once", async () => {
    const user = await makePasswordUser();
    const token = await webSignIn(user.id);
    const start = await webRow(token.sid!);

    await visit(token, SWEDEN, start.lastUsedAt.getTime() + WEB_SESSION_TOUCH_MS - 1000);
    expect((await webRow(token.sid!)).lastUsedAt).toEqual(start.lastUsedAt);

    await visit(token, LONDON, start.lastUsedAt.getTime() + 1000);
    expect(await webRow(token.sid!)).toMatchObject({
      signInIp: "89.160.20.112",
      lastIp: "81.2.69.142",
      city: "London",
      country: "United Kingdom",
      network: null,
    });

    const later = start.lastUsedAt.getTime() + WEB_SESSION_TOUCH_MS + 1000;
    await visit(token, LONDON, later);
    expect((await webRow(token.sid!)).lastUsedAt.getTime()).toBe(later);
  });

  it("ends a session left unused for longer than its lifetime", async () => {
    const user = await makePasswordUser();
    const token = await webSignIn(user.id);
    const idle = Date.now() + WEB_SESSION_MAX_AGE_S * 1000 + 60_000;
    expect(await checkWebSession(token.sid, user.id, SWEDEN, new Date(idle))).toBe(false);
  });

  it("ends the row when the browser signs out", async () => {
    const user = await makePasswordUser();
    const token = await webSignIn(user.id);
    await endWebSession(token.sid, "LOGOUT");
    expect(await webRow(token.sid!)).toMatchObject({ revokedReason: "LOGOUT", revokedAt: expect.any(Date) });
    expect(await visit(token)).toBeNull();
  });
});

describe("Settings → Devices", () => {
  it("lists active browsers and phones, this device first, then newest activity", async () => {
    const user = await makePasswordUser();
    const here = await webSignIn(user.id);
    const elsewhere = await webSignIn(user.id, LONDON);
    const phone = await phoneSignIn(user);
    const ended = await webSignIn(user.id);
    await endWebSession(ended.sid, "LOGOUT");
    await prisma.webSession.update({ where: { id: elsewhere.sid! }, data: { lastUsedAt: new Date(Date.now() - 3_600_000) } });

    const sessions = await listSessions(user.id, { kind: "web", id: here.sid! });
    expect(sessions).toEqual([
      expect.objectContaining({
        id: here.sid,
        kind: "web",
        label: "Chrome on Windows",
        platform: "Windows",
        ip: "89.160.20.112",
        city: "Linköping",
        country: "Sweden",
        network: "Bredband2 AB",
        current: true,
      }),
      expect.objectContaining({ id: phone, kind: "mobile", label: "Pixel 8", platform: "Android", current: false }),
      expect.objectContaining({ id: elsewhere.sid, kind: "web", city: "London", current: false }),
    ]);
    // Ended sessions are hidden, not deleted.
    expect(await webRow(ended.sid!)).toMatchObject({ revokedReason: "LOGOUT" });
  });

  it("signs out one session of the owner's only", async () => {
    const user = await makePasswordUser();
    const other = await makePasswordUser();
    const token = await webSignIn(user.id);
    const phone = await phoneSignIn(user);

    expectFail(await endSession(other.id, "web", token.sid), "NOT_FOUND");
    expectFail(await endSession(user.id, "tablet", token.sid), "NOT_FOUND");
    expectFail(await endSession(user.id, "web", "not-an-id"), "NOT_FOUND");

    expectOk(await endSession(user.id, "mobile", phone));
    expect((await prisma.mobileSession.findUniqueOrThrow({ where: { id: phone } })).revokedReason).toBe("REVOKED");
    expectFail(await endSession(user.id, "mobile", phone), "NOT_FOUND");
  });

  it("\"Sign out all\" ends every browser and phone except this one", async () => {
    const user = await makePasswordUser();
    const here = await webSignIn(user.id);
    const there = await webSignIn(user.id);
    await phoneSignIn(user);

    expectOk(await endOtherSessions(user.id, { kind: "web", id: here.sid! }));
    expect(await visit(here)).not.toBeNull();
    expect(await visit(there)).toBeNull();
    expect((await listSessions(user.id)).map((s) => s.id)).toEqual([here.sid]);
    expect(await prisma.mobileSession.count({ where: { userId: user.id, revokedReason: "LOGOUT_ALL" } })).toBe(1);
  });
});

describe("ending every session", () => {
  it("a password change keeps the browser that made it and ends the rest at once", async () => {
    const user = await makePasswordUser();
    const here = await webSignIn(user.id);
    const there = await webSignIn(user.id);
    await phoneSignIn(user);

    const { sessionProof } = expectOk(
      await changePassword(user.id, { currentPassword: PASSWORD, password: STRONG, confirm: STRONG }, { webSessionId: here.sid! })
    );
    expect(await visit(there)).toBeNull();
    expect((await webRow(there.sid!)).revokedReason).toBe("PASSWORD_CHANGED");
    // What the browser is told when it next asks (#303).
    expect(await webSessionEndReason(there.sid, user.id)).toBe("password_changed");
    const kept = await checkSessionToken({ ...here }, { signedIn: false, trigger: "update", session: { sessionProof }, client: SWEDEN });
    expect(kept).not.toBeNull();
    expect(await listSessions(user.id)).toHaveLength(1);
  });

  it("\"Log out everywhere\" in the app ends browsers too", async () => {
    const user = await makePasswordUser();
    const web = await webSignIn(user.id);
    await phoneSignIn(user);

    expectOk(await mobileLogoutEverywhere(user.id));
    expect(await visit(web)).toBeNull();
    expect((await webRow(web.sid!)).revokedReason).toBe("LOGOUT_ALL");
    expect(await webSessionEndReason(web.sid, user.id)).toBe("signed_out_elsewhere");
  });

  it("tells a browser why it was signed out, and nothing about another account's session (#303)", async () => {
    const user = await makePasswordUser();
    const other = await makePasswordUser();
    const token = await webSignIn(user.id);
    expect(await webSessionEndReason(token.sid, user.id)).toBeNull();

    await endWebSession(token.sid, "LOGOUT");
    expect(await webSessionEndReason(token.sid, user.id)).toBeNull();

    const revoked = await webSignIn(user.id);
    expectOk(await endSession(user.id, "web", revoked.sid));
    expect(await webSessionEndReason(revoked.sid, user.id)).toBe("signed_out_elsewhere");
    expect(await webSessionEndReason(revoked.sid, other.id)).toBeNull();
    expect(await webSessionEndReason("not-a-session", user.id)).toBeNull();
  });

  it("keeps session rows after the account's final deletion", async () => {
    const user = await makePasswordUser();
    const web = await webSignIn(user.id);
    const phone = await phoneSignIn(user);
    await prisma.user.update({ where: { id: user.id }, data: { deletionScheduledAt: new Date(Date.now() - 1000) } });

    expect(await finalizeAccountDeletion(user.id)).toBe(true);
    expect(await webRow(web.sid!)).toMatchObject({ revokedReason: "ACCOUNT_DELETION", signInIp: "89.160.20.112" });
    expect(await prisma.mobileSession.findUniqueOrThrow({ where: { id: phone } })).toMatchObject({
      revokedReason: "ACCOUNT_DELETION",
    });
  });
});

describe("/api/v1/me/sessions", () => {
  it("lists sessions with this phone marked, signs one out, and signs out the rest", async () => {
    const user = await makeAppUser();
    const web = await webSignIn(user.id);
    const other = await signInAs(user);
    const me = await signInAs(user);
    const myId = me.refreshToken.split(".")[0];
    const otherId = other.refreshToken.split(".")[0];

    const { sessions } = await json<DeviceSessionsResponse>(
      await listRoute(apiRequest("/api/v1/me/sessions", { token: me.accessToken }), ctx()),
      200
    );
    expect(sessions[0]).toMatchObject({ id: myId, kind: "mobile", current: true });
    expect(sessions.map((s) => s.id).sort()).toEqual([myId, otherId, web.sid].sort());

    const del = (kind: string, id: string) =>
      endRoute(apiRequest(`/api/v1/me/sessions/${kind}/${id}`, { token: me.accessToken }, { method: "DELETE" }), ctx({ kind, id }));
    expect((await del("mobile", otherId)).status).toBe(204);
    expect(await errorCode(await del("mobile", otherId), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await del("tablet", otherId), 404)).toBe("NOT_FOUND");

    expect((await signOutAllRoute(postJson("/api/v1/me/sessions/sign-out-all", {}, { token: me.accessToken }), ctx())).status).toBe(204);
    expect(await visit(web)).toBeNull();
    expect((await listSessions(user.id)).map((s) => s.id)).toEqual([myId]);
  });

  it("needs a signed-in phone", async () => {
    expect(await errorCode(await listRoute(apiRequest("/api/v1/me/sessions"), ctx()), 401)).toBe("UNAUTHORIZED");
  });
});
