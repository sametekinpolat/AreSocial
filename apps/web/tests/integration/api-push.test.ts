import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PushSettingsResponse } from "@aresocial/shared/api";
import { prisma } from "@/lib/prisma";
import { DELETE as unregisterRoute, GET as pushRoute, POST as registerRoute } from "@/app/api/v1/me/push-token/route";
import { POST as logoutRoute } from "@/app/api/v1/auth/logout/route";
import { mobileRefresh } from "@/lib/services/mobile-auth";
import { endSession } from "@/lib/services/sessions";
import { blockUser } from "@/lib/services/blocks";
import { sendPendingPushes, type ExpoMessage, type ExpoTicket } from "@/lib/services/push";
import { NotificationType } from "@/generated/prisma/client";
import { ctx, errorCode, json, makeAppUser, postJson, request, signInAs } from "./api-helpers";
import { makeCommunity, makePost } from "./factories";

const TOKEN = "ExponentPushToken[abc-123]";
const SECOND = "ExponentPushToken[def-456]";

type Sent = ExpoMessage[];
const okSender = (sent: Sent[]) =>
  vi.fn(async (messages: ExpoMessage[]): Promise<ExpoTicket[]> => {
    sent.push(messages);
    return messages.map((_, i) => ({ status: "ok", id: `t${i}` }));
  });

/** A signed-in phone with a registered push token. */
async function phone(user?: Awaited<ReturnType<typeof makeAppUser>>, token = TOKEN) {
  user ??= await makeAppUser();
  const login = await signInAs(user);
  await json<PushSettingsResponse>(await registerRoute(postJson("/api/v1/me/push-token", { token }, { token: login.accessToken }), ctx()), 200);
  // Registered "a moment ago", so the notifications made next count as new.
  await prisma.pushToken.updateMany({ where: { token }, data: { lastPushedAt: new Date(Date.now() - 60_000) } });
  return { user, login };
}

const notify = (userId: string, data: Partial<{ type: NotificationType; actorId: string; postId: string }> = {}) =>
  prisma.notification.create({ data: { userId, type: data.type ?? NotificationType.BADGE_REVOKED, actorId: data.actorId, postId: data.postId } });

beforeEach(async () => {
  await prisma.pushToken.deleteMany();
  vi.stubEnv("PUSH_NOTIFICATIONS", "expo");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("/api/v1/me/push-token (#273)", () => {
  it("registers, reads, updates muted types and removes this phone's token", async () => {
    const user = await makeAppUser();
    const { accessToken: token } = await signInAs(user);
    expect(await json<PushSettingsResponse>(await pushRoute(request("/api/v1/me/push-token", { token }), ctx()), 200)).toEqual({
      registered: false,
      mutedTypes: [],
    });

    await json(await registerRoute(postJson("/api/v1/me/push-token", { token: TOKEN }, { token: token }), ctx()), 200);
    const updated = await json<PushSettingsResponse>(
      await registerRoute(postJson("/api/v1/me/push-token", { token: TOKEN, mutedTypes: ["COMMUNITY_EVENT"] }, { token: token }), ctx()),
      200
    );
    expect(updated).toEqual({ registered: true, mutedTypes: ["COMMUNITY_EVENT"] });
    // The next launch sends the token alone: the muted types stay.
    const relaunch = await json<PushSettingsResponse>(await registerRoute(postJson("/api/v1/me/push-token", { token: TOKEN }, { token }), ctx()), 200);
    expect(relaunch.mutedTypes).toEqual(["COMMUNITY_EVENT"]);
    expect(await prisma.pushToken.count({ where: { token: TOKEN } })).toBe(1);

    const removed = await unregisterRoute(request("/api/v1/me/push-token", { token }, { method: "DELETE" }), ctx());
    expect(removed.status).toBe(204);
    expect(await prisma.pushToken.count()).toBe(0);
  });

  it("refuses something that isn't an Expo token", async () => {
    const { accessToken: token } = await signInAs(await makeAppUser());
    const response = await registerRoute(postJson("/api/v1/me/push-token", { token: "fcm:abc" }, { token: token }), ctx());
    expect(await errorCode(response, 400)).toBe("INVALID");
  });

  it("moves a token to the phone's new session after it signs in again", async () => {
    const { user } = await phone();
    const first = await prisma.pushToken.findFirstOrThrow({ where: { token: TOKEN } });
    const again = await signInAs(user);
    await json(await registerRoute(postJson("/api/v1/me/push-token", { token: TOKEN }, { token: again.accessToken }), ctx()), 200);
    const rows = await prisma.pushToken.findMany({ where: { token: TOKEN } });
    expect(rows).toHaveLength(1);
    expect(rows[0].mobileSessionId).not.toBe(first.mobileSessionId);
  });

  it("a sign-out sent later, with a refresh token that was replaced since, still ends the session and its pushes (#372)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { login } = await phone();
    expect((await mobileRefresh({ refreshToken: login.refreshToken }, "203.0.113.7")).ok).toBe(true);
    const response = await logoutRoute(postJson("/api/v1/auth/logout", { refreshToken: login.refreshToken }));
    expect(response.status).toBe(204);
    expect(await prisma.pushToken.count()).toBe(0);
    expect(await prisma.mobileSession.count({ where: { id: login.refreshToken.split(".")[0], revokedAt: null } })).toBe(0);
  });

  it("deletes the token when the session ends, by sign-out or from Devices", async () => {
    const { login } = await phone();
    await logoutRoute(postJson("/api/v1/auth/logout", { refreshToken: login.refreshToken }));
    expect(await prisma.pushToken.count()).toBe(0);

    const { user } = await phone(undefined, SECOND);
    const session = await prisma.mobileSession.findFirstOrThrow({ where: { userId: user.id, revokedAt: null } });
    expect((await endSession(user.id, "mobile", session.id)).ok).toBe(true);
    expect(await prisma.pushToken.count()).toBe(0);
  });
});

describe("sendPendingPushes (#273)", () => {
  it("sends nothing while no push provider is set (the default)", async () => {
    vi.stubEnv("PUSH_NOTIFICATIONS", "");
    const { user } = await phone();
    await notify(user.id);
    const sender = okSender([]);
    expect(await sendPendingPushes(new Date(), sender)).toEqual({ sent: 0, removed: 0, failed: 0 });
    expect(sender).not.toHaveBeenCalled();
  });

  it("pushes a new notification once, with no private text and the badge count", async () => {
    const { user } = await phone();
    const community = await makeCommunity(user);
    const post = await makePost(user, community, "A private title");
    await notify(user.id, { type: NotificationType.REPLY, postId: post.id });
    const sent: Sent[] = [];
    const run = await sendPendingPushes(new Date(), okSender(sent));
    expect(run).toEqual({ sent: 1, removed: 0, failed: 0 });
    const [message] = sent[0];
    expect(message).toMatchObject({ to: TOKEN, title: "New reply", body: "Someone replied to you.", badge: 1 });
    expect(JSON.stringify(message)).not.toContain("private");
    expect(JSON.stringify(message)).not.toContain(community.name);
    expect(message.data.url).toBe(`/posts/${post.id}`);

    expect(await sendPendingPushes(new Date(), okSender(sent))).toEqual({ sent: 0, removed: 0, failed: 0 });
  });

  it("collapses a burst into one push", async () => {
    const { user } = await phone();
    await notify(user.id);
    await notify(user.id);
    await notify(user.id);
    const sent: Sent[] = [];
    await sendPendingPushes(new Date(), okSender(sent));
    expect(sent[0]).toHaveLength(1);
    expect(sent[0][0]).toMatchObject({ body: "3 new notifications", badge: 3, data: { url: "/notifications" } });
  });

  it("skips muted types, blocked users and read notifications", async () => {
    const { user, login } = await phone();
    await registerRoute(postJson("/api/v1/me/push-token", { token: TOKEN, mutedTypes: ["COMMUNITY_EVENT"] }, { token: login.accessToken }), ctx());
    await prisma.pushToken.updateMany({ data: { lastPushedAt: new Date(Date.now() - 60_000) } });
    const blocked = await makeAppUser();
    expect((await blockUser(user.id, { userId: blocked.id })).ok).toBe(true);
    await notify(user.id, { type: NotificationType.COMMUNITY_EVENT });
    await notify(user.id, { type: NotificationType.REPLY, actorId: blocked.id });
    await prisma.notification.update({ where: { id: (await notify(user.id)).id }, data: { isRead: true } });

    const sender = okSender([]);
    await sendPendingPushes(new Date(), sender);
    expect(sender).not.toHaveBeenCalled();
    // Nothing to say, but the phone isn't looked at again for these.
    expect((await prisma.pushToken.findFirstOrThrow()).lastPushedAt.getTime()).toBeGreaterThan(Date.now() - 5_000);
  });

  it("stops at once for an outdated session, before the phone refreshes", async () => {
    const { user } = await phone();
    await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });
    await notify(user.id);
    const sender = okSender([]);
    await sendPendingPushes(new Date(), sender);
    expect(sender).not.toHaveBeenCalled();
  });

  it("deletes tokens Expo no longer knows and retries when Expo is down", async () => {
    const a = await phone();
    const b = await phone(undefined, SECOND);
    await notify(a.user.id);
    await notify(b.user.id);

    const down = vi.fn(async (): Promise<ExpoTicket[]> => {
      throw new Error("HTTP 503");
    });
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendPendingPushes(new Date(), down)).toEqual({ sent: 0, removed: 0, failed: 2 });
    errorLog.mockRestore();

    const gone = vi.fn(async (messages: ExpoMessage[]): Promise<ExpoTicket[]> =>
      messages.map((m) =>
        m.to === SECOND ? { status: "error", details: { error: "DeviceNotRegistered" } } : { status: "ok", id: "t" }
      )
    );
    expect(await sendPendingPushes(new Date(), gone)).toEqual({ sent: 1, removed: 1, failed: 0 });
    expect(await prisma.pushToken.findMany({ select: { token: true } })).toEqual([{ token: TOKEN }]);
  });
});
