import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendAccountDeletedEmail, sendSignUpAttemptEmail, sendVerificationEmail } from "@/lib/mail";
import { deleteObjects } from "@/lib/media/storage";
import { prisma } from "@/lib/prisma";
import { finalizeAccountDeletion, finalizeDueAccountDeletions } from "@/lib/services/account-deletion-final";
import { cancelAccountDeletion } from "@/lib/services/account-deletion";
import { chooseUsername, registerUser } from "@/lib/services/account";
import { checkUsername } from "@/lib/services/users";
import { getPost } from "@/lib/services/posts";
import { getPostComments } from "@/lib/services/comments";
import { setPostVote } from "@/lib/services/posts";
import { createEvent, setRsvp } from "@/lib/services/events";
import { transferOwnership } from "@/lib/services/moderation";
import { assignBadge, createBadge, deleteBadge, revokeBadge } from "@/lib/services/badges";
import { requestStaffVerification } from "@/lib/services/staff-verification";
import {
  addAuthenticatorApp,
  expectFail,
  expectOk,
  hoursFromNow,
  join,
  makeComment,
  makeCommunity,
  makeGlobalModerator,
  makeImageUpload,
  makeModerator,
  makePost,
  makeUser,
  AGREED,
} from "./factories";

// The first step of each account's deletion, so a test can make some of them fail.
vi.mock("@/lib/media/storage", async (importOriginal) => {
  const storage = await importOriginal<typeof import("@/lib/media/storage")>();
  return { ...storage, deleteObjects: vi.fn(storage.deleteObjects) };
});

/** Deleting your account, part three (#144): the daily final deletion. */

const DAY = 86_400_000;
const STRONG = "correct-Horse-battery-staple-91";
let ipSeq = 0;
const ip = () => `10.7.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

/** An account whose grace period ended yesterday. */
async function due(user: { id: string }, removesContent = false, daysAgo = 1) {
  await prisma.user.update({
    where: { id: user.id },
    data: { deletionScheduledAt: new Date(Date.now() - daysAgo * DAY), deletionRemovesContent: removesContent },
  });
}

/** A phone that is signed in to the account and gets its pushes. */
const addPhone = (user: { id: string }) =>
  prisma.mobileSession.create({
    data: {
      userId: user.id,
      refreshTokenHash: `refresh-${user.id}`,
      sessionVersion: 0,
      deviceName: "Pixel 8",
      platform: "ANDROID",
      pushToken: { create: { token: `ExponentPushToken[${user.id}]` } },
    },
  });

/** A user with everything the final deletion clears, plus content others rely on. */
async function richAccount() {
  const user = await makeUser({ username: `leaver_${Date.now().toString(36)}` });
  await prisma.user.update({ where: { id: user.id }, data: { name: "Lea Ver", image: "https://example.test/a.png", passwordHash: "x" } });
  const owner = await makeUser();
  const other = await makeUser();
  const community = await makeCommunity(owner);
  await join(user, community);
  await join(other, community);
  const post = await makePost(user, community, "Leaver's post");
  const comment = await makeComment(user, post, "Leaver's comment");
  const reply = await makeComment(other, post, "A reply", comment.id);
  // Someone else's post the user voted on, and a photo on the user's post.
  const othersPost = await makePost(other, community, "Other's post");
  expectOk(await setPostVote(user.id, othersPost.id, 1));
  const photo = await makeImageUpload(user);
  await prisma.media.update({ where: { id: photo.id }, data: { postId: post.id, attachedAt: new Date() } });
  const avatar = await makeImageUpload(user, { purpose: "AVATAR" });
  await prisma.media.update({ where: { id: avatar.id }, data: { attachedAt: new Date() } });

  await prisma.account.create({
    data: { userId: user.id, type: "oauth", provider: "github", providerAccountId: `gh-${user.id}` },
  });
  await prisma.savedPost.create({ data: { userId: user.id, postId: othersPost.id } });
  await prisma.userBlock.create({ data: { blockerId: user.id, blockedId: owner.id } });
  await prisma.notification.create({ data: { userId: user.id, type: "REPLY", actorId: other.id, postId: post.id } });
  await prisma.verificationToken.create({ data: { identifier: user.email!, token: `t-${user.id}`, expires: new Date(Date.now() + DAY) } });
  await prisma.verificationToken.createMany({
    data: ["email-change", "membership-change", "staff-verify"].map((kind) => ({
      identifier: `${kind}:${user.id}:leaver@example.com`,
      token: `${kind}-${user.id}`,
      expires: new Date(Date.now() + DAY),
    })),
  });
  await addPhone(user);
  return { user, owner, other, community, post, comment, reply, othersPost, photo, avatar };
}

describe("final deletion", () => {
  it("empties the row, keeps content and votes, and writes DeletedAccount", async () => {
    const { user, other, post, comment, reply, othersPost, photo, avatar } = await richAccount();
    const before = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    await due(user);

    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 1, failed: 0 });

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row).toMatchObject({
      name: null,
      username: null,
      email: null,
      emailVerified: null,
      image: null,
      passwordHash: null,
      postKarma: before.postKarma,
      commentKarma: before.commentKarma,
    });
    expect(row.deletedAt).not.toBeNull();
    const [search] = await prisma.$queryRaw<{ searchText: string | null }[]>`
      SELECT "searchText" FROM "User" WHERE id = ${user.id}::uuid`;
    expect(search.searchText ?? "").not.toContain("leaver");

    expect(await prisma.deletedAccount.findUnique({ where: { id: user.id } })).toMatchObject({
      username: before.username,
      email: before.email,
      name: "Lea Ver",
      reservesUsername: true,
    });

    // Gone: everything that was only about the person.
    const where = { userId: user.id };
    expect(await prisma.account.count({ where })).toBe(0);
    expect(await prisma.communityMember.count({ where })).toBe(0);
    expect(await prisma.savedPost.count({ where })).toBe(0);
    expect(await prisma.notification.count({ where })).toBe(0);
    expect(await prisma.userBlock.count({ where: { blockerId: user.id } })).toBe(0);
    expect(await prisma.verificationToken.count({ where: { identifier: before.email! } })).toBe(0);
    expect(await prisma.verificationToken.count({ where: { identifier: { contains: user.id } } })).toBe(0);
    expect(await prisma.media.findUnique({ where: { id: avatar.id } })).toBeNull();
    // The session record stays (#266), without the phone's push address (#413).
    expect(await prisma.mobileSession.findFirstOrThrow({ where, include: { pushToken: true } })).toMatchObject({
      revokedReason: "ACCOUNT_DELETION",
      pushToken: null,
    });

    // Kept: content, votes, the reply under the comment, the post's photo.
    expect(await prisma.postVote.count({ where: { userId: user.id, postId: othersPost.id } })).toBe(1);
    expect(await getPost(post.id, other.id)).toMatchObject({ authorHandle: "[deleted]", authorUsername: null });
    const { items } = expectOk(await getPostComments(post.id, other.id, { sort: "old" }));
    expect(items.find((c) => c.id === comment.id)).toMatchObject({ body: "Leaver's comment", authorHandle: "[deleted]" });
    expect(items.find((c) => c.id === reply.id)).toMatchObject({ body: "A reply" });
    expect(await prisma.media.findUnique({ where: { id: photo.id } })).toMatchObject({ access: "PUBLIC" });

    // This account never had a university address, like an invited guest.
    expect(vi.mocked(sendAccountDeletedEmail)).toHaveBeenCalledWith(before.email, false);
  });

  it("removes content like the author deleting it, and keeps the photos as evidence", async () => {
    const { user, other, post, comment, reply, photo } = await richAccount();
    await due(user, true);

    expect(await finalizeAccountDeletion(user.id)).toBe(true);

    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({ isDeleted: true, status: "REMOVED" });
    expect(await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).toMatchObject({
      isDeleted: true,
      body: "Leaver's comment",
    });
    expect(await prisma.media.findUniqueOrThrow({ where: { id: photo.id } })).toMatchObject({ access: "ADMINS" });
    expect(await getPost(post.id, other.id)).toBeNull();
    expect(await prisma.comment.findUniqueOrThrow({ where: { id: reply.id } })).toMatchObject({ isDeleted: false });
  });

  it("runs twice safely and skips accounts not due or cancelled", async () => {
    const { user } = await richAccount();
    const later = await makeUser();
    const cancelled = await makeUser();
    await due(user);
    await due(later, false, -3); // three days left
    await due(cancelled);
    expectOk(await cancelAccountDeletion(cancelled.id));

    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 1, failed: 0 });
    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 0, failed: 0 });
    expect(await finalizeAccountDeletion(user.id)).toBe(false);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: later.id } })).toMatchObject({ deletedAt: null });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: cancelled.id } })).toMatchObject({ deletedAt: null });
    expect(vi.mocked(sendAccountDeletedEmail)).toHaveBeenCalledTimes(1);
  });

  it("can't be cancelled afterwards", async () => {
    const { user } = await richAccount();
    await due(user);
    await finalizeAccountDeletion(user.id);
    await cancelAccountDeletion(user.id);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      deletionScheduledAt: expect.any(Date),
      username: null,
    });
  });
});

describe("final deletion of someone who created events (#398)", () => {
  const eventIn = (community: { id: string; name: string }) => ({
    communityId: community.id,
    communityName: community.name,
    title: "Study night",
    description: "Bring snacks",
    startTime: hoursFromNow(24),
    endTime: hoursFromNow(26),
  });

  /** An upcoming event with someone else's RSVP, and one that has ended. */
  async function hostEvents(creator: { id: string }, guest: { id: string }, community: { id: string; name: string }) {
    const { eventId } = expectOk(await createEvent(creator.id, eventIn(community)));
    expectOk(await setRsvp(guest.id, eventId, true));
    await prisma.event.create({
      data: {
        communityId: community.id,
        creatorId: creator.id,
        title: "Last week",
        startTime: new Date(hoursFromNow(-26)),
        endTime: new Date(hoursFromNow(-24)),
      },
    });
  }

  const eventState = async () => ({
    events: await prisma.event.findMany({ orderBy: { id: "asc" } }),
    rsvps: await prisma.eventParticipant.findMany(),
    posts: await prisma.post.findMany({ select: { id: true, title: true, isDeleted: true, status: true } }),
  });

  it("finishes for a moderator, and leaves the events as they were", async () => {
    const [owner, moderator, guest] = [await makeUser(), await makeUser(), await makeUser()];
    const community = await makeCommunity(owner);
    await makeModerator(moderator, community, { canManagePosts: true });
    await hostEvents(moderator, guest, community);
    const before = await eventState();
    expect(before.events.map((e) => e.creatorId)).toEqual([moderator.id, moderator.id]);
    await due(moderator);

    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 1, failed: 0 });

    expect(await prisma.user.findUniqueOrThrow({ where: { id: moderator.id } })).toMatchObject({ email: null, username: null });
    expect(await prisma.communityModerator.count({ where: { userId: moderator.id } })).toBe(0);
    expect(await eventState()).toEqual(before);
  });

  it("finishes for a former owner", async () => {
    const [formerOwner, newOwner] = [await makeUser(), await makeUser()];
    const community = await makeCommunity(formerOwner);
    await makeModerator(newOwner, community, { canManagePosts: true });
    await hostEvents(formerOwner, newOwner, community);
    expectOk(await transferOwnership(formerOwner.id, community.id, newOwner.username!));
    const before = await eventState();
    await due(formerOwner);

    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 1, failed: 0 });

    expect(await prisma.user.findUniqueOrThrow({ where: { id: formerOwner.id } })).toMatchObject({ email: null });
    expect(await eventState()).toEqual(before);
  });
});

describe("accounts whose final deletion fails (#398)", () => {
  it("don't use up the run's places, and are tried once per run", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // As many as one run finishes, all due before the account that works.
    await prisma.user.createMany({
      data: Array.from({ length: 100 }, () => ({ deletionScheduledAt: new Date(Date.now() - 5 * DAY) })),
    });
    const user = await makeUser();
    await due(user);
    for (let i = 0; i < 100; i++) vi.mocked(deleteObjects).mockRejectedValueOnce(new Error("Storage down"));

    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 1, failed: 100 });
    expect(deleteObjects).toHaveBeenCalledTimes(101);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).deletedAt).not.toBeNull();

    // The next run tries them again.
    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 100, failed: 0 });
    vi.mocked(console.error).mockRestore();
  });

  it("still leaves accounts over the limit for the next run", async () => {
    await prisma.user.createMany({
      data: Array.from({ length: 101 }, () => ({ deletionScheduledAt: new Date(Date.now() - DAY) })),
    });
    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 100, failed: 0 });
    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 1, failed: 0 });
  });
});

describe("final deletion and two-factor authentication (#348)", () => {
  it("erases the secrets, recovery codes and remembered devices", async () => {
    const user = await makeUser();
    await addAuthenticatorApp(user);
    await prisma.recoveryCode.create({ data: { userId: user.id, codeHash: `hash-${user.id}` } });
    await prisma.trustedDevice.create({
      data: { userId: user.id, tokenHash: `device-${user.id}`, sessionVersion: 0, client: "WEB", label: "Chrome", expiresAt: new Date(Date.now() + DAY) },
    });
    await due(user);

    expect(await finalizeDueAccountDeletions()).toEqual({ deleted: 1, failed: 0 });

    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({ twoFactorEnabledAt: null });
    expect(await prisma.twoFactorMethod.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.recoveryCode.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.trustedDevice.count({ where: { userId: user.id } })).toBe(0);
  });
});

describe("after the final deletion", () => {
  it("lets the email of an account without a university address sign up again, but never the username, in any case", async () => {
    const { user } = await richAccount();
    const { username, email } = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    await due(user);
    await finalizeAccountDeletion(user.id);

    const sameName = await registerUser(
      { email: "fresh@example.test", username: username!.toUpperCase(), password: STRONG, confirmPassword: STRONG, ...AGREED },
      ip()
    );
    expect(sameName).toMatchObject({ ok: false, code: "CONFLICT", error: "Username already taken" });
    expect(await checkUsername(username!)).toMatchObject({ status: "taken" });

    const sameEmail = await registerUser(
      { email: email!, username: `back_${Date.now().toString(36)}`, password: STRONG, confirmPassword: STRONG, ...AGREED },
      ip()
    );
    expect(sameEmail.ok).toBe(true);
  });

  it.each([
    ["the university address", "mem.ber@arel.edu.tr"],
    ["a personal address", "mem.ber@gmail.com"],
  ])("keeps a member's university address reserved when their contact address is %s", async (_, contact) => {
    const university = "mem.ber@arel.edu.tr";
    const user = await makeUser({ email: contact });
    await prisma.user.update({ where: { id: user.id }, data: { universityEmail: university, universityEmailVerifiedAt: new Date() } });
    await due(user);
    expect(await finalizeAccountDeletion(user.id)).toBe(true);
    expect(sendAccountDeletedEmail).toHaveBeenCalledWith(contact, true);

    const again = await registerUser(
      { email: university, username: "back_again", password: STRONG, confirmPassword: STRONG, ...AGREED },
      ip()
    );
    // The page answers as for any other address; only the mailbox hears why.
    expect(again).toMatchObject({ ok: true, message: "Account created. Check your email to verify it." });
    expect(sendSignUpAttemptEmail).toHaveBeenCalledWith(university);
    expect(sendVerificationEmail).not.toHaveBeenCalled();
    expect(await prisma.user.count({ where: { username: "back_again" } })).toBe(0);
  });

  it("refuses the username at sign-up and when choosing a new one", async () => {
    const { user } = await richAccount();
    const { username } = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    await due(user);
    await finalizeAccountDeletion(user.id);

    expect(
      await registerUser({ email: "new@example.test", username, password: STRONG, confirmPassword: STRONG, ...AGREED }, ip())
    ).toMatchObject({ ok: false, code: "CONFLICT" });
    const flagged = await makeUser({ mustChooseUsername: true });
    expect(await chooseUsername(flagged.id, { username })).toMatchObject({ ok: false, code: "CONFLICT" });
  });

  it("doesn't hold usernames of other deleted rows, like stale unverified sign-ups", async () => {
    await prisma.deletedAccount.create({ data: { id: crypto.randomUUID(), username: "stale_name" } });
    expect(await checkUsername("stale_name")).toMatchObject({ status: "available" });
  });
});

describe("badges and staff titles (#413)", () => {
  const STAFF_EMAIL = "ada.yilmaz@uni.edu.tr";

  beforeEach(() => {
    process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS = "uni.edu.tr";
  });
  afterEach(() => {
    delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
  });

  const verify = (user: { id: string }, badgeId: string) => requestStaffVerification(user.id, { badgeId, email: STAFF_EMAIL });
  /** Makes the staff address the account's own, so asking for the title grants it at once. */
  const ownStaffAddress = (user: { id: string }) =>
    prisma.user.update({ where: { id: user.id }, data: { email: STAFF_EMAIL } });

  /** A lecturer who verified their own title and also holds a team badge from a moderator. */
  async function lecturer() {
    const mod = await makeUser();
    await makeGlobalModerator(mod);
    const badge = async (name: string, category: string) =>
      expectOk(await createBadge(mod.id, { name, description: `${name}.`, icon: "graduation-cap", color: "tint", category })).badgeId;
    const title = await badge("Lecturer", "UNIVERSITY_STAFF");
    const team = await badge("Helper", "PLATFORM_TEAM");
    const user = await makeUser();
    await ownStaffAddress(user);
    expect(expectOk(await verify(user, title)).granted).toBe(true);
    expectOk(await assignBadge(mod.id, { userId: user.id, badgeId: team }));
    return { mod, user, title, team };
  }

  it("go with the account, and the staff address can verify someone else", async () => {
    const { mod, user, title, team } = await lecturer();
    expectFail(await deleteBadge(mod.id, team), "CONFLICT");
    await due(user);
    expect(await finalizeAccountDeletion(user.id)).toBe(true);

    expect(await prisma.userBadge.count()).toBe(0);
    // No holder is left, so a moderator can delete the badge.
    expectOk(await deleteBadge(mod.id, team));

    const other = await makeUser();
    await ownStaffAddress(other);
    expect(expectOk(await verify(other, title)).granted).toBe(true);
  });

  it("stay when the deletion is cancelled", async () => {
    const { user } = await lecturer();
    const before = await prisma.userBadge.findMany({ where: { userId: user.id }, orderBy: { id: "asc" } });
    expect(before).toHaveLength(2);
    await due(user, false, -3);
    await finalizeDueAccountDeletions();
    expectOk(await cancelAccountDeletion(user.id));
    expect(await prisma.userBadge.findMany({ where: { userId: user.id }, orderBy: { id: "asc" } })).toEqual(before);
  });

  it("a revoked staff address stays blocked after the deletion", async () => {
    const { mod, user, title } = await lecturer();
    expectOk(await revokeBadge(mod.id, { userId: user.id, badgeId: title, reason: "Not a lecturer." }));
    await due(user);
    expect(await finalizeAccountDeletion(user.id)).toBe(true);

    const other = await makeUser();
    await ownStaffAddress(other);
    expectFail(await verify(other, title), "CONFLICT");
  });

  it("the migration clears accounts that were already deleted, and nobody else", async () => {
    const { user, mod, team } = await lecturer();
    const waiting = await makeUser();
    const active = await makeUser();
    for (const { id: userId } of [waiting, active]) expectOk(await assignBadge(mod.id, { userId, badgeId: team }));
    for (const u of [user, waiting, active]) await addPhone(u);
    await due(waiting, false, -3);
    // Deleted before the final deletion cleared badges.
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });

    const sql = readFileSync(
      new URL("../../prisma/migrations/20270115090000_deleted_account_badges/migration.sql", import.meta.url),
      "utf8"
    );
    // Twice: a second run finds nothing to do.
    for (let run = 0; run < 2; run++) await prisma.$executeRawUnsafe(sql);

    const kept = [waiting.id, active.id].sort();
    expect((await prisma.userBadge.findMany()).map((b) => b.userId).sort()).toEqual(kept);
    const phones = await prisma.pushToken.findMany({ include: { mobileSession: true } });
    expect(phones.map((p) => p.mobileSession.userId).sort()).toEqual(kept);
  });
});

/**
 * Every foreign key to "User", and what the final deletion does with it
 * (#413). `true`: no row may be left. Text: why the rows stay.
 *
 * A new one fails the test below until it is added here, so decide: delete it
 * in account-deletion-final.ts, or say why it is kept. Tables that reach a
 * user another way (PushToken through its session, ContentOrigin by a plain
 * id) are not seen by this test.
 */
const LINKS_TO_A_USER: Record<string, true | string> = {
  "Account.userId": true,
  "CommunityInvite.inviteeId": true,
  "CommunityInvite.inviterId": true,
  "CommunityMember.userId": true,
  "CommunityModerator.userId": true,
  "DataExport.userId": true,
  "EventParticipant.userId": true,
  "Notification.userId": true,
  "PolicyAcceptance.userId": true,
  "PreferenceChange.userId": true,
  "RecoveryCode.userId": true,
  "SavedComment.userId": true,
  "SavedPost.userId": true,
  "Session.userId": true,
  "TrustedDevice.userId": true,
  "TwoFactorChallenge.userId": true,
  "TwoFactorMethod.userId": true,
  "UserBadge.userId": true,
  "UserBlock.blockedId": true,
  "UserBlock.blockerId": true,
  "UserPreference.userId": true,

  "Comment.userId": "content, shown as [deleted]",
  "CommentVote.userId": "other people's karma counts it",
  "Community.deletedById": "who closed the community",
  "Community.linkedUserId": "a community, not used for accounts yet",
  "Community.ownerId": "handed over; a closed community keeps its last owner",
  "CommunityRestriction.moderatorId": "who decided it",
  "CommunityRestriction.userId": "moderation record",
  "ConversationParticipant.userId": "the other person keeps the conversation",
  "Event.creatorId": "the event belongs to its community (#398)",
  "GlobalModerator.userId": "already gone: the role ends when the deletion is requested",
  "Media.userId": "photos of kept content; the avatar and banner are deleted",
  "Message.removedById": "who removed the message",
  "Message.senderId": "the other person keeps the conversation",
  "MobileSession.userId": "legal retention period (#266)",
  "ModLog.moderatorId": "moderation record",
  "ModLog.targetUserId": "moderation record",
  "Notification.actorId": "someone else's notification",
  "Post.userId": "content, shown as [deleted]",
  "PostVote.userId": "other people's karma counts it",
  "Report.reportedUserId": "moderation record",
  "Report.reporterId": "moderation record",
  "UploadSwitch.updatedById": "who changed the setting",
  "UserBadge.grantedById": "someone else's badge",
  "WebSession.userId": "legal retention period (#266)",
};

describe("every link to a user (#413)", () => {
  it("has a decision, and the cleared ones are empty after the final deletion", async () => {
    const links = await prisma.$queryRaw<{ table: string; column: string }[]>`
      SELECT c.relname::text AS "table", a.attname::text AS "column"
      FROM pg_constraint k
      JOIN pg_class c ON c.oid = k.conrelid
      JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = ANY (k.conkey)
      WHERE k.contype = 'f' AND k.confrelid = '"User"'::regclass`;
    expect(links.map((l) => `${l.table}.${l.column}`).sort()).toEqual(Object.keys(LINKS_TO_A_USER).sort());

    const { user } = await richAccount();
    await due(user);
    expect(await finalizeAccountDeletion(user.id)).toBe(true);
    const left: string[] = [];
    for (const { table, column } of links) {
      if (LINKS_TO_A_USER[`${table}.${column}`] !== true) continue;
      const [{ n }] = await prisma.$queryRawUnsafe<{ n: number }[]>(
        `SELECT count(*)::int AS n FROM "${table}" WHERE "${column}" = $1::uuid`,
        user.id
      );
      if (n) left.push(`${table}.${column}`);
    }
    expect(left).toEqual([]);
  });
});
