import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PushSettingsResponse } from "@aresocial/shared/api";
import { Client } from "pg";
import { databasePool } from "@/lib/database-pool";
import { countUnreadNotifications, visibleNotificationSql, visibleNotificationWhere } from "@/lib/services/notifications";
import { prisma } from "@/lib/prisma";
import { DELETE as unregisterRoute, GET as pushRoute, POST as registerRoute } from "@/app/api/v1/me/push-token/route";
import { POST as logoutRoute } from "@/app/api/v1/auth/logout/route";
import { mobileRefresh } from "@/lib/services/mobile-auth";
import { endSession } from "@/lib/services/sessions";
import { blockUser } from "@/lib/services/blocks";
import { sendMessage } from "@/lib/services/messages";
import {
  checkPushReceipts,
  ExpoRequestError,
  PUSH_SETTLE_MS,
  sendToExpo,
  type ExpoMessage,
  type ExpoSender,
  type ExpoTicket,
} from "@/lib/services/push";
import type { PushReceiptsJob } from "@/lib/media/queue";
import { NotificationType } from "@/generated/prisma/client";
import { ctx, errorCode, json, makeAppUser, postJson, request, signInAs } from "./api-helpers";
import { pushRun } from "./push-helpers";
import { expectOk, join, makeComment, makeCommunity, makePost, makeUser } from "./factories";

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

const notify = (
  userId: string,
  { type = NotificationType.BADGE_REVOKED, ...data }: Partial<{ type: NotificationType; actorId: string; postId: string; communityId: string; createdAt: Date }> = {}
) => prisma.notification.create({ data: { userId, type, ...data } });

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
    expect(await pushRun(sender)).toEqual({ sent: 0, removed: 0, failed: 0 });
    expect(sender).not.toHaveBeenCalled();
  });

  it("pushes a new notification once, with no private text and the badge count", async () => {
    const { user } = await phone();
    const community = await makeCommunity(user);
    const post = await makePost(user, community, "A private title");
    await notify(user.id, { type: NotificationType.REPLY, postId: post.id });
    const sent: Sent[] = [];
    const run = await pushRun(okSender(sent));
    expect(run).toEqual({ sent: 1, removed: 0, failed: 0 });
    const [message] = sent[0];
    expect(message).toMatchObject({ to: TOKEN, title: "New reply", body: "Someone replied to you.", badge: 1 });
    expect(JSON.stringify(message)).not.toContain("private");
    expect(JSON.stringify(message)).not.toContain(community.name);
    // With the notification a tap marks read (#457).
    const { id } = await prisma.notification.findFirstOrThrow({ where: { userId: user.id } });
    expect(message.data).toEqual({ url: `/posts/${post.id}`, notificationId: id });

    expect(await pushRun(okSender(sent))).toEqual({ sent: 0, removed: 0, failed: 0 });
  });

  it("points at the comment it is about (#419)", async () => {
    const { user } = await phone();
    const post = await makePost(user, await makeCommunity(user));
    const comment = await makeComment(await makeUser(), post, "Private words");
    const sent: Sent[] = [];
    await pushRun(okSender(sent));
    expect(sent[0][0].data.url).toBe(`/posts/${post.id}?comment=${comment.id}`);
    expect(JSON.stringify(sent)).not.toContain("Private words");
  });

  it("collapses a burst into one push", async () => {
    const { user } = await phone();
    await notify(user.id);
    await notify(user.id);
    await notify(user.id);
    const sent: Sent[] = [];
    await pushRun(okSender(sent));
    expect(sent[0]).toHaveLength(1);
    expect(sent[0][0]).toMatchObject({ body: "3 new notifications", badge: 3 });
    // Opens the list, so nothing is marked read (#457).
    expect(sent[0][0].data).toEqual({ url: "/notifications" });
  });

  it("names an urgent report also in a burst, and never its community (#464)", async () => {
    const { user } = await phone();
    const community = await makeCommunity(user);
    const urgent = await notify(user.id, { type: NotificationType.URGENT_REPORT, communityId: community.id });
    const later = (ms: number) => ({ createdAt: new Date(urgent.createdAt.getTime() + ms) });
    await notify(user.id, later(1));
    await notify(user.id, later(2));
    const sent: Sent[] = [];
    await pushRun(okSender(sent));
    expect(sent[0]).toHaveLength(1);
    // Apps from before #464 open the list with this link.
    expect(sent[0][0]).toMatchObject({ title: "Urgent report", badge: 3, data: { url: `/notifications?open=${urgent.id}` }, collapseId: urgent.id });
    expect(JSON.stringify(sent)).not.toContain(community.name);

    await prisma.notification.updateMany({ where: { userId: user.id }, data: { isRead: true } });
    await prisma.pushToken.updateMany({ data: { lastPushedAt: new Date(Date.now() - 60_000) } });
    const waiting = await notify(user.id, { type: NotificationType.REPORTS });
    await pushRun(okSender(sent));
    expect(sent[1][0]).toMatchObject({ title: "Reports waiting", data: { url: `/notifications?open=${waiting.id}` } });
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
    await pushRun(sender);
    expect(sender).not.toHaveBeenCalled();
    // Nothing to say, but the phone isn't looked at again for these.
    expect((await prisma.pushToken.findFirstOrThrow()).lastPushedAt.getTime()).toBeGreaterThan(Date.now() - 5_000);
  });

  it("leaves out posts that are gone by now, but not the notice about it (#472)", async () => {
    const { user } = await phone();
    const community = await makeCommunity(user);
    const [gone, here] = [await makePost(user, community), await makePost(user, community)];
    await prisma.post.update({ where: { id: gone.id }, data: { status: "REMOVED" } });
    const sent: Sent[] = [];
    await notify(user.id, { type: NotificationType.REPLY, postId: gone.id });
    await pushRun(okSender(sent));
    expect(sent).toEqual([]);

    await prisma.pushToken.updateMany({ data: { lastPushedAt: new Date(Date.now() - 60_000) } });
    const at = (seconds: number) => new Date(Date.now() - seconds * 1_000);
    await notify(user.id, { type: NotificationType.REPLY, postId: here.id, createdAt: at(20) });
    await notify(user.id, { type: NotificationType.COMMUNITY_EVENT, postId: gone.id, createdAt: at(10) });
    await pushRun(okSender(sent));
    // One new thing to open; the badge still counts what the list shows.
    expect(sent.flat()).toMatchObject([{ body: "Someone replied to you.", badge: 3, data: { url: `/posts/${here.id}` } }]);

    await prisma.pushToken.updateMany({ data: { lastPushedAt: at(5) } });
    await notify(user.id, { type: NotificationType.MODERATION, postId: gone.id });
    await pushRun(okSender(sent));
    expect(sent.flat()[1]).toMatchObject({ title: "Moderation decision", data: { url: "/notifications" } });
  });

  it("stops at once for an outdated session, before the phone refreshes", async () => {
    const { user } = await phone();
    await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });
    await notify(user.id);
    const sender = okSender([]);
    await pushRun(sender);
    expect(sender).not.toHaveBeenCalled();
  });

  it("deletes tokens Expo no longer knows and retries when Expo is down", async () => {
    const a = await phone();
    const b = await phone(undefined, SECOND);
    await notify(a.user.id);
    await notify(b.user.id);

    const down = vi.fn(async (): Promise<ExpoTicket[]> => {
      throw new ExpoRequestError("unsent", "HTTP 503");
    });
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await pushRun(down)).toEqual({ sent: 0, removed: 0, failed: 2 });
    errorLog.mockRestore();

    const gone = vi.fn(async (messages: ExpoMessage[]): Promise<ExpoTicket[]> =>
      messages.map((m) =>
        m.to === SECOND ? { status: "error", details: { error: "DeviceNotRegistered" } } : { status: "ok", id: "t" }
      )
    );
    expect(await pushRun(gone)).toEqual({ sent: 1, removed: 1, failed: 0 });
    expect(await prisma.pushToken.findMany({ select: { token: true } })).toEqual([{ token: TOKEN }]);
  });
});

/** Many phones at once, each with its own user, last pushed a minute ago. Straight into the database, so it is quick. */
async function manyPhones(count: number) {
  await prisma.user.createMany({ data: Array.from({ length: count }, (_, i) => ({ email: `push${i}@example.test` })) });
  const users = await prisma.user.findMany({ where: { email: { startsWith: "push" } }, select: { id: true, sessionVersion: true } });
  await prisma.mobileSession.createMany({
    data: users.map((u) => ({ userId: u.id, sessionVersion: u.sessionVersion, refreshTokenHash: u.id, deviceName: "Test", platform: "ANDROID" as const })),
  });
  const sessions = await prisma.mobileSession.findMany({ where: { userId: { in: users.map((u) => u.id) } }, select: { id: true } });
  await prisma.pushToken.createMany({
    data: sessions.map((s) => ({ mobileSessionId: s.id, token: `ExponentPushToken[${s.id}]`, lastPushedAt: new Date(Date.now() - 60_000) })),
  });
  await prisma.notification.createMany({ data: users.map((u) => ({ userId: u.id, type: NotificationType.BADGE_REVOKED })) });
}

const lastPushed = async (token = TOKEN) => (await prisma.pushToken.findUniqueOrThrow({ where: { token } })).lastPushedAt.getTime();

describe("push runs for many phones (#391)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses the same number of queries for 5 and for 50 phones", async () => {
    const pool = databasePool();
    const query = vi.spyOn(Client.prototype, "query");
    const queriesFor = async (phones: number) => {
      await prisma.user.deleteMany();
      await manyPhones(phones);
      query.mockClear();
      expect((await pushRun(okSender([]))).sent).toBe(phones);
      return query.mock.calls.length;
    };
    await prisma.$queryRaw`SELECT 1`;
    expect(pool.totalCount).toBeGreaterThan(0);
    const few = await queriesFor(5);
    expect(few).toBeGreaterThan(0);
    expect(await queriesFor(50)).toBe(few);
  });

  it("pushes to 3,000 phones once each within 30 seconds, at Expo's pace", async () => {
    await manyPhones(3_000);
    const got = new Map<string, number>();
    let active = 0;
    let most = 0;
    const jobs: PushReceiptsJob[] = [];
    const slow: ExpoSender = async (messages) => {
      most = Math.max(most, ++active);
      await new Promise((resolve) => setTimeout(resolve, 500));
      active--;
      return messages.map((m) => {
        got.set(m.to, (got.get(m.to) ?? 0) + 1);
        return { status: "ok", id: m.to };
      });
    };
    const started = Date.now();
    const run = await pushRun(slow, { paceMs: undefined, saveReceipts: async (job) => void jobs.push(job) });
    expect(Date.now() - started).toBeLessThan(30_000);
    expect(run).toEqual({ sent: 3_000, removed: 0, failed: 0 });
    expect(got.size).toBe(3_000);
    expect(Math.max(...got.values())).toBe(1);
    expect(most).toBe(3);
    // One receipts job per chunk, as many as Expo answers at once.
    expect(jobs.map((job) => job.sent.length)).toEqual([1_000, 1_000, 1_000]);
    expect((await pushRun(okSender([]))).sent).toBe(0);
  }, 60_000);

  it("gives each phone its own text, badge and link", async () => {
    const ada = await phone();
    const tablet = await phone(ada.user, SECOND);
    await registerRoute(
      postJson("/api/v1/me/push-token", { token: SECOND, mutedTypes: ["REPLY"] }, { token: tablet.login.accessToken }),
      ctx()
    );
    const blocker = await makeAppUser();
    const blocked = await makeAppUser();
    expect((await blockUser(blocker.id, { userId: ada.user.id })).ok).toBe(true);
    expect((await blockUser(ada.user.id, { userId: blocked.id })).ok).toBe(true);
    const community = await makeCommunity(blocker);
    const post = await makePost(blocker, community);
    const mine = await makePost(ada.user, await makeCommunity(ada.user));

    const reply = await notify(ada.user.id, { type: NotificationType.REPLY, postId: mine.id });
    // Surely the newest: two made in the same millisecond are ordered by their random ids.
    const badge = await notify(ada.user.id, { createdAt: new Date(reply.createdAt.getTime() + 1) });
    await notify(ada.user.id, { type: NotificationType.REPLY, actorId: blocker.id });
    await notify(ada.user.id, { type: NotificationType.MENTION, actorId: blocked.id });
    await notify(ada.user.id, { type: NotificationType.COMMUNITY_EVENT, postId: post.id });
    await prisma.notification.update({ where: { id: (await notify(ada.user.id)).id }, data: { isRead: true } });
    const other = await phone(undefined, "ExponentPushToken[ghi-789]");
    const removed = await notify(other.user.id, { type: NotificationType.MODERATION, postId: mine.id });

    const sent: Sent[] = [];
    await pushRun(okSender(sent));
    const to = Object.fromEntries(sent.flat().map((m) => [m.to, m]));
    expect(Object.keys(to)).toHaveLength(3);
    expect(to[TOKEN]).toMatchObject({ body: "2 new notifications", badge: 2, data: { url: "/notifications" }, collapseId: badge.id, tag: badge.id });
    // The reply is muted here: not in the text, but still in the badge.
    expect(to[SECOND]).toMatchObject({ title: "Badge removed", badge: 2, data: { url: "/notifications" } });
    expect(to["ExponentPushToken[ghi-789]"]).toMatchObject({ title: "Moderation decision", badge: 1, data: { url: "/notifications" }, tag: removed.id });
  });

  it("counts what the app's list shows: blocks, deleted communities and invites", async () => {
    const ada = await phone();
    const [owner, blocked, blocker] = await Promise.all([makeAppUser(), makeAppUser(), makeAppUser()]);
    expect((await blockUser(ada.user.id, { userId: blocked.id })).ok).toBe(true);
    expect((await blockUser(blocker.id, { userId: ada.user.id })).ok).toBe(true);
    const live = await makeCommunity(owner);
    const deleted = await makeCommunity(owner);
    await join(blocked, live);
    await join(blocker, live);
    const invite = (communityId: string) =>
      prisma.communityInvite.create({ data: { communityId, inviterId: owner.id, inviteeId: ada.user.id } });
    const posts = [];
    for (const author of [owner, blocked, blocker]) posts.push(await makePost(author, live));
    posts.push(await makePost(owner, deleted));
    const invites = [await invite(live.id), await invite(deleted.id)];
    await prisma.community.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });

    // Every actor with every post, community and invite, for an ordinary type and the "deleted" news.
    const data = [];
    for (const type of [NotificationType.REPLY, NotificationType.COMMUNITY_DELETED])
      for (const actorId of [null, owner.id, blocked.id, blocker.id])
        for (const postId of [null, ...posts.map((p) => p.id)])
          for (const communityId of [null, live.id, deleted.id])
            for (const inviteId of [null, ...invites.map((i) => i.id)]) data.push({ userId: ada.user.id, type, actorId, postId, communityId, inviteId });
    await prisma.notification.createMany({ data });

    const listed = await prisma.notification.findMany({ where: visibleNotificationWhere(ada.user.id), select: { id: true }, orderBy: { id: "asc" } });
    const inSql = await prisma.$queryRaw<{ id: string }[]>`
      SELECT n.id FROM "Notification" n WHERE n."userId" = ${ada.user.id}::uuid AND ${visibleNotificationSql} ORDER BY n.id`;
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.length).toBeLessThan(data.length);
    expect(inSql).toEqual(listed);

    const sent: Sent[] = [];
    await pushRun(okSender(sent));
    expect(sent[0][0].badge).toBe(await countUnreadNotifications(ada.user.id));
  });

  it.each([
    ["with another one due", {}],
    ["with only a muted one due", { mutedTypes: ["COMMUNITY_EVENT"] }],
  ])("pushes a notification saved during a run later, once, %s", async (_, settings) => {
    const { user, login } = await phone();
    await registerRoute(postJson("/api/v1/me/push-token", { token: TOKEN, ...settings }, { token: login.accessToken }), ctx());
    const start = Date.now();
    const old = new Date(start - PUSH_SETTLE_MS - 1_000);
    await prisma.notification.create({ data: { userId: user.id, type: NotificationType.COMMUNITY_EVENT, createdAt: old } });

    // Written before the run starts, committed after it has ended.
    let commit = () => {};
    let written = () => {};
    const isWritten = new Promise<void>((resolve) => (written = resolve));
    const late = prisma.$transaction(async (tx) => {
      await tx.notification.create({ data: { userId: user.id, type: NotificationType.REPLY, createdAt: new Date(start - 200) } });
      written();
      await new Promise<void>((resolve) => (commit = resolve));
    });
    await isWritten;
    const sent: Sent[] = [];
    await pushRun(okSender(sent), { now: new Date(start) });
    commit();
    await late;
    expect(sent.flat().map((m) => m.title)).toEqual("mutedTypes" in settings ? [] : ["New event"]);

    sent.length = 0;
    await pushRun(okSender(sent), { now: new Date(start + 10_000) });
    await pushRun(okSender(sent), { now: new Date(start + 20_000) });
    expect(sent.flat().map((m) => m.title)).toEqual(["New reply"]);
  });

  it("leaves a notification that is too new to the next run", async () => {
    const { user } = await phone();
    await notify(user.id);
    const sender = okSender([]);
    await pushRun(sender, { now: new Date() });
    expect(sender).not.toHaveBeenCalled();
    await pushRun(sender);
    expect(sender).toHaveBeenCalledTimes(1);
  });

  it("gives a message's notification the time it is written, so a slow send still pushes", async () => {
    const { user } = await phone();
    const sender = await makeAppUser();
    const { message } = expectOk(await sendMessage(sender.id, user.id, "hello"));
    const notification = await prisma.notification.findFirstOrThrow({ where: { userId: user.id } });
    expect(notification.createdAt.getTime()).toBeGreaterThan(new Date(message.createdAt).getTime());
  });

  it("never moves a phone's mark back when an older run ends late", async () => {
    const { user } = await phone();
    await notify(user.id);
    const newer = Date.now() + 60_000;
    await pushRun(async (messages) => {
      await prisma.pushToken.updateMany({ data: { lastPushedAt: new Date(newer) } });
      return messages.map(() => ({ status: "ok", id: "t" }));
    });
    expect(await lastPushed()).toBe(newer);
  });

  it("tries an unclear request once more, then never again", async () => {
    const { user } = await phone();
    await notify(user.id);
    const unclear = vi.fn<ExpoSender>(async () => {
      throw new ExpoRequestError("unclear", "timeout");
    });
    expect(await pushRun(unclear)).toEqual({ sent: 0, removed: 0, failed: 1 });
    expect(unclear).toHaveBeenCalledTimes(2);
    expect(unclear.mock.calls[1]).toEqual(unclear.mock.calls[0]);
    const next = okSender([]);
    await pushRun(next);
    expect(next).not.toHaveBeenCalled();
  });

  it("goes on when the second try works", async () => {
    await manyPhones(500);
    let calls = 0;
    const run = await pushRun(async (messages) => {
      if (++calls === 1) throw new ExpoRequestError("unclear", "timeout");
      return messages.map(() => ({ status: "ok", id: "t" }));
    });
    expect(run).toEqual({ sent: 500, removed: 0, failed: 0 });
    expect(calls).toBe(6);
  });

  it("ends the run when Expo is down or unclear, and the next run does the rest", async () => {
    await manyPhones(1_000);
    const down = vi.fn<ExpoSender>(async () => {
      throw new ExpoRequestError("unsent", "HTTP 429");
    });
    expect(await pushRun(down)).toEqual({ sent: 0, removed: 0, failed: 300 });
    expect(down).toHaveBeenCalledTimes(3);

    const hangs = vi.fn<ExpoSender>(async () => {
      throw new ExpoRequestError("unclear", "timeout");
    });
    expect((await pushRun(hangs)).failed).toBe(300);
    expect(hangs).toHaveBeenCalledTimes(6);
    expect((await pushRun(okSender([]))).sent).toBe(700);
  });

  it("goes on after one refused request, and tries only that one again", async () => {
    await manyPhones(1_050);
    let calls = 0;
    const run = await pushRun(async (messages) => {
      if (++calls === 2) throw new ExpoRequestError("refused", "HTTP 400");
      return messages.map(() => ({ status: "ok", id: "t" }));
    });
    expect(run).toEqual({ sent: 950, removed: 0, failed: 100 });
    expect((await pushRun(okSender([]))).sent).toBe(100);
  });

  it("tries a push refused for a passing reason again, but not one refused for good", async () => {
    const [a, b] = [await phone(), await phone(undefined, SECOND)];
    await notify(a.user.id);
    await notify(b.user.id);
    const run = await pushRun(async (messages) =>
      messages.map((m) => ({ status: "error", message: `about ${m.to}`, details: { error: m.to === TOKEN ? "MessageRateExceeded" : "InvalidCredentials" } }))
    );
    expect(run).toEqual({ sent: 0, removed: 0, failed: 2 });
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("InvalidCredentials"));
    expect(JSON.stringify([vi.mocked(console.error).mock.calls, vi.mocked(console.warn).mock.calls])).not.toContain("ExponentPushToken");
    const sent: Sent[] = [];
    await pushRun(okSender(sent));
    expect(sent.flat().map((m) => m.to)).toEqual([TOKEN]);
  });

  it("ends after the current requests when the worker stops", async () => {
    await manyPhones(1_000);
    const stopping = new AbortController();
    const run = await pushRun(
      async (messages) => {
        stopping.abort();
        return messages.map(() => ({ status: "ok", id: "t" }));
      },
      { signal: stopping.signal, paceMs: 60_000 }
    );
    expect(run.sent).toBeLessThanOrEqual(300);
    expect((await pushRun(okSender([]))).sent).toBe(1_000 - run.sent);
  });

  it("still counts pushes as sent when their receipts can't be queued", async () => {
    const { user } = await phone();
    await notify(user.id);
    const run = await pushRun(okSender([]), {
      saveReceipts: async () => {
        throw new Error("Redis is down");
      },
    });
    expect(run.sent).toBe(1);
    expect((await pushRun(okSender([]))).sent).toBe(0);
  });

  describe("receipts", () => {
    it("deletes a token that no longer works, and keeps the rest", async () => {
      await phone();
      await phone(undefined, SECOND);
      const tokens = await prisma.pushToken.findMany();
      const id = (token: string) => tokens.find((t) => t.token === token)!.id;
      const fetchReceipts = vi.fn(async () => ({
        one: { status: "error" as const, details: { error: "DeviceNotRegistered" } },
        two: { status: "error" as const, details: { error: "InvalidCredentials" } },
        three: { status: "ok" as const },
      }));
      const result = await checkPushReceipts(
        { sentAt: new Date().toISOString(), sent: [["one", id(TOKEN)], ["two", id(SECOND)], ["three", id(SECOND)], ["four", id(SECOND)]] },
        fetchReceipts
      );
      expect(result).toEqual({ delivered: 1, failed: 2, missing: 1, removed: 1 });
      expect(fetchReceipts).toHaveBeenCalledWith(["one", "two", "three", "four"]);
      expect(await prisma.pushToken.findMany({ select: { token: true } })).toEqual([{ token: SECOND }]);
      expect(console.error).toHaveBeenCalledWith(expect.stringContaining("InvalidCredentials"));
    });

    it("keeps the token of a phone that registered again since, but not because of a push run", async () => {
      const { user, login } = await phone();
      const { id } = await prisma.pushToken.findFirstOrThrow();
      const gone = async () => ({ t: { status: "error" as const, details: { error: "DeviceNotRegistered" } } });
      const sentAt = new Date().toISOString();
      await new Promise((resolve) => setTimeout(resolve, 5));
      await notify(user.id);
      expect((await pushRun(okSender([]))).sent).toBe(1);
      const before = await prisma.pushToken.findFirstOrThrow();
      expect(before.updatedAt.getTime()).toBeLessThanOrEqual(new Date(sentAt).getTime());

      await registerRoute(postJson("/api/v1/me/push-token", { token: TOKEN }, { token: login.accessToken }), ctx());
      expect((await checkPushReceipts({ sentAt, sent: [["t", id]] }, gone)).removed).toBe(0);
      expect((await checkPushReceipts({ sentAt: new Date(Date.now() + 1_000).toISOString(), sent: [["t", id]] }, gone)).removed).toBe(1);
    });
  });

  describe("sendToExpo", () => {
    const message = { to: TOKEN } as ExpoMessage;
    const answers = (status: number, body: unknown) =>
      vi.stubGlobal("fetch", vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })));
    const kind = () => sendToExpo([message]).then(() => "ok", (error: ExpoRequestError) => error.kind);

    it.each([
      [200, { data: [{ status: "ok", id: "1" }] }, "ok"],
      [200, { data: [] }, "unclear"],
      [200, "<html>", "unclear"],
      [504, "", "unclear"],
      [429, { errors: [{ code: "TOO_MANY_REQUESTS" }] }, "unsent"],
      [503, "", "unsent"],
      [400, { errors: [{ code: "PUSH_TOO_MANY_EXPERIENCE_IDS" }] }, "refused"],
      [401, { errors: [{ code: "UNAUTHORIZED" }] }, "refused"],
    ])("HTTP %i with %j is %s", async (status, body, expected) => {
      answers(status, body);
      expect(await kind()).toBe(expected);
    });

    it.each([
      [Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } }), "unsent"],
      [Object.assign(new TypeError("fetch failed"), { cause: { code: "UND_ERR_CONNECT_TIMEOUT" } }), "unsent"],
      [Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET", syscall: "read" } }), "unclear"],
      [new DOMException("The operation was aborted due to timeout", "TimeoutError"), "unclear"],
    ])("%s is %s", async (error, expected) => {
      vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(error)));
      expect(await kind()).toBe(expected);
    });
  });
});
