import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COMMUNITY_RESTORE_DAYS } from "@aresocial/shared/communities";
import { prisma } from "@/lib/prisma";
import { getCommunityOverview, joinCommunity } from "@/lib/services/communities";
import { getDeletedCommunities, hideDeletedCommunityPhotos, restoreCommunity } from "@/lib/services/deleted-communities";
import { deleteCommunity, getModeratedCommunity, restrictUser, setCommunityOpen } from "@/lib/services/moderation";
import { countUnreadNotifications, listNotifications } from "@/lib/services/notifications";
import { getPost } from "@/lib/services/posts";
import { getPlatformReports, reportPost } from "@/lib/services/reports";
import { sendPendingPushes, type ExpoMessage, type ExpoTicket } from "@/lib/services/push";
import { POST as registerRoute } from "@/app/api/v1/me/push-token/route";
import { ctx, json, makeAppUser, postJson, signInAs } from "./api-helpers";
import {
  ALL_PERMISSIONS,
  expectFail,
  expectOk,
  join,
  makeCommunity,
  makeGlobalModerator,
  makeImageUpload,
  makeModerator,
  makePost,
} from "./factories";

/** After a community was deleted (#399): telling its moderators, restoring it, and its photos. */

const DAY = 86_400_000;
const REASON = "The owner's account was stolen";

async function setup() {
  const [owner, mod, member, globalMod] = [await makeAppUser(), await makeAppUser(), await makeAppUser(), await makeAppUser()];
  await makeGlobalModerator(globalMod);
  const community = await makeCommunity(owner);
  await makeModerator(mod, community, ALL_PERMISSIONS);
  await join(member, community);
  const post = await makePost(member, community);
  await prisma.notification.deleteMany();
  return { owner, mod, member, globalMod, community, post };
}

const restore = (user: { id: string }, community: { id: string }, reason = REASON) =>
  restoreCommunity(user.id, { communityId: community.id, reason });
const deletedDaysAgo = (community: { id: string }, days: number) =>
  prisma.community.update({ where: { id: community.id }, data: { deletedAt: new Date(Date.now() - days * DAY) } });
const isDeleted = async (community: { id: string }) =>
  (await prisma.community.findUniqueOrThrow({ where: { id: community.id } })).deletedAt !== null;
const leave = (user: { id: string }) =>
  prisma.user.update({ where: { id: user.id }, data: { deletionScheduledAt: new Date(Date.now() + 30 * DAY) } });

describe("telling the moderators", () => {
  beforeEach(() => vi.stubEnv("PUSH_NOTIFICATIONS", "expo"));
  afterEach(() => vi.unstubAllEnvs());

  it("notifies and pushes to every moderator but the owner, and no members", async () => {
    const w = await setup();
    const { accessToken } = await signInAs(w.mod);
    await json(await registerRoute(postJson("/api/v1/me/push-token", { token: "ExponentPushToken[abc]" }, { token: accessToken }), ctx()), 200);
    await prisma.pushToken.updateMany({ data: { lastPushedAt: new Date(Date.now() - 60_000) } });

    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    expect(await listNotifications(w.mod.id)).toMatchObject([
      { type: "COMMUNITY_DELETED", communityName: w.community.name, actorHandle: null, href: null, isRead: false },
    ]);
    expect(await countUnreadNotifications(w.mod.id)).toBe(1);
    expect([await listNotifications(w.owner.id), await listNotifications(w.member.id)]).toEqual([[], []]);

    const sent: ExpoMessage[] = [];
    await sendPendingPushes(new Date(), async (messages): Promise<ExpoTicket[]> => {
      sent.push(...messages);
      return messages.map(() => ({ status: "ok", id: "t" }));
    });
    expect(sent).toMatchObject([{ title: "Community deleted", badge: 1, data: { url: "/notifications" } }]);
    expect(JSON.stringify(sent)).not.toContain(w.community.name);
  });

  it("tells them once when it's deleted twice at once", async () => {
    const w = await setup();
    await Promise.all([deleteCommunity(w.owner.id, w.community.id), deleteCommunity(w.owner.id, w.community.id)]);
    expect(await prisma.notification.count()).toBe(1);
  });
});

describe("the list", () => {
  it("shows global moderators who deleted what, when, and until when it can come back", async () => {
    const w = await setup();
    const old = await makeCommunity(w.owner);
    await makeCommunity(w.owner);
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expectOk(await deleteCommunity(w.owner.id, old.id));
    await deletedDaysAgo(old, COMMUNITY_RESTORE_DAYS + 1);

    const list = expectOk(await getDeletedCommunities(w.globalMod.id));
    expect(list).toMatchObject([
      { name: w.community.name, canRestore: true, deletedBy: { username: w.owner.username } },
      { name: old.name, canRestore: false },
    ]);
    expect(list[0].restoreUntil.getTime() - list[0].deletedAt.getTime()).toBe(COMMUNITY_RESTORE_DAYS * DAY);
    for (const user of [w.owner, w.mod]) expectFail(await getDeletedCommunities(user.id), "FORBIDDEN");
  });
});

describe("restoring", () => {
  it("is for global moderators, with a reason", async () => {
    const w = await setup();
    expectFail(await restore(w.globalMod, w.community), "NOT_FOUND");
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    for (const user of [w.owner, w.mod, w.member]) expectFail(await restore(user, w.community), "FORBIDDEN");
    expectFail(await restore(w.globalMod, w.community, "  "), "INVALID");
    expect(await isDeleted(w.community)).toBe(true);
  });

  it.each([true, false])("brings everything back as it was (open: %s), and logs the reason", async (open) => {
    const w = await setup();
    if (!open) expectOk(await setCommunityOpen(w.owner.id, w.community.id, false));
    const before = await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } });
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expectOk(await restore(w.globalMod, w.community));

    expect(await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).toEqual(before);
    expect(before.status).toBe(open ? "ACTIVE" : "CLOSED");
    expect(await getCommunityOverview(w.community.name, w.member.id)).not.toBeNull();
    expect(await getPost(w.post.id, w.member.id)).not.toBeNull();
    expect(await getModeratedCommunity(w.community.name, w.mod.id)).toMatchObject({ isDeleted: false });
    expect(await prisma.modLog.findMany({ where: { action: "RESTORE_COMMUNITY" } })).toMatchObject([
      { communityId: w.community.id, moderatorId: w.globalMod.id, details: { reason: REASON, deletedById: w.owner.id } },
    ]);
    // "c/… was deleted" isn't true any more.
    expect(await listNotifications(w.mod.id)).toEqual([]);
    expect(expectOk(await getDeletedCommunities(w.globalMod.id))).toEqual([]);
  });

  it("logs one entry when two restore it at once", async () => {
    const w = await setup();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    const results = await Promise.all([restore(w.globalMod, w.community), restore(w.globalMod, w.community)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.modLog.count({ where: { action: "RESTORE_COMMUNITY" } })).toBe(1);
  });

  it("works until the last day and not after", async () => {
    const w = await setup();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    await deletedDaysAgo(w.community, COMMUNITY_RESTORE_DAYS);
    expectFail(await restore(w.globalMod, w.community), "CONFLICT");
    await deletedDaysAgo(w.community, COMMUNITY_RESTORE_DAYS - 0.01);
    expectOk(await restore(w.globalMod, w.community));
  });
});

describe("restoring without its owner", () => {
  it("gives it to a moderator when the owner's account is being deleted", async () => {
    const w = await setup();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    await leave(w.owner);
    expect(await restore(w.globalMod, w.community)).toMatchObject({
      ok: true,
      message: `c/${w.community.name} is back. u/${w.mod.username} is its new owner.`,
    });
    expect((await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).ownerId).toBe(w.mod.id);
    expect(await prisma.modLog.findFirstOrThrow({ where: { action: "TRANSFER_COMMUNITY_OWNERSHIP" } })).toMatchObject({
      moderatorId: w.globalMod.id,
      targetUserId: w.mod.id,
    });
  });

  it("gives it to a member who isn't leaving or banned, with every permission", async () => {
    const w = await setup();
    const banned = await makeAppUser();
    expectOk(await joinCommunity(banned.id, w.community.id));
    expectOk(await restrictUser(w.owner.id, { targetUsername: banned.username!, communityId: w.community.id, type: "BAN", reason: "Threats" }));
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    await leave(w.owner);
    await leave(w.mod);
    expectOk(await restore(w.globalMod, w.community));
    expect((await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).ownerId).toBe(w.member.id);
    expect(
      await prisma.communityModerator.findUniqueOrThrow({
        where: { userId_communityId: { userId: w.member.id, communityId: w.community.id } },
      })
    ).toMatchObject(ALL_PERMISSIONS);
  });

  it("is refused, and changes nothing, when nobody is left", async () => {
    const w = await setup();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    for (const user of [w.owner, w.mod, w.member]) await leave(user);
    expectFail(await restore(w.globalMod, w.community), "CONFLICT");
    expect(await isDeleted(w.community)).toBe(true);
    expect(await prisma.modLog.count({ where: { action: "RESTORE_COMMUNITY" } })).toBe(0);
  });
});

describe("its photos", () => {
  it("are for global moderators only once it can't be restored, and other communities keep theirs", async () => {
    const w = await setup();
    const other = await makeCommunity(w.owner);
    const otherPost = await makePost(w.owner, other);
    const [photo, otherPhoto] = [await makeImageUpload(w.member), await makeImageUpload(w.owner)];
    await prisma.media.update({ where: { id: photo.id }, data: { postId: w.post.id } });
    await prisma.media.update({ where: { id: otherPhoto.id }, data: { postId: otherPost.id } });
    const access = async (m: { id: string }) => (await prisma.media.findUniqueOrThrow({ where: { id: m.id } })).access;

    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    await deletedDaysAgo(w.community, COMMUNITY_RESTORE_DAYS - 1);
    expect(await hideDeletedCommunityPhotos()).toBe(0);
    expect(await access(photo)).toBe("PUBLIC");

    await deletedDaysAgo(w.community, COMMUNITY_RESTORE_DAYS + 1);
    expect(await hideDeletedCommunityPhotos()).toBe(1);
    expect([await access(photo), await access(otherPhoto)]).toEqual(["ADMINS", "PUBLIC"]);
    expect(await hideDeletedCommunityPhotos()).toBe(0);
  });

  it("are offered next to a reported post while its page is gone", async () => {
    const w = await setup();
    const photo = await makeImageUpload(w.member);
    await prisma.media.update({ where: { id: photo.id }, data: { postId: w.post.id } });
    expectOk(await reportPost(w.mod.id, w.post.id, { category: "SPAM" }));
    const queue = async () => expectOk(await getPlatformReports(w.globalMod.id)).items;
    expect(await queue()).toMatchObject([{ post: { photoCount: 0 } }]);
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expect(await queue()).toMatchObject([{ post: { photoCount: 1 } }]);
  });
});
