import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { requestAccountDeletion } from "@/lib/services/account-deletion";
import { finalizeAccountDeletion } from "@/lib/services/account-deletion-final";
import { createCommunity } from "@/lib/services/communities";
import { restoreCommunity } from "@/lib/services/deleted-communities";
import { assignModerator, deleteCommunity, restrictUser, setCommunityOpen, transferOwnership } from "@/lib/services/moderation";
import type { ExpoMessage } from "@/lib/services/push";
import { POST as addModRoute } from "@/app/api/v1/communities/[name]/moderators/route";
import { PUT as statusRoute } from "@/app/api/v1/communities/[name]/status/route";
import { POST as transferRoute } from "@/app/api/v1/communities/[name]/transfer/route";
import { POST as registerRoute } from "@/app/api/v1/me/push-token/route";
import { PASSWORD, ctx, errorCode, json, makeAppUser, postJson, putJson, signInAs, tokenFor } from "./api-helpers";
import { ALL_PERMISSIONS, expectFail, expectOk, join, makeCommunity, makeGlobalModerator, makeModerator } from "./factories";
import { pushRun } from "./push-helpers";

/** An active community always has an owner who can act (#409). */

type Person = { id: string; username: string | null };
type Place = { id: string; name: string };
const DAY = 86_400_000;

/** An owner with a moderator and a member behind them, and a global moderator. */
async function setup() {
  const [owner, mod, member, globalMod] = [await makeAppUser(), await makeAppUser(), await makeAppUser(), await makeAppUser()];
  await makeGlobalModerator(globalMod);
  const community = await makeCommunity(owner);
  await makeModerator(mod, community, ALL_PERMISSIONS);
  await join(member, community);
  await prisma.notification.deleteMany();
  return { owner, mod, member, globalMod, community };
}

/** Waiting for deletion without handing anything over, as after the old transfer to someone leaving. */
const leave = (user: Person, inDays = 30) =>
  prisma.user.update({ where: { id: user.id }, data: { deletionScheduledAt: new Date(Date.now() + inDays * DAY) } });
const requestDeletion = (user: Person) => requestAccountDeletion(user.id, { confirmUsername: user.username, password: PASSWORD });
const stateOf = (community: Place) =>
  prisma.community.findUniqueOrThrow({ where: { id: community.id }, select: { ownerId: true, status: true } });
const ownerNotices = async (user: Person) =>
  (await prisma.notification.findMany({ where: { userId: user.id, type: "COMMUNITY_ROLE" } })).map((n) => n.details);
const logsOf = (community: Place) =>
  prisma.modLog.findMany({
    where: { communityId: community.id },
    orderBy: { createdAt: "asc" },
    select: { action: true, moderatorId: true, targetUserId: true, details: true },
  });
/** What must never exist. */
const ownerless = () =>
  prisma.community.findMany({
    where: { status: "ACTIVE", deletedAt: null, isUserProfile: false, owner: { deletionScheduledAt: { not: null } } },
    select: { name: true },
  });

describe("someone whose account is being deleted", () => {
  it("can't become owner or moderator, and nothing changes", async () => {
    const w = await setup();
    await leave(w.member);
    const refusal = { ok: false, code: "CONFLICT", error: `u/${w.member.username}'s account is being deleted, so they can't take this role.` };
    expect(await transferOwnership(w.owner.id, w.community.id, w.member.username!)).toEqual(refusal);
    expect(await assignModerator(w.owner.id, w.member.username!, w.community.id, ALL_PERMISSIONS)).toEqual(refusal);

    expect((await stateOf(w.community)).ownerId).toBe(w.owner.id);
    expect(await prisma.communityModerator.count({ where: { userId: w.member.id } })).toBe(0);
    expect(await logsOf(w.community)).toEqual([]);
    expect(await ownerNotices(w.member)).toEqual([]);
  });

  it("is refused in the API too", async () => {
    const w = await setup();
    await leave(w.member);
    const token = await tokenFor(w.owner);
    const { name } = w.community;
    const username = w.member.username!;
    const transfer = await transferRoute(postJson(`/api/v1/communities/${name}/transfer`, { username }, { token }), ctx({ name }));
    expect(await errorCode(transfer, 409)).toBe("CONFLICT");
    const body = { username, permissions: ALL_PERMISSIONS };
    const assign = await addModRoute(postJson(`/api/v1/communities/${name}/moderators`, body, { token }), ctx({ name }));
    expect(await errorCode(assign, 409)).toBe("CONFLICT");
  });

  it("can still be muted and banned", async () => {
    const w = await setup();
    await leave(w.member);
    const restrict = (type: "MUTE" | "BAN") =>
      restrictUser(w.owner.id, { targetUsername: w.member.username!, communityId: w.community.id, type, reason: "Spam" });
    expectOk(await restrict("MUTE"));
    expectOk(await restrict("BAN"));
    expect(await prisma.communityRestriction.count({ where: { userId: w.member.id } })).toBe(2);
  });
});

describe("final deletion of someone who still owns a community", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("hands it over, tells the new owner with a push, and is safe to run twice", async () => {
    vi.stubEnv("PUSH_NOTIFICATIONS", "expo");
    const w = await setup();
    const { accessToken } = await signInAs(w.mod);
    const pushToken = `ExponentPushToken[${w.mod.id}]`;
    const register = postJson("/api/v1/me/push-token", { token: pushToken, platform: "ANDROID" }, { token: accessToken });
    expect((await registerRoute(register, ctx())).status).toBeLessThan(300);
    await prisma.pushToken.updateMany({ data: { lastPushedAt: new Date(Date.now() - 60_000) } });
    await leave(w.owner, -1);

    expect(await finalizeAccountDeletion(w.owner.id)).toBe(true);
    expect(await finalizeAccountDeletion(w.owner.id)).toBe(false);
    expect(await stateOf(w.community)).toEqual({ ownerId: w.mod.id, status: "ACTIVE" });
    expect(await ownerNotices(w.mod)).toEqual([{ change: "OWNER_LEFT" }]);
    expect(await logsOf(w.community)).toEqual([
      { action: "TRANSFER_COMMUNITY_OWNERSHIP", moderatorId: w.owner.id, targetUserId: w.mod.id, details: { reason: "account_deletion" } },
    ]);

    const pushed: ExpoMessage[] = [];
    await pushRun(async (messages) => {
      pushed.push(...messages);
      return messages.map((_, i) => ({ status: "ok" as const, id: `ticket-${i}` }));
    });
    expect(pushed.map((m) => m.to)).toEqual([pushToken]);
  });

  it("closes it when nobody can take over", async () => {
    const w = await setup();
    for (const user of [w.mod, w.member]) await leave(user);
    await leave(w.owner, -1);
    expect(await finalizeAccountDeletion(w.owner.id)).toBe(true);
    expect(await stateOf(w.community)).toEqual({ ownerId: w.owner.id, status: "CLOSED" });
    expect((await logsOf(w.community)).map((l) => l.action)).toEqual(["CLOSE_COMMUNITY"]);
  });

  it("keeps a closed community closed: with a new owner if there is one, and without a second log entry if not", async () => {
    const w = await setup();
    const alone = await makeCommunity(w.owner);
    await prisma.community.updateMany({ data: { status: "CLOSED" } });
    await leave(w.owner, -1);
    expect(await finalizeAccountDeletion(w.owner.id)).toBe(true);
    expect(await stateOf(w.community)).toEqual({ ownerId: w.mod.id, status: "CLOSED" });
    expect(await stateOf(alone)).toEqual({ ownerId: w.owner.id, status: "CLOSED" });
    expect(await logsOf(alone)).toEqual([]);
    // The new owner can open it again.
    expectOk(await setCommunityOpen(w.mod.id, w.community.id, true));
  });

  it("leaves a deleted community alone", async () => {
    const w = await setup();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    await leave(w.owner, -1);
    expect(await finalizeAccountDeletion(w.owner.id)).toBe(true);
    expect((await stateOf(w.community)).ownerId).toBe(w.owner.id);
    expect(await ownerNotices(w.mod)).toEqual([]);
  });
});

describe("reopening a community", () => {
  it.each(["leaving", "gone"])("gives it a new owner when the old one is %s", async (state) => {
    const w = await setup();
    await prisma.community.update({ where: { id: w.community.id }, data: { status: "CLOSED" } });
    await leave(w.owner);
    // As the accounts emptied before #409: still the owner.
    if (state === "gone") await prisma.user.update({ where: { id: w.owner.id }, data: { deletedAt: new Date(), username: null } });

    expect(await setCommunityOpen(w.globalMod.id, w.community.id, true)).toMatchObject({
      ok: true,
      message: `Community reopened. u/${w.mod.username} is its new owner.`,
    });
    expect(await stateOf(w.community)).toEqual({ ownerId: w.mod.id, status: "ACTIVE" });
    expect(await ownerNotices(w.mod)).toEqual([{ change: "OWNER_LEFT" }]);
    expect(await logsOf(w.community)).toEqual([
      { action: "REOPEN_COMMUNITY", moderatorId: w.globalMod.id, targetUserId: null, details: { byPlatform: true } },
      { action: "TRANSFER_COMMUNITY_OWNERSHIP", moderatorId: w.globalMod.id, targetUserId: w.mod.id, details: { reopened: true } },
    ]);
  });

  it("is refused, and changes nothing, when nobody can take over", async () => {
    const w = await setup();
    await prisma.community.update({ where: { id: w.community.id }, data: { status: "CLOSED" } });
    for (const user of [w.owner, w.mod, w.member]) await leave(user);
    const { name } = w.community;
    const token = await tokenFor(w.globalMod);
    const response = await statusRoute(putJson(`/api/v1/communities/${name}/status`, { closed: false }, { token }), ctx({ name }));
    expect(await json<{ error: unknown }>(response, 409)).toMatchObject({
      error: { code: "CONFLICT", message: expect.stringContaining("nobody else can take over") },
    });
    expect(await stateOf(w.community)).toEqual({ ownerId: w.owner.id, status: "CLOSED" });
    expect(await logsOf(w.community)).toEqual([]);
  });

  it("repairs an active community whose owner is gone, by closing it first", async () => {
    const w = await setup();
    await leave(w.owner, -1);
    await prisma.user.update({ where: { id: w.owner.id }, data: { deletedAt: new Date(), username: null } });
    expect(await ownerless()).toHaveLength(1);
    expectOk(await setCommunityOpen(w.globalMod.id, w.community.id, false, "Harassment"));
    expectOk(await setCommunityOpen(w.globalMod.id, w.community.id, true));
    expect(await ownerless()).toEqual([]);
  });

  it("changes nothing else when the owner is still there", async () => {
    const w = await setup();
    expectOk(await setCommunityOpen(w.owner.id, w.community.id, false));
    expect(await setCommunityOpen(w.globalMod.id, w.community.id, true)).toMatchObject({ message: "Community reopened." });
    expect((await stateOf(w.community)).ownerId).toBe(w.owner.id);
  });
});

describe("a deletion request at the same moment", () => {
  type World = Awaited<ReturnType<typeof setup>>;
  const close = (w: World) => prisma.community.update({ where: { id: w.community.id }, data: { status: "CLOSED" } });
  const races: [string, (w: World) => Promise<unknown>, (w: World) => Promise<unknown>[]][] = [
    ["as a transfer to them", async () => {}, (w) => [requestDeletion(w.member), transferOwnership(w.owner.id, w.community.id, w.member.username!)]],
    ["as the owner's transfer", async () => {}, (w) => [requestDeletion(w.owner), transferOwnership(w.owner.id, w.community.id, w.member.username!)]],
    ["as the next owner's request", async () => {}, (w) => [requestDeletion(w.owner), requestDeletion(w.mod)]],
    [
      "as creating a community",
      async () => {},
      (w) => [requestDeletion(w.owner), createCommunity(w.owner.id, { name: `new_${w.owner.username}`.slice(0, 20), description: "", isNsfw: false })],
    ],
    ["as reopening", close, (w) => [requestDeletion(w.owner), setCommunityOpen(w.globalMod.id, w.community.id, true)]],
    [
      "as restoring",
      (w) => deleteCommunity(w.owner.id, w.community.id),
      (w) => [requestDeletion(w.owner), restoreCommunity(w.globalMod.id, { communityId: w.community.id, reason: "By mistake" })],
    ],
  ];

  it.each(races)("%s never leaves a leaving owner", async (_, prepare, race) => {
    for (let i = 0; i < 6; i++) {
      const w = await setup();
      await prepare(w);
      // Everyone waits at the lock, then goes in either order.
      let running: Promise<unknown>[] = [];
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('community-ownership'))`;
        running = race(w);
        if (i % 2) running.reverse();
        // Password check and reads first: a request that decided too early would keep its old answer.
        await new Promise((resolve) => setTimeout(resolve, 400));
      });
      const results = await Promise.all(running);
      expect(results).not.toContainEqual(expect.objectContaining({ code: "INTERNAL" }));
      expect(await ownerless()).toEqual([]);
      await prisma.globalModerator.deleteMany();
    }
  });

  it("refuses a new community once the account is leaving", async () => {
    const user = await makeAppUser();
    await leave(user);
    expectFail(await createCommunity(user.id, { name: "too_late", description: "", isNsfw: false }), "FORBIDDEN");
    expect(await prisma.community.count()).toBe(0);
  });
});
