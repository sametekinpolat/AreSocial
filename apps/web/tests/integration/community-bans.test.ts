import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getDeletionPlan, requestAccountDeletion } from "@/lib/services/account-deletion";
import { deleteComment, setCommentVote } from "@/lib/services/comments";
import { getCommunityOverview, getCommunitySummary, joinCommunity, respondToInvite, sendInvite, setMembership } from "@/lib/services/communities";
import { lockMembership } from "@/lib/services/community-access";
import { createEvent, setRsvp, toggleRsvp } from "@/lib/services/events";
import { assignModerator, resolveReportWithAction, restrictUser, revokeRestriction, transferOwnership } from "@/lib/services/moderation";
import { deletePost, setPostVote } from "@/lib/services/posts";
import { reportComment } from "@/lib/services/reports";
import { PUT as rsvpRoute } from "@/app/api/v1/events/[id]/rsvp/route";
import { PUT as membershipRoute } from "@/app/api/v1/communities/[name]/membership/route";
import { POST as inviteRoute } from "@/app/api/v1/communities/[name]/invites/route";
import { PUT as postVoteRoute } from "@/app/api/v1/posts/[id]/vote/route";
import { PUT as commentVoteRoute } from "@/app/api/v1/comments/[id]/vote/route";
import { PASSWORD, ctx, errorCode, makeAppUser, postJson, putJson, tokenFor } from "./api-helpers";
import {
  ALL_PERMISSIONS,
  expectFail,
  expectOk,
  hoursFromNow,
  join,
  makeComment,
  makeCommunity,
  makeGlobalModerator,
  makeModerator,
  makePost,
  makeUser,
} from "./factories";

/** A community ban ends the membership and everything that comes with it (#401). */

type Person = { id: string; username: string | null };
type Place = { id: string; name: string };
const BANNED = { ok: false, code: "FORBIDDEN", error: "You are banned from this community." };

/** A community with a member, an event they go to, one that has ended, and one elsewhere. */
async function setup() {
  const owner = await makeAppUser();
  const member = await makeAppUser();
  const community = await makeCommunity(owner);
  await join(member, community);
  const elsewhere = await makeCommunity(owner);
  await join(member, elsewhere);
  const [upcoming, past, other] = [await makeEvent(owner, community), await makeEvent(owner, community), await makeEvent(owner, elsewhere)];
  for (const id of [upcoming, past, other]) expectOk(await setRsvp(member.id, id, true));
  await prisma.event.update({ where: { id: past }, data: { startTime: hoursFromNow(-3), endTime: hoursFromNow(-1) } });
  return { owner, member, community, elsewhere, upcoming, past, other };
}

async function makeEvent(host: Person, community: Place) {
  const { eventId } = expectOk(
    await createEvent(host.id, {
      communityId: community.id,
      communityName: community.name,
      title: "Study night",
      description: "",
      startTime: hoursFromNow(24),
      endTime: hoursFromNow(26),
    })
  );
  return eventId;
}

const ban = (actor: Person, target: Person, community: Place) =>
  restrictUser(actor.id, { targetUsername: target.username!, communityId: community.id, type: "BAN" });
/** Only the restriction, as bans were before #401. */
const oldBan = (moderator: Person, user: Person, community: Place, expiresAt: Date | null = null) =>
  prisma.communityRestriction.create({ data: { communityId: community.id, userId: user.id, moderatorId: moderator.id, type: "BAN", expiresAt } });

const isMemberOf = async (user: Person, community: Place) =>
  (await prisma.communityMember.count({ where: { userId: user.id, communityId: community.id } })) === 1;
const isModeratorOf = async (user: Person, community: Place) =>
  (await prisma.communityModerator.count({ where: { userId: user.id, communityId: community.id } })) === 1;
const memberCount = async ({ id }: Place) => (await prisma.community.findUniqueOrThrow({ where: { id } })).memberCount;
const goingTo = async (user: Person) =>
  (await prisma.eventParticipant.findMany({ where: { userId: user.id } })).map((p) => p.eventId).sort();

async function pendingReport(owner: Person, author: Person, community: Place) {
  const post = await makePost(owner, community);
  const comment = await makeComment(author, post);
  expectOk(await reportComment((await makeUser()).id, comment.id, { category: "HATE", note: "rude" }));
  return prisma.report.findFirstOrThrow({ where: { commentId: comment.id } });
}

describe("what a ban ends", () => {
  const paths = {
    "the ban form": ban,
    "a report": async (actor: Person, target: Person, community: Place) => {
      const report = await pendingReport(actor, target, community);
      return resolveReportWithAction(actor.id, report.id, community.id, "ban");
    },
  };

  it.each(Object.entries(paths))("from %s: membership, moderator role and upcoming RSVPs, all logged", async (_, banVia) => {
    const w = await setup();
    await prisma.communityModerator.create({ data: { userId: w.member.id, communityId: w.community.id, ...ALL_PERMISSIONS } });
    const { joinedAt } = await prisma.communityMember.findFirstOrThrow({ where: { userId: w.member.id, communityId: w.community.id } });

    expectOk<unknown>(await banVia(w.owner, w.member, w.community));

    expect(await isMemberOf(w.member, w.community)).toBe(false);
    expect(await isModeratorOf(w.member, w.community)).toBe(false);
    expect(await memberCount(w.community)).toBe(1);
    expect(await goingTo(w.member)).toEqual([w.past, w.other].sort());
    expect(await isMemberOf(w.member, w.elsewhere)).toBe(true);
    const log = await prisma.modLog.findFirstOrThrow({ where: { action: "BAN_USER" } });
    expect(log.details).toMatchObject({
      joinedAt: joinedAt.toISOString(),
      removedModerator: ALL_PERMISSIONS,
      cancelledEventIds: [w.upcoming],
    });
  });

  it("works for someone who never joined", async () => {
    const w = await setup();
    const stranger = await makeUser();
    expectOk(await ban(w.owner, stranger, w.community));
    expect(await memberCount(w.community)).toBe(2);
    const log = await prisma.modLog.findFirstOrThrow({ where: { action: "BAN_USER" } });
    expect(log.details).toMatchObject({ joinedAt: null, removedModerator: null, cancelledEventIds: [] });
  });

  it("a mute ends nothing, from either path", async () => {
    const w = await setup();
    await prisma.communityModerator.create({ data: { userId: w.member.id, communityId: w.community.id } });
    const report = await pendingReport(w.owner, w.member, w.community);
    const before = await goingTo(w.member);
    expectOk(await resolveReportWithAction(w.owner.id, report.id, w.community.id, "mute_1d"));
    await prisma.communityRestriction.deleteMany();
    expectOk(await restrictUser(w.owner.id, { targetUsername: w.member.username!, communityId: w.community.id, type: "MUTE" }));

    expect(await isMemberOf(w.member, w.community)).toBe(true);
    expect(await isModeratorOf(w.member, w.community)).toBe(true);
    expect(await goingTo(w.member)).toEqual(before);
  });
});

describe("who can be banned", () => {
  it("never the owner or a global moderator, and a moderator only by the owner or a global moderator", async () => {
    const w = await setup();
    const [mod, otherMod, globalMod, plainGlobal] = [await makeUser(), await makeUser(), await makeUser(), await makeUser()];
    await makeModerator(mod, w.community, ALL_PERMISSIONS);
    await makeModerator(otherMod, w.community);
    await makeGlobalModerator(globalMod);
    // The rule is about the role, with or without an authenticator app.
    await makeGlobalModerator(plainGlobal, { withAuthenticator: false });

    for (const actor of [mod, globalMod]) expectFail(await ban(actor, w.owner, w.community), "FORBIDDEN");
    for (const actor of [mod, w.owner]) {
      expectFail(await ban(actor, globalMod, w.community), "FORBIDDEN");
      expectFail(await ban(actor, plainGlobal, w.community), "FORBIDDEN");
    }
    expectFail(await ban(mod, otherMod, w.community), "FORBIDDEN");
    expect(await prisma.communityRestriction.count()).toBe(0);
    expect(await isModeratorOf(otherMod, w.community)).toBe(true);

    expectOk(await ban(mod, w.member, w.community));
    expectOk(await ban(w.owner, otherMod, w.community));
    expectOk(await ban(globalMod, mod, w.community));
  });

  it("a refused ban leaves the report and the comment as they were", async () => {
    const w = await setup();
    const mod = await makeUser();
    await makeModerator(mod, w.community, ALL_PERMISSIONS);
    const report = await pendingReport(w.owner, w.owner, w.community);

    expectFail(await resolveReportWithAction(mod.id, report.id, w.community.id, "ban"), "FORBIDDEN");

    expect((await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("PENDING");
    expect((await prisma.comment.findUniqueOrThrow({ where: { id: report.commentId! } })).isDeleted).toBe(false);
    expect(await prisma.modLog.count()).toBe(0);
  });
});

describe("while banned", () => {
  it("can't join, RSVP, invite or vote, in the services or over the API", async () => {
    const w = await setup();
    const friend = await makeUser();
    const post = await makePost(w.owner, w.community);
    const comment = await makeComment(w.owner, post);
    expectOk(await ban(w.owner, w.member, w.community));
    const id = w.member.id;
    const invite = { communityId: w.community.id, communityName: w.community.name, inviteeUsername: friend.username };

    expect(await joinCommunity(id, w.community.id)).toMatchObject(BANNED);
    expect(await setMembership(id, w.community.id, true)).toMatchObject(BANNED);
    expect(await toggleRsvp(id, w.upcoming)).toMatchObject(BANNED);
    expect(await setRsvp(id, w.upcoming, true)).toMatchObject(BANNED);
    expect(await sendInvite(id, invite)).toMatchObject(BANNED);
    for (const value of [1, -1] as const) {
      expect(await setPostVote(id, post.id, value)).toMatchObject(BANNED);
      expect(await setCommentVote(id, comment.id, value)).toMatchObject(BANNED);
    }

    const token = await tokenFor(w.member);
    const name = ctx({ name: w.community.name });
    const responses = [
      await membershipRoute(putJson(`/api/v1/communities/${w.community.name}/membership`, { member: true }, { token }), name),
      await inviteRoute(postJson(`/api/v1/communities/${w.community.name}/invites`, { username: friend.username }, { token }), name),
      await rsvpRoute(putJson(`/api/v1/events/${w.upcoming}/rsvp`, { going: true }, { token }), ctx({ id: w.upcoming })),
      await postVoteRoute(putJson(`/api/v1/posts/${post.id}/vote`, { value: 1 }, { token }), ctx({ id: post.id })),
      await commentVoteRoute(putJson(`/api/v1/comments/${comment.id}/vote`, { value: 1 }, { token }), ctx({ id: comment.id })),
    ];
    for (const response of responses) expect(await errorCode(response, 403)).toBe("FORBIDDEN");
    expect(await prisma.postVote.count({ where: { userId: id } })).toBe(0);
    expect(await prisma.communityInvite.count()).toBe(0);
  });

  it("are told so where Join would be, and nobody else is", async () => {
    const w = await setup();
    const seenBy = async (viewerId: string | null, { name }: Place) => [
      (await getCommunityOverview(name, viewerId))?.viewer.isBanned,
      (await getCommunitySummary(name, viewerId))?.viewerIsBanned,
    ];
    expect(await seenBy(w.member.id, w.community)).toEqual([false, false]);
    expectOk(await ban(w.owner, w.member, w.community));

    expect(await seenBy(w.member.id, w.community)).toEqual([true, true]);
    expect(await seenBy(w.member.id, w.elsewhere)).toEqual([false, false]);
    for (const viewer of [w.owner.id, null]) expect(await seenBy(viewer, w.community)).toEqual([false, false]);

    await prisma.communityRestriction.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await seenBy(w.member.id, w.community)).toEqual([false, false]);
  });

  it("can take back a vote or an RSVP and delete their own content; earlier votes stay until then", async () => {
    const w = await setup();
    const post = await makePost(w.owner, w.community);
    const comment = await makeComment(w.owner, post);
    const ownPost = await makePost(w.member, w.community);
    const ownComment = await makeComment(w.member, post);
    expectOk(await setPostVote(w.member.id, post.id, 1));
    expectOk(await setCommentVote(w.member.id, comment.id, 1));
    expectOk(await ban(w.owner, w.member, w.community));
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).upvotes).toBe(2);

    expect(expectOk(await setPostVote(w.member.id, post.id, 0))).toMatchObject({ upvotes: 1, myVote: null });
    expect(expectOk(await setCommentVote(w.member.id, comment.id, 0))).toMatchObject({ upvotes: 1, myVote: null });
    // An RSVP from before #401, both ways of cancelling.
    for (const cancel of [() => toggleRsvp(w.member.id, w.upcoming), () => setRsvp(w.member.id, w.upcoming, false)]) {
      await prisma.eventParticipant.create({ data: { eventId: w.upcoming, userId: w.member.id } });
      expect(expectOk<{ going: boolean }>(await cancel()).going).toBe(false);
    }
    expectOk(await deleteComment(w.member.id, ownComment.id));
    expectOk(await deletePost(w.member.id, ownPost.id));
  });

  it("can join again after the ban is lifted or expires, but isn't put back", async () => {
    const w = await setup();
    await prisma.communityModerator.create({ data: { userId: w.member.id, communityId: w.community.id } });
    expectOk(await ban(w.owner, w.member, w.community));
    const { id } = await prisma.communityRestriction.findFirstOrThrow();
    expectOk(await revokeRestriction(w.owner.id, id, w.community.id));
    expect(await isMemberOf(w.member, w.community)).toBe(false);
    expect(await isModeratorOf(w.member, w.community)).toBe(false);

    await oldBan(w.owner, w.member, w.community, new Date(Date.now() - 1000));
    expectOk(await joinCommunity(w.member.id, w.community.id));
    expect(await isMemberOf(w.member, w.community)).toBe(true);
    expect(await isModeratorOf(w.member, w.community)).toBe(false);
  });
});

describe("a join and a ban at the same moment", () => {
  const joins = {
    joining: async (user: Person, community: Place) => () => joinCommunity(user.id, community.id),
    "the API's membership": async (user: Person, community: Place) => () => setMembership(user.id, community.id, true),
    "accepting an invite": async (user: Person, community: Place, owner: Person) => {
      expectOk(await sendInvite(owner.id, { communityId: community.id, communityName: community.name, inviteeUsername: user.username }));
      const { id } = await prisma.communityInvite.findFirstOrThrow({ where: { inviteeId: user.id } });
      return () => respondToInvite(user.id, id, true);
    },
  };

  it.each(Object.entries(joins))("%s waits for the ban, then is refused", async (_, prepare) => {
    const owner = await makeUser();
    const user = await makeUser();
    const community = await makeCommunity(owner);
    const attempt = await prepare(user, community, owner);

    let settled = false;
    let joining: Promise<unknown> = Promise.resolve();
    await prisma.$transaction(async (tx) => {
      await lockMembership(tx, user.id, community.id);
      joining = attempt().finally(() => (settled = true));
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(settled).toBe(false);
      await tx.communityRestriction.create({ data: { communityId: community.id, userId: user.id, moderatorId: owner.id, type: "BAN" } });
    });

    expect(await joining).toMatchObject(BANNED);
    expect(await isMemberOf(user, community)).toBe(false);
  });

  it("never leaves a banned member, whichever comes first", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    for (let i = 0; i < 10; i++) {
      const user = await makeUser();
      const [, banned] = await Promise.all([joinCommunity(user.id, community.id), ban(owner, user, community)]);
      expectOk(banned);
      expect(await isMemberOf(user, community)).toBe(false);
    }
    expect(await memberCount(community)).toBe(1);
  });
});

describe("handing a community over", () => {
  it("skips banned moderators and members when the owner's account goes", async () => {
    const w = await setup();
    const [bannedMod, next] = [await makeUser(), await makeUser()];
    await makeModerator(bannedMod, w.community, ALL_PERMISSIONS);
    await join(next, w.community);
    for (const user of [bannedMod, w.member]) await oldBan(w.owner, user, w.community);

    const plan = expectOk(await getDeletionPlan(w.owner.id));
    expect(plan.communities.find((c) => c.id === w.community.id)).toMatchObject({ newOwner: { id: next.id }, via: "member" });
    // The ban is only in this community.
    expect(plan.communities.find((c) => c.id === w.elsewhere.id)).toMatchObject({ newOwner: { id: w.member.id } });

    expectOk(await requestAccountDeletion(w.owner.id, { confirmUsername: w.owner.username, password: PASSWORD }));
    expect((await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).ownerId).toBe(next.id);
  });

  it("closes the community when everyone left is banned", async () => {
    const w = await setup();
    await oldBan(w.owner, w.member, w.community);
    expectOk(await requestAccountDeletion(w.owner.id, { confirmUsername: w.owner.username, password: PASSWORD }));
    const community = await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } });
    expect(community).toMatchObject({ status: "CLOSED", ownerId: w.owner.id });
  });

  it("refuses a transfer or a moderator role for a banned member", async () => {
    const w = await setup();
    await oldBan(w.owner, w.member, w.community);
    expectFail(await transferOwnership(w.owner.id, w.community.id, w.member.username!), "CONFLICT");
    expectFail(await assignModerator(w.owner.id, w.member.username!, w.community.id, ALL_PERMISSIONS), "CONFLICT");
    expect((await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).ownerId).toBe(w.owner.id);
    expect(await isModeratorOf(w.member, w.community)).toBe(false);
  });
});

describe("the migration for people already banned", () => {
  const sql = readFileSync(new URL("../../prisma/migrations/20270109090000_ban_ends_membership/migration.sql", import.meta.url), "utf8");
  const migrate = () => prisma.$executeRawUnsafe(sql);

  it("removes memberships and upcoming RSVPs for active bans only", async () => {
    const w = await setup();
    const [expired, muted, untouched] = [await makeUser(), await makeUser(), await makeUser()];
    for (const user of [expired, muted, untouched]) {
      await join(user, w.community);
      expectOk(await setRsvp(user.id, w.upcoming, true));
    }
    await oldBan(w.owner, w.member, w.community);
    await oldBan(w.owner, expired, w.community, new Date(Date.now() - 60_000));
    await prisma.communityRestriction.create({ data: { communityId: w.community.id, userId: muted.id, moderatorId: w.owner.id, type: "MUTE" } });

    await migrate();

    expect(await isMemberOf(w.member, w.community)).toBe(false);
    expect(await isMemberOf(w.member, w.elsewhere)).toBe(true);
    expect(await goingTo(w.member)).toEqual([w.past, w.other].sort());
    for (const user of [expired, muted, untouched]) {
      expect(await isMemberOf(user, w.community)).toBe(true);
      expect(await goingTo(user)).toEqual([w.upcoming]);
    }
    expect(await memberCount(w.community)).toBe(4);
  });

  it("skips owners, moderators and global moderators", async () => {
    const w = await setup();
    const [mod, globalMod] = [await makeUser(), await makeUser()];
    await makeModerator(mod, w.community);
    await makeGlobalModerator(globalMod);
    await join(globalMod, w.community);
    for (const user of [w.owner, mod, globalMod]) {
      await oldBan(w.member, user, w.community);
      await prisma.eventParticipant.create({ data: { eventId: w.upcoming, userId: user.id } });
    }

    await migrate();

    for (const user of [w.owner, mod, globalMod]) {
      expect(await isMemberOf(user, w.community)).toBe(true);
      expect(await goingTo(user)).toEqual([w.upcoming]);
    }
    expect(await memberCount(w.community)).toBe(4);
  });
});
