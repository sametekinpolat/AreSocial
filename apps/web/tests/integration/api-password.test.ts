import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";
import type { MessageResponse, PasswordChangedResponse } from "@aresocial/shared/api";
import { prisma } from "@/lib/prisma";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { PUT as changeRoute } from "@/app/api/v1/me/password/route";
import { POST as addRoute } from "@/app/api/v1/me/password/add/route";
import { POST as refreshRoute } from "@/app/api/v1/auth/refresh/route";
import { ctx, errorCode, json, makeAppUser, PASSWORD, postJson, putJson, request, signInAs } from "./api-helpers";
import { makeUser } from "./factories";


/** Changing and adding a password from the app's Settings (#269). */

const STRONG = "a-Much-Stronger-passphrase-42";
const sessionIdOf = (refreshToken: string) => refreshToken.split(".")[0];
const change = (token: string, body: unknown) => changeRoute(putJson("/api/v1/me/password", body, { token }), ctx());
const me = (token: string) => meRoute(request("/api/v1/me", { token }), ctx());

describe("PUT /api/v1/me/password (#269)", () => {
  it("keeps the phone that changed it signed in and ends every other session", async () => {
    const user = await makeAppUser();
    const here = await signInAs(user);
    const other = await signInAs(user);
    const browser = await prisma.webSession.create({
      data: { userId: user.id, signInIp: "203.0.113.50", lastIp: "203.0.113.50", userAgent: "Firefox" },
    });

    const data = await json<PasswordChangedResponse>(
      await change(here.accessToken, { currentPassword: PASSWORD, password: STRONG, confirm: STRONG }),
      200
    );
    expect(data.message).toMatch(/Other devices were signed out/);
    expect(Date.parse(data.accessTokenExpiresAt)).toBeGreaterThan(Date.now());

    // This phone: the new access token works, the old one doesn't, and its
    // refresh token still refreshes.
    await json(await me(data.accessToken), 200);
    expect(await errorCode(await me(here.accessToken), 401)).toBe("UNAUTHORIZED");
    await json(await refreshRoute(postJson("/api/v1/auth/refresh", { refreshToken: here.refreshToken })), 200);

    // Every other session ended.
    expect(await errorCode(await me(other.accessToken), 401)).toBe("UNAUTHORIZED");
    expect(await errorCode(await refreshRoute(postJson("/api/v1/auth/refresh", { refreshToken: other.refreshToken })), 401)).toBe(
      "UNAUTHORIZED"
    );
    const rows = await prisma.mobileSession.findMany({ where: { userId: user.id }, select: { id: true, revokedReason: true } });
    expect(rows.find((r) => r.id === sessionIdOf(here.refreshToken))?.revokedReason).toBeNull();
    expect(rows.find((r) => r.id === sessionIdOf(other.refreshToken))?.revokedReason).toBe("PASSWORD_CHANGED");
    expect((await prisma.webSession.findUniqueOrThrow({ where: { id: browser.id } })).revokedReason).toBe("PASSWORD_CHANGED");

    // The new password signs in.
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
    expect(await bcrypt.compare(STRONG, saved.passwordHash!)).toBe(true);
  });

  it("refuses a wrong current password, a weak one or a mismatch, and changes nothing", async () => {
    const user = await makeAppUser();
    const { accessToken } = await signInAs(user);
    expect(await errorCode(await change(accessToken, { currentPassword: "wrong-password", password: STRONG, confirm: STRONG }), 400)).toBe(
      "INVALID"
    );
    expect(await errorCode(await change(accessToken, { currentPassword: PASSWORD, password: "password1", confirm: "password1" }), 400)).toBe(
      "INVALID"
    );
    expect(await errorCode(await change(accessToken, { currentPassword: PASSWORD, password: STRONG, confirm: "different" }), 400)).toBe(
      "INVALID"
    );
    await json(await me(accessToken), 200);
  });

  it("is refused for an account without a password", async () => {
    const user = await makeAppUser();
    const { accessToken } = await signInAs(user);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: null } });
    expect(await errorCode(await change(accessToken, { currentPassword: PASSWORD, password: STRONG, confirm: STRONG }), 403)).toBe(
      "FORBIDDEN"
    );
  });

  it("needs a signed-in phone", async () => {
    expect(await errorCode(await changeRoute(putJson("/api/v1/me/password", {}), ctx()), 401)).toBe("UNAUTHORIZED");
  });
});

describe("POST /api/v1/me/password/add (#269)", () => {
  it("adds a password to a linked-only account without ending any session", async () => {
    const user = await makeAppUser();
    const { accessToken } = await signInAs(user);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: null } });

    const data = await json<MessageResponse>(
      await addRoute(postJson("/api/v1/me/password/add", { password: STRONG, confirm: STRONG }, { token: accessToken }), ctx()),
      200
    );
    expect(data.message).toMatch(/Password set/);
    await json(await me(accessToken), 200);
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
    expect(await bcrypt.compare(STRONG, saved.passwordHash!)).toBe(true);
  });

  it("is refused when the account already has a password", async () => {
    const user = await makeUser({ passwordHash: await bcrypt.hash(PASSWORD, 4) });
    const { accessToken } = await signInAs(user);
    expect(
      await errorCode(await addRoute(postJson("/api/v1/me/password/add", { password: STRONG, confirm: STRONG }, { token: accessToken }), ctx()), 409)
    ).toBe("CONFLICT");
  });
});
