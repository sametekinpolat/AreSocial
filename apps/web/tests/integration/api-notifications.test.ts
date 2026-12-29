import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import * as bus from "@/lib/realtime/bus";
import { blockUser } from "@/lib/services/blocks";
import { sendInvite } from "@/lib/services/communities";
import { GET as listRoute } from "@/app/api/v1/me/notifications/route";
import { GET as unreadRoute } from "@/app/api/v1/me/notifications/unread/route";
import { POST as readRoute } from "@/app/api/v1/me/notifications/[id]/read/route";
import { POST as readAllRoute } from "@/app/api/v1/me/notifications/read-all/route";
import { PUT as inviteRoute } from "@/app/api/v1/invites/[id]/route";
import type { InviteResponse, NotificationsResponse, UnreadCountResponse } from "@aresocial/shared/api";
import { expectOk, makeComment, makeCommunity, makePost, makeUser } from "./factories";
import { ctx, errorCode, json, makeAppUser, postJson, putJson, request, tokenFor } from "./api-helpers";

/** Notifications and invite answers in the app (#163). */

const list = async (token: string) => json<NotificationsResponse>(await listRoute(request("/api/v1/me/notifications", { token }), ctx()), 200);
const unread = async (token: string) =>
  (await json<UnreadCountResponse>(await unreadRoute(request("/api/v1/me/notifications/unread", { token }), ctx()), 200)).unread;
const answer = (id: string, accept: unknown, token?: string) => inviteRoute(putJson(`/api/v1/invites/${id}`, { accept }, { token }), ctx({ id }));

async function invite(owner: { id: string }, invitee: { username: string | null }) {
  const community = await makeCommunity(owner);
  expectOk(await sendInvite(owner.id, { communityId: community.id, communityName: community.name, inviteeUsername: invitee.username }));
  const row = await prisma.communityInvite.findFirstOrThrow({ where: { communityId: community.id } });
  return { community, inviteId: row.id };
}

describe("GET /api/v1/me/notifications", () => {
  it("lists replies and invites with the web's fields and links, and counts unread", async () => {
    const me = await makeAppUser();
    const replier = await makeUser({ username: "replier" });
    const post = await makePost(me, await makeCommunity(me), "Exam tips");
    const comment = await makeComment(replier, post, "Good **luck**");
    const { community, inviteId } = await invite(await makeUser({ username: "host" }), me);
    const token = await tokenFor(me);

    const data = await list(token);
    expect(data.unread).toBe(2);
    expect(data.items).toHaveLength(2);
    const [inv, reply] = data.items;
    expect(inv).toMatchObject({ type: "COMMUNITY_INVITE", actorHandle: "host", inviteId, inviteCommunityName: community.name, inviteStatus: "PENDING" });
    expect(reply).toMatchObject({ type: "REPLY", postId: post.id, postTitle: "Exam tips", commentId: comment.id, excerpt: "Good luck" }); // plain text (#156)
    expect(inv.href).toBe(`/communities/${community.name}`);
    expect(reply.href).toMatch(new RegExp(`/comments/${post.id}/.*\\?comment=${comment.id}$`));
    expect(await unread(token)).toBe(2);
  });

  it("links messages, reports and antivirus blocks to what they're about (#425)", async () => {
    const me = await makeAppUser();
    const uploader = await makeUser({ username: "uploader" });
    const community = await makeCommunity(me);
    const add = async (data: Omit<Prisma.NotificationUncheckedCreateInput, "userId">) =>
      (await prisma.notification.create({ data: { ...data, userId: me.id } })).id;
    const expected = {
      [await add({ type: "DIRECT_MESSAGE", actorId: uploader.id })]: "/messages",
      [await add({ type: "REPORTS", communityId: community.id })]: `/communities/${community.name}/moderation`,
      [await add({ type: "REPORTS" })]: "/moderation",
      [await add({ type: "MALWARE_BLOCKED", actorId: uploader.id })]: "/u/uploader",
      [await add({ type: "MALWARE_BLOCKED" })]: null,
      [await add({ type: "BADGE_REVOKED" })]: null,
    };
    const { items } = await list(await tokenFor(me));
    expect(Object.fromEntries(items.map((n) => [n.id, n.href]))).toEqual(expected);
  });

  it("pages and filters, and answers a wrong query with an error (#475)", async () => {
    const me = await makeAppUser();
    const token = await tokenFor(me);
    await prisma.notification.createMany({
      data: Array.from({ length: 51 }, (_, i) => ({ userId: me.id, type: i ? ("REPLY" as const) : ("COMMUNITY_EVENT" as const), createdAt: new Date(1_800_000_000_000 - i * 1_000) })),
    });
    const get = (query: string) => listRoute(request(`/api/v1/me/notifications${query}`, { token }), ctx());
    // As installed apps ask, without a query: the latest 50.
    const first = await list(token);
    expect(first.items).toHaveLength(50);
    expect(first).toMatchObject({ unread: 51, newest: first.items[0].createdAt });
    const second = await json<NotificationsResponse>(await get(`?cursor=${first.nextCursor}`), 200);
    expect(second).toMatchObject({ items: [{ type: "REPLY" }], nextCursor: null });
    expect((await json<NotificationsResponse>(await get("?filter=events"), 200)).items).toHaveLength(1);
    for (const query of ["?filter=nope", "?since=yesterday", "?cursor=bm9wZQ", `?filter=events&cursor=${first.nextCursor}`]) {
      expect((await get(query)).status, query).toBe(400);
    }
  });

  it("sends nothing from a removed post (#472)", async () => {
    const me = await makeAppUser();
    const post = await makePost(me, await makeCommunity(me), "Exam tips");
    await makeComment(await makeUser(), post, "Private words");
    await prisma.post.update({ where: { id: post.id }, data: { status: "REMOVED" } });
    const data = await list(await tokenFor(me));
    expect(data).toMatchObject({ unread: 1, items: [{ type: "REPLY", postUnavailable: true }] });
    expect(JSON.stringify(data)).not.toMatch(/exam.tips|private words/i);
  });

  it("leaves out notifications from someone you blocked", async () => {
    const me = await makeAppUser();
    const troll = await makeUser();
    await makeComment(troll, await makePost(me, await makeCommunity(me)));
    expectOk(await blockUser(me.id, { userId: troll.id }));
    const token = await tokenFor(me);
    expect(await list(token)).toEqual({ items: [], unread: 0, nextCursor: null, newest: null });
  });

  it("needs a signed-in user", async () => {
    expect(await errorCode(await listRoute(request("/api/v1/me/notifications"), ctx()), 401)).toBe("UNAUTHORIZED");
  });
});

describe("marking read", () => {
  it("marks one, ignores other people's, then marks all", async () => {
    const me = await makeAppUser();
    const other = await makeAppUser();
    const replier = await makeUser();
    const post = await makePost(me, await makeCommunity(me));
    await makeComment(replier, post);
    await makeComment(replier, post);
    await makeComment(replier, await makePost(other, await makeCommunity(other)));
    const token = await tokenFor(me);
    const [first] = (await list(token)).items;
    const theirs = await prisma.notification.findFirstOrThrow({ where: { userId: other.id } });

    await json(await readRoute(postJson(`/api/v1/me/notifications/${first.id}/read`, {}, { token }), ctx({ id: first.id })), 204);
    await json(await readRoute(postJson(`/api/v1/me/notifications/${theirs.id}/read`, {}, { token }), ctx({ id: theirs.id })), 204);
    expect(await unread(token)).toBe(1);
    expect((await prisma.notification.findUniqueOrThrow({ where: { id: theirs.id } })).isRead).toBe(false);

    await json(await readAllRoute(postJson("/api/v1/me/notifications/read-all", {}, { token }), ctx()), 204);
    expect(await unread(token)).toBe(0);
  });

  it("marks all only up to `upTo`, and refuses one that isn't a time (#380)", async () => {
    const me = await makeAppUser();
    const post = await makePost(me, await makeCommunity(me));
    await makeComment(await makeUser(), post);
    const token = await tokenFor(me);
    const [shown] = (await list(token)).items;
    await prisma.notification.create({ data: { userId: me.id, type: "COMMUNITY_EVENT", createdAt: new Date(Date.parse(shown.createdAt) + 1) } });
    const readAll = (upTo: string) =>
      readAllRoute(postJson(`/api/v1/me/notifications/read-all?upTo=${encodeURIComponent(upTo)}`, {}, { token }), ctx());

    expect(await errorCode(await readAll("yesterday"), 400)).toBe("INVALID");
    expect(await unread(token)).toBe(2);
    await json(await readAll(shown.createdAt), 204);
    expect((await list(token)).items.map((n) => [n.type, n.isRead])).toEqual([["COMMUNITY_EVENT", false], ["REPLY", true]]);
  });
});

describe("PUT /api/v1/invites/{id}", () => {
  it("accepts by joining, then refuses a second answer", async () => {
    const me = await makeAppUser();
    const { community, inviteId } = await invite(await makeUser(), me);
    const token = await tokenFor(me);

    expect(await json<InviteResponse>(await answer(inviteId, true, token), 200)).toEqual({ status: "ACCEPTED", message: "You joined the community." });
    expect(await prisma.communityMember.count({ where: { userId: me.id, communityId: community.id } })).toBe(1);
    expect(await errorCode(await answer(inviteId, false, token), 409)).toBe("CONFLICT");
    expect((await list(token)).items[0].inviteStatus).toBe("ACCEPTED");
  });

  it("declines without joining", async () => {
    const me = await makeAppUser();
    const { community, inviteId } = await invite(await makeUser(), me);
    const token = await tokenFor(me);
    expect(await json<InviteResponse>(await answer(inviteId, false, token), 200)).toMatchObject({ status: "REJECTED" });
    expect(await prisma.communityMember.count({ where: { userId: me.id, communityId: community.id } })).toBe(0);
  });

  it.each([true, false])("reads only the invite's own notification, and tells open screens (accept: %s, #549)", async (accept) => {
    const me = await makeAppUser();
    const other = await makeAppUser();
    const host = await makeUser();
    const { community, inviteId } = await invite(host, me);
    expectOk(await sendInvite(host.id, { communityId: community.id, communityName: community.name, inviteeUsername: other.username }));
    await invite(await makeUser(), me);
    const token = await tokenFor(me);
    const otherToken = await tokenFor(other);
    expect(await unread(token)).toBe(2);

    const signal = vi.spyOn(bus, "signalUnread");
    await json(await answer(inviteId, accept, token), 200);
    expect(signal).toHaveBeenCalledWith([me.id]);

    const { items } = await list(token);
    expect(items.find((n) => n.inviteId === inviteId)?.isRead).toBe(true);
    expect(items.find((n) => n.inviteId !== inviteId)?.isRead).toBe(false);
    expect(await unread(token)).toBe(1);
    expect(await unread(otherToken)).toBe(1);
  });

  it("refuses someone else's invite, a closed community, bad input and guests", async () => {
    const me = await makeAppUser();
    const owner = await makeUser();
    const { community, inviteId } = await invite(owner, me);
    const stranger = await tokenFor(await makeAppUser());
    expect(await errorCode(await answer(inviteId, true, stranger), 403)).toBe("FORBIDDEN");

    const token = await tokenFor(me);
    expect(await errorCode(await answer(inviteId, "yes", token), 400)).toBe("INVALID");
    expect(await errorCode(await answer(crypto.randomUUID(), true, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await answer(inviteId, true), 401)).toBe("UNAUTHORIZED");

    await prisma.community.update({ where: { id: community.id }, data: { status: "CLOSED" } });
    expect(await errorCode(await answer(inviteId, true, token), 403)).toBeTruthy();
    expect(await prisma.communityMember.count({ where: { userId: me.id, communityId: community.id } })).toBe(0);
    // A refused answer leaves the notification unread (#549).
    expect(await unread(token)).toBe(1);
  });
});
