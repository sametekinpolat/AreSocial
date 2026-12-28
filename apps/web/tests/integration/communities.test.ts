import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  addRule,
  createCommunity,
  getCommunityOverview,
  getCommunitySummary,
  getRulesSettings,
  getUserCommunities,
  joinCommunity,
  leaveCommunity,
  listCommunitiesPage,
  reorderRules,
  respondToInvite,
  sendInvite,
  setMembership,
  INVITE_COOLDOWN_DAYS,
  REFUSED_INVITES_MAX,
} from "@/lib/services/communities";
import { blockUser, unblockUser } from "@/lib/services/blocks";
import { expireOldInvites, INVITE_EXPIRY_DAYS } from "@/lib/services/invite-expiry";
import { countUnreadNotifications, listNotifications } from "@/lib/services/notifications";
import { COMMUNITY_LIMITS, RULE_LIMITS } from "@aresocial/shared/validations/community";
import {
  expectFail,
  expectOk,
  join,
  makeCommunity,
  makeGlobalModerator,
  makeModerator,
  makeUser,
} from "./factories";

describe("createCommunity", () => {
  it("makes the creator owner, member and full-permission moderator", async () => {
    const owner = await makeUser();
    expectOk(await createCommunity(owner.id, { name: "arel_cs", description: "CS club", isNsfw: "on" }));

    const community = await prisma.community.findUniqueOrThrow({
      where: { name: "arel_cs" },
      include: { members: true, moderators: true },
    });
    expect(community).toMatchObject({ ownerId: owner.id, isNsfw: true, status: "ACTIVE" });
    expect(community.members.map((m) => m.userId)).toEqual([owner.id]);
    expect(community.moderators).toEqual([
      expect.objectContaining({
        userId: owner.id,
        canManagePosts: true,
        canRestrictUsers: true,
        canManageSettings: true,
      }),
    ]);
  });

  it("rejects taken and invalid names", async () => {
    const owner = await makeUser();
    expectOk(await createCommunity(owner.id, { name: "arel", description: "", isNsfw: false }));

    expectFail(await createCommunity(owner.id, { name: "arel", description: "", isNsfw: false }), "CONFLICT");
    // Names are unique ignoring case (#140).
    expectFail(await createCommunity(owner.id, { name: "AREL", description: "", isNsfw: false }), "CONFLICT");
    expectFail(await createCommunity(owner.id, { name: "bad name", description: "", isNsfw: false }), "INVALID");
    expectFail(
      await createCommunity(owner.id, { name: "x".repeat(COMMUNITY_LIMITS.nameMax + 1), description: "", isNsfw: false }),
      "INVALID"
    );
    expect(await prisma.community.count()).toBe(1);
  });
});

describe("membership", () => {
  it("joins once and leaves", async () => {
    const community = await makeCommunity(await makeUser());
    const user = await makeUser();

    expectOk(await joinCommunity(user.id, community.id));
    expectFail(await joinCommunity(user.id, community.id), "CONFLICT");
    expect(await getUserCommunities(user.id)).toEqual([{ id: community.id, name: community.name }]);

    expectOk(await leaveCommunity(user.id, community.id));
    expect(await getUserCommunities(user.id)).toEqual([]);
  });

  it("does not let the owner leave, and says to transfer ownership first (#148)", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const result = await leaveCommunity(owner.id, community.id);
    expectFail(result, "CONFLICT");
    expect(result.ok ? "" : result.error).toMatch(/transfer ownership/i);
    const membership = await prisma.communityMember.findUnique({
      where: { userId_communityId: { userId: owner.id, communityId: community.id } },
    });
    expect(membership).not.toBeNull();
  });

  it("tells the sidebar who owns the community, so the owner gets no Leave button (#148)", async () => {
    const owner = await makeUser();
    const member = await makeUser();
    const community = await makeCommunity(owner);
    await join(member, community);

    expect(await getCommunitySummary(community.name, owner.id)).toMatchObject({ viewerIsMember: true, viewerIsOwner: true });
    expect(await getCommunitySummary(community.name, member.id)).toMatchObject({ viewerIsMember: true, viewerIsOwner: false });
    expect(await getCommunitySummary(community.name, null)).toMatchObject({ viewerIsMember: false, viewerIsOwner: false });
  });

  it("lists real communities only, with the viewer's joined ones", async () => {
    const owner = await makeUser();
    const viewer = await makeUser();
    const joined = await makeCommunity(owner);
    await makeCommunity(owner);
    await prisma.community.create({
      data: { name: "u_profile", ownerId: viewer.id, isUserProfile: true, linkedUserId: viewer.id },
    });
    await join(viewer, joined);

    const { items } = expectOk(await listCommunitiesPage(viewer.id));
    expect(items).toHaveLength(2);
    expect(items.map((c) => c.name)).not.toContain("u_profile");
    expect(items.filter((c) => c.isMember).map((c) => c.id)).toEqual([joined.id]);
  });

  it("reports the viewer's role on the community page", async () => {
    const owner = await makeUser();
    const mod = await makeUser();
    const community = await makeCommunity(owner);
    await makeModerator(mod, community, { canManagePosts: true });

    const asMod = await getCommunityOverview(community.name, mod.id);
    expect(asMod?.viewer).toEqual({
      isMember: true,
      isBanned: false,
      canManagePosts: true,
      canManageSettings: false,
      canRestrictUsers: false,
      hasModerationAccess: true,
      isGlobalModerator: false,
    });
    expect(asMod?.community.memberCount).toBe(2);
    expect((await getCommunityOverview(community.name, null))?.viewer.hasModerationAccess).toBe(false);
    expect(await getCommunityOverview("nope", null)).toBeNull();
  });
});

describe("rules", () => {
  const rule = (community: { id: string; name: string }, title: string) => ({
    communityId: community.id,
    communityName: community.name,
    title,
    description: undefined,
  });

  it("appends rules in order and reorders them", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    expectOk(await addRule(owner.id, rule(community, "Be kind")));
    expectOk(await addRule(owner.id, rule(community, "No spam")));

    const rules = await prisma.communityRule.findMany({ orderBy: { displayOrder: "asc" } });
    expect(rules.map((r) => [r.title, r.displayOrder])).toEqual([
      ["Be kind", 0],
      ["No spam", 1],
    ]);

    expectOk(await reorderRules(owner.id, community.id, [rules[1].id, rules[0].id]));
    const reordered = await prisma.communityRule.findMany({ orderBy: { displayOrder: "asc" } });
    expect(reordered.map((r) => r.title)).toEqual(["No spam", "Be kind"]);
  });

  it("lets the owner, global moderators and settings moderators manage rules", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const settingsMod = await makeUser();
    const globalMod = await makeUser();
    await makeModerator(settingsMod, community, { canManageSettings: true });
    await makeGlobalModerator(globalMod);

    for (const actor of [owner, settingsMod, globalMod]) {
      expectOk(await getRulesSettings(actor.id, community.name));
      expectOk(await addRule(actor.id, rule(community, `By ${actor.username}`)));
    }

    const ids = (await prisma.communityRule.findMany({ orderBy: { displayOrder: "asc" } })).map((r) => r.id);
    expectOk(await reorderRules(globalMod.id, community.id, [...ids].reverse()));
    const reordered = await prisma.communityRule.findMany({ orderBy: { displayOrder: "asc" } });
    expect(reordered.map((r) => r.id)).toEqual([...ids].reverse());
  });

  it("does not depend on the owner's own moderator record", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    await prisma.communityModerator.delete({
      where: { userId_communityId: { userId: owner.id, communityId: community.id } },
    });

    expectOk(await addRule(owner.id, rule(community, "Still the owner")));
  });

  it("refuses everyone else", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const postsOnlyMod = await makeUser();
    const member = await makeUser();
    await makeModerator(postsOnlyMod, community, { canManagePosts: true });
    await join(member, community);

    for (const actor of [postsOnlyMod, member, await makeUser()]) {
      expectFail(await getRulesSettings(actor.id, community.name), "FORBIDDEN");
      expectFail(await addRule(actor.id, rule(community, "Nope")), "FORBIDDEN");
      expectFail(await reorderRules(actor.id, community.id, []), "FORBIDDEN");
    }
    expect(await prisma.communityRule.count()).toBe(0);
    expectFail(await getRulesSettings(owner.id, "missing"), "NOT_FOUND");
  });

  it("refuses an order that isn't exactly the current rules, and changes nothing (#381)", async () => {
    const owner = await makeUser();
    const mine = await makeCommunity(owner);
    const theirs = await makeCommunity(await makeUser());
    const foreign = await prisma.communityRule.create({
      data: { communityId: theirs.id, title: "Theirs", displayOrder: 5 },
    });

    for (const title of ["A", "B", "C"]) expectOk(await addRule(owner.id, rule(mine, title)));
    const listed = () => prisma.communityRule.findMany({ where: { communityId: mine.id }, orderBy: { displayOrder: "asc" } });
    const before = await listed();
    const [a, b, c] = before.map((r) => r.id);

    const orders = { missing: [b, a], repeated: [b, a, a], foreign: [b, a, foreign.id], extra: [c, b, a, foreign.id], empty: [] };
    for (const [why, ids] of Object.entries(orders)) {
      expect(await reorderRules(owner.id, mine.id, ids), why).toMatchObject({ ok: false, code: "CONFLICT" });
    }
    expect(await listed()).toEqual(before);
    expect((await prisma.communityRule.findUniqueOrThrow({ where: { id: foreign.id } })).displayOrder).toBe(5);

    await prisma.communityRule.delete({ where: { id: c } });
    expectFail(await reorderRules(owner.id, mine.id, [c, b, a]), "CONFLICT");
    expectOk(await reorderRules(owner.id, mine.id, [b, a]));
    expect((await listed()).map((r) => r.id)).toEqual([b, a]);
  });

  it("gives rules added at the same moment their own positions, up to the limit (#381)", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const { perCommunityMax } = RULE_LIMITS;
    await prisma.communityRule.createMany({
      data: Array.from({ length: perCommunityMax - 3 }, (_, i) => ({ communityId: community.id, title: `Rule ${i}`, displayOrder: i })),
    });

    const results = await Promise.all(["A", "B", "C", "D"].map((title) => addRule(owner.id, rule(community, title))));
    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expectFail(results.find((r) => !r.ok)!, "CONFLICT");
    const positions = (await prisma.communityRule.findMany({ where: { communityId: community.id } })).map((r) => r.displayOrder);
    expect(positions.sort((x, y) => x - y)).toEqual(Array.from({ length: perCommunityMax }, (_, i) => i));
  });

  it("still reorders the rules of a community that has more than the limit (#381)", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    await prisma.communityRule.createMany({
      data: Array.from({ length: RULE_LIMITS.perCommunityMax + 1 }, (_, i) => ({ communityId: community.id, title: `Rule ${i}`, displayOrder: i })),
    });
    const ids = (await prisma.communityRule.findMany({ orderBy: { displayOrder: "asc" } })).map((r) => r.id).reverse();
    expectOk(await reorderRules(owner.id, community.id, ids));
    expect((await prisma.communityRule.findMany({ orderBy: { displayOrder: "asc" } })).map((r) => r.id)).toEqual(ids);
  });

  it("shows rules that share a position in the order they were added (#381)", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    for (const [title, day] of [["Second", 2], ["Third", 3], ["First", 1]] as const) {
      await prisma.communityRule.create({ data: { communityId: community.id, title, displayOrder: 0, createdAt: new Date(Date.UTC(2026, 0, day)) } });
    }
    const expected = ["First", "Second", "Third"];
    expect((await getCommunityOverview(community.name, owner.id))?.community.rules.map((r) => r.title)).toEqual(expected);
    expect((await getCommunitySummary(community.name, owner.id))?.community.rules.map((r) => r.title)).toEqual(expected);
  });
});

describe("invites", () => {
  async function setup() {
    const owner = await makeUser();
    const invitee = await makeUser();
    const community = await makeCommunity(owner);
    const invite = (inviterId: string, username = invitee.username!) =>
      sendInvite(inviterId, { communityId: community.id, communityName: community.name, inviteeUsername: username });
    return { owner, invitee, community, invite };
  }

  it("sends an invite with a notification, and accepting joins the community", async () => {
    const { owner, invitee, community, invite } = await setup();

    expectOk(await invite(owner.id));
    const sent = await prisma.communityInvite.findFirstOrThrow();
    expect(await prisma.notification.findMany()).toEqual([
      expect.objectContaining({ userId: invitee.id, type: "COMMUNITY_INVITE", inviteId: sent.id }),
    ]);

    expectFail(await respondToInvite(owner.id, sent.id, true), "FORBIDDEN");
    expectOk(await respondToInvite(invitee.id, sent.id, true));
    expectFail(await respondToInvite(invitee.id, sent.id, false), "CONFLICT");

    expect(await prisma.communityMember.count({ where: { userId: invitee.id, communityId: community.id } })).toBe(1);
  });

  it("records a declined invite without joining", async () => {
    const { owner, invitee, invite } = await setup();
    await invite(owner.id);
    const sent = await prisma.communityInvite.findFirstOrThrow();

    expectOk(await respondToInvite(invitee.id, sent.id, false));
    expect((await prisma.communityInvite.findUniqueOrThrow({ where: { id: sent.id } })).status).toBe("REJECTED");
    expect(await prisma.communityMember.count({ where: { userId: invitee.id } })).toBe(0);
  });

  it("refuses invalid invites", async () => {
    const { owner, invitee, community, invite } = await setup();
    const outsider = await makeUser();

    expectFail(await invite(outsider.id), "FORBIDDEN");
    expectFail(await invite(owner.id, owner.username!), "INVALID");
    expectFail(await invite(owner.id, "nobody_here"), "NOT_FOUND");

    expectOk(await invite(owner.id));
    expectFail(await invite(owner.id), "CONFLICT");

    await join(outsider, community);
    expectFail(await invite(invitee.id, outsider.username!), "FORBIDDEN");
    expectFail(await invite(owner.id, outsider.username!), "CONFLICT");
  });
});

describe("invite and join abuse (#212)", () => {
  async function setup() {
    const owner = await makeUser();
    const invitee = await makeUser();
    const community = await makeCommunity(owner);
    const invite = (inviterId: string = owner.id) =>
      sendInvite(inviterId, { communityId: community.id, communityName: community.name, inviteeUsername: invitee.username! });
    const ban = (userId: string) =>
      prisma.communityRestriction.create({ data: { communityId: community.id, userId, moderatorId: owner.id, type: "BAN" } });
    return { owner, invitee, community, invite, ban };
  }

  it("refuses invites across a block, either way", async () => {
    const { owner, invitee, invite } = await setup();
    expectOk(await blockUser(invitee.id, { userId: owner.id }));
    expect(await invite()).toMatchObject({ ok: false, code: "FORBIDDEN", error: "You can't invite this user to this community." });

    await prisma.userBlock.deleteMany();
    expectOk(await blockUser(owner.id, { userId: invitee.id }));
    expectFail(await invite(), "FORBIDDEN");
    expect(await prisma.notification.count()).toBe(0);
  });

  it("refuses inviting someone banned from the community, with the same message", async () => {
    const { invitee, invite, ban } = await setup();
    await ban(invitee.id);
    expect(await invite()).toMatchObject({ ok: false, code: "FORBIDDEN", error: "You can't invite this user to this community." });
  });

  it("waits after a declined invite before the community can ask again", async () => {
    const { invitee, invite } = await setup();
    expectOk(await invite());
    const sent = await prisma.communityInvite.findFirstOrThrow();
    expectOk(await respondToInvite(invitee.id, sent.id, false));

    expectFail(await invite(), "CONFLICT");

    const longAgo = new Date(Date.now() - (INVITE_COOLDOWN_DAYS + 1) * 86_400_000);
    await prisma.$executeRaw`UPDATE "CommunityInvite" SET "updatedAt" = ${longAgo} WHERE id = ${sent.id}::uuid`;
    expectOk(await invite());
  });

  it("keeps one pending invite when two are sent at once", async () => {
    const { owner, community, invite } = await setup();
    const member = await makeUser();
    await join(member, community);

    const results = await Promise.all([invite(owner.id), invite(member.id), invite(owner.id)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.code === "CONFLICT")).toBe(true);
    expect(await prisma.communityInvite.count({ where: { status: "PENDING" } })).toBe(1);
    expect(await prisma.notification.count()).toBe(1);
  });

  it("doesn't let an invite get around a ban", async () => {
    const { invitee, invite, ban } = await setup();
    expectOk(await invite());
    const sent = await prisma.communityInvite.findFirstOrThrow();
    await ban(invitee.id);

    expect(await respondToInvite(invitee.id, sent.id, true)).toMatchObject({ ok: false, code: "FORBIDDEN", error: "You are banned from this community." });
    expect(await prisma.communityMember.count({ where: { userId: invitee.id } })).toBe(0);
  });

  it("checks bans and profile communities on every way of joining", async () => {
    const { invitee, community, ban } = await setup();
    await ban(invitee.id);
    expectFail(await joinCommunity(invitee.id, community.id), "FORBIDDEN");
    expectFail(await setMembership(invitee.id, community.id, true), "FORBIDDEN");

    const profile = await prisma.community.findFirstOrThrow({ where: { isUserProfile: true } }).catch(() => null);
    const hidden =
      profile ??
      (await prisma.community.create({ data: { name: "u_profile_x", ownerId: invitee.id, isUserProfile: true }, select: { id: true } }));
    expectFail(await joinCommunity((await makeUser()).id, hidden.id), "NOT_FOUND");
    expectFail(await joinCommunity(invitee.id, "00000000-0000-0000-0000-000000000000"), "NOT_FOUND");
  });
});

describe("unanswered invites (#459)", () => {
  async function setup() {
    const owner = await makeUser();
    const member = await makeUser();
    const invitee = await makeUser();
    const community = await makeCommunity(owner);
    await join(member, community);
    const invite = (inviterId: string = owner.id) =>
      sendInvite(inviterId, { communityId: community.id, communityName: community.name, inviteeUsername: invitee.username! });
    /** The newest invite, after `days` have passed. */
    const latest = async (days = 0) => {
      const { id } = await prisma.communityInvite.findFirstOrThrow({ orderBy: { createdAt: "desc" } });
      return prisma.communityInvite.update({ where: { id }, data: { createdAt: new Date(Date.now() - days * 86_400_000) } });
    };
    const statuses = async () => (await prisma.communityInvite.findMany({ orderBy: { createdAt: "asc" } })).map((i) => i.status);
    return { owner, member, invitee, community, invite, latest, statuses };
  }
  const EXPIRED = INVITE_EXPIRY_DAYS + 1;

  it("lets anyone invite again once the old one expired, with its own notification", async () => {
    const { member, invitee, invite, latest, statuses } = await setup();
    expectOk(await invite());
    await latest(INVITE_EXPIRY_DAYS - 1);
    expectFail(await invite(member.id), "CONFLICT");

    await latest(EXPIRED);
    expect((await listNotifications(invitee.id)).map((n) => n.inviteStatus)).toEqual(["EXPIRED"]);
    expectOk(await invite(member.id));
    expect(await statuses()).toEqual(["EXPIRED", "PENDING"]);
    expect((await listNotifications(invitee.id)).map((n) => n.inviteStatus)).toEqual(["PENDING", "EXPIRED"]);

    // The same member can too, without a waiting time.
    await latest(EXPIRED);
    expectOk(await invite(member.id));
  });

  it("expires sooner when notifications are kept for less time", async () => {
    const { invite, latest } = await setup();
    expectOk(await invite());
    await latest(11);
    process.env.NOTIFICATION_RETENTION_DAYS = "10";
    try {
      expectOk(await invite());
    } finally {
      delete process.env.NOTIFICATION_RETENTION_DAYS;
    }
  });

  it.each([true, false])("refuses an answer to an expired invite (accept: %s)", async (accept) => {
    const { invitee, invite, latest } = await setup();
    expectOk(await invite());
    const { id } = await latest(EXPIRED);
    const refusal = { ok: false, code: "CONFLICT", error: "This invite has expired. You can still join from the community page." };
    expect(await respondToInvite(invitee.id, id, accept)).toMatchObject(refusal);
    expect(await expireOldInvites()).toBe(1);
    expect(await respondToInvite(invitee.id, id, accept)).toMatchObject(refusal);
    expect(await prisma.communityMember.count({ where: { userId: invitee.id } })).toBe(0);
  });

  it("closes only old pending invites in the daily job", async () => {
    const { owner, invitee, community, invite, latest } = await setup();
    expectOk(await invite());
    expect(await expireOldInvites()).toBe(0);
    const old = await latest(EXPIRED);
    const answered = await prisma.communityInvite.create({
      data: { communityId: community.id, inviterId: owner.id, inviteeId: invitee.id, status: "REJECTED", createdAt: old.createdAt },
    });
    expect(await expireOldInvites()).toBe(1);
    expect(await expireOldInvites()).toBe(0);
    expect(await prisma.communityInvite.findUniqueOrThrow({ where: { id: old.id } })).toMatchObject({ status: "EXPIRED", countsAsRefused: true });
    expect((await prisma.communityInvite.findUniqueOrThrow({ where: { id: answered.id } })).status).toBe("REJECTED");
  });

  it("lets someone else replace an invite hidden by a block, and tells nobody about the block", async () => {
    const { owner, member, invitee, invite, statuses } = await setup();
    expectOk(await invite());
    expectOk(await blockUser(invitee.id, { userId: owner.id }));
    expect(await listNotifications(invitee.id)).toEqual([]);

    // Its sender still hears what they would without the block.
    expect(await invite()).toMatchObject({ ok: false, code: "CONFLICT", error: "An invite is already pending for this user." });
    expect(await invite(member.id)).toMatchObject({ ok: true, message: `Invite sent to ${invitee.username}.` });
    expect(await statuses()).toEqual(["EXPIRED", "PENDING"]);
    expect(await prisma.communityInvite.count({ where: { status: "EXPIRED", countsAsRefused: true } })).toBe(0);

    expectOk(await unblockUser(invitee.id, { userId: owner.id }));
    expect((await listNotifications(invitee.id)).map((n) => n.inviteStatus)).toEqual(["PENDING", "EXPIRED"]);
  });

  it("doesn't count an invite that a block hid until it expired", async () => {
    const { owner, invitee, invite, latest } = await setup();
    expectOk(await invite());
    await latest(EXPIRED);
    expectOk(await blockUser(owner.id, { userId: invitee.id }));
    expect(await expireOldInvites()).toBe(1);
    expect((await latest()).countsAsRefused).toBe(false);
  });

  it("sends no notification after three declined or expired invites, until they join", async () => {
    const { invitee, community, invite, latest } = await setup();
    for (let i = 0; i < REFUSED_INVITES_MAX; i++) {
      expectOk(await invite());
      expect(await prisma.notification.count()).toBe(i + 1);
      if (i === 0) {
        const { id } = await latest();
        expectOk(await respondToInvite(invitee.id, id, false));
        const longAgo = new Date(Date.now() - (INVITE_COOLDOWN_DAYS + 1) * 86_400_000);
        await prisma.communityInvite.update({ where: { id }, data: { createdAt: new Date(longAgo.getTime() - 60 * 86_400_000), updatedAt: longAgo } });
      } else {
        await latest(EXPIRED + REFUSED_INVITES_MAX - i);
      }
    }

    expect(await invite()).toMatchObject({ ok: true, message: `Invite sent to ${invitee.username}.` });
    expect(await prisma.notification.count()).toBe(REFUSED_INVITES_MAX);
    expect((await latest()).status).toBe("PENDING");

    // Joining uses the silent invite, and later ones notify again.
    expectOk(await joinCommunity(invitee.id, community.id));
    expect((await latest()).status).toBe("ACCEPTED");
    expectOk(await leaveCommunity(invitee.id, community.id));
    expectOk(await invite());
    expect(await prisma.notification.count()).toBe(REFUSED_INVITES_MAX + 1);
  });

  it.each([
    ["the community page", (userId: string, id: string) => joinCommunity(userId, id)],
    ["the API", (userId: string, id: string) => setMembership(userId, id, true)],
  ])("accepts the open invite when joining from %s", async (_, joinFrom) => {
    const { invitee, community, invite, latest } = await setup();
    expectOk(await invite());
    expect(await countUnreadNotifications(invitee.id)).toBe(1);
    expectOk(await joinFrom(invitee.id, community.id));
    expect((await latest()).status).toBe("ACCEPTED");
    expect(await listNotifications(invitee.id)).toEqual([expect.objectContaining({ inviteStatus: "ACCEPTED", isRead: true })]);

    expectOk(await leaveCommunity(invitee.id, community.id));
    expectOk(await invite());
  });

  it("gives one result for two actions at the same moment", async () => {
    const { owner, member, community, invite, latest } = await setup();
    // Two invites over an expired one.
    expectOk(await invite());
    await latest(EXPIRED);
    const invites = await Promise.all([invite(), invite(member.id)]);
    expect(invites.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.communityInvite.count({ where: { status: "PENDING" } })).toBe(1);

    for (let i = 0; i < 5; i++) {
      const user = await makeUser();
      const isIn = async () => (await prisma.communityMember.count({ where: { userId: user.id, communityId: community.id } })) === 1;
      const send = () => sendInvite(owner.id, { communityId: community.id, communityName: community.name, inviteeUsername: user.username! });
      expectOk(await send());
      const { id } = await prisma.communityInvite.findFirstOrThrow({ where: { inviteeId: user.id } });
      const [accepted, declined] = await Promise.all([respondToInvite(user.id, id, true), respondToInvite(user.id, id, false)]);
      expect(accepted.ok).toBe(!declined.ok);
      expect(await isIn()).toBe(accepted.ok);
      expect((await prisma.communityInvite.findUniqueOrThrow({ where: { id } })).status).toBe(accepted.ok ? "ACCEPTED" : "REJECTED");

      // An invite while they join.
      const other = await makeUser();
      await Promise.all([
        joinCommunity(other.id, community.id),
        sendInvite(owner.id, { communityId: community.id, communityName: community.name, inviteeUsername: other.username! }),
      ]);
      expect(await prisma.communityInvite.count({ where: { inviteeId: other.id, status: "PENDING" } })).toBe(0);
    }
  });
});
