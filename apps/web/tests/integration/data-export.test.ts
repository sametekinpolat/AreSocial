import { mkdtemp, readdir, rm, type FileHandle } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join as joinPath } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { UnrecoverableError } from "bullmq";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sendDataExportReadyEmail } from "@/lib/mail";
import {
  buildDataExport,
  expireDataExports,
  failDataExport,
  getDataExportDownloadUrl,
  getDataExportState,
  requestDataExport,
} from "@/lib/services/data-export";
import { deleteObjects, putPrivateFile, tryDeleteObjects } from "@/lib/media/storage";
import { DATA_EXPORT_LIMITS, dataExportKey } from "@/lib/data-export/config";
import { collectUserData } from "@/lib/data-export/collect";
import { EXPORT_FILES } from "@/lib/data-export/files";
import { blockUser } from "@/lib/services/blocks";
import { setCommentVote } from "@/lib/services/comments";
import { removeComment, removePost } from "@/lib/services/moderation";
import { restorePost } from "@/lib/services/removed-content";
import { deletePost, setPostVote } from "@/lib/services/posts";
import { readZip } from "../helpers/read-zip";
import { cancelAccountDeletion } from "@/lib/services/account-deletion";
import {
  addAuthenticatorApp,
  expectFail,
  expectOk,
  join,
  makeComment,
  makeCommunity,
  makeImageUpload,
  makePost,
  makeUser,
} from "./factories";
import { LINKS_TO_A_USER, linksToAUser, NOT_A_PREFERENCE, PLAIN_USER_IDS, userIdColumns } from "./user-links";

/**
 * "Download your data" (#157) against a real database. Object storage and
 * the queue are in-memory fakes; the ZIP is really written and read back.
 */

const store = vi.hoisted(() => ({
  media: new Map<string, Buffer>(),
  vault: new Map<string, Buffer>(),
}));

vi.mock("@/lib/media/storage", () => {
  const bucket = (kind: string) => (kind === "VAULT" ? store.vault : store.media);
  return {
    readObject: vi.fn(async (kind: string, key: string) => bucket(kind).get(key) ?? null),
    putPrivateFile: vi.fn(async (kind: string, key: string, file: FileHandle) => {
      const chunks: Buffer[] = [];
      for await (const chunk of file.createReadStream({ start: 0, autoClose: false })) chunks.push(chunk as Buffer);
      bucket(kind).set(key, Buffer.concat(chunks));
    }),
    presignDownload: vi.fn(
      async (kind: string, key: string, fileName: string) => `https://s3.test/${kind.toLowerCase()}/${key}?name=${fileName}`
    ),
    deleteObjects: vi.fn(async (kind: string, keys: string[]) => keys.forEach((k) => bucket(kind).delete(k))),
    tryDeleteObjects: vi.fn(async (kind: string, keys: string[]): Promise<string[]> => {
      keys.forEach((k) => bucket(kind).delete(k));
      return [];
    }),
  };
});

const enqueueDataExport = vi.hoisted(() => vi.fn(async (exportId: string) => void exportId));
const queuedExports = vi.hoisted(() => new Set<string>());
vi.mock("@/lib/media/queue", () => ({
  enqueueDataExport,
  isDataExportQueued: async (id: string) => queuedExports.has(id),
  enqueueProcessMedia: vi.fn(async () => {}),
  enqueueRelocateMedia: vi.fn(async () => {}),
  enqueueLinkPreview: vi.fn(async () => {}),
}));

beforeEach(() => {
  store.media.clear();
  store.vault.clear();
  queuedExports.clear();
  delete process.env.DATA_EXPORT_MAX_MB;
  delete process.env.DATA_EXPORT_TIMEOUT_MINUTES;
});

let dir: string;
beforeAll(async () => {
  dir = process.env.DATA_EXPORT_DIR = await mkdtemp(joinPath(tmpdir(), "export-test-"));
});
afterAll(async () => {
  delete process.env.DATA_EXPORT_DIR;
  await rm(dir, { recursive: true, force: true });
});

const HOUR = 3_600_000;

/** Requests and builds an export for `userId`, returning the ZIP's files. */
async function exportOf(userId: string) {
  const { id } = expectOk(await requestDataExport(userId));
  await buildDataExport(id);
  const zip = store.vault.get(dataExportKey(id));
  if (!zip) throw new Error("No ZIP was stored");
  return { id, files: readZip(zip) };
}

const json = (files: Map<string, Buffer>, name: string) => JSON.parse(files.get(name)!.toString("utf8"));

describe("buildDataExport", () => {
  it("contains all of the user's data and nothing of anyone else's", async () => {
    const alice = await makeUser({ email: "alice@example.test" });
    const bob = await makeUser({ email: "bob-private@example.test" });
    const club = await makeCommunity(bob);
    await join(alice, club);

    // Alice's own activity.
    const alicePost = await makePost(alice, club, "Alice's study notes");
    await prisma.postEditHistory.create({ data: { postId: alicePost.id, previousTitle: "Alice's first title" } });
    const bobPost = await makePost(bob, club, "Bob's public post");
    const aliceComment = await makeComment(alice, bobPost, "Alice replies to Bob");
    const deletedComment = await makeComment(alice, bobPost, "Alice deleted this");
    await prisma.comment.update({ where: { id: deletedComment.id }, data: { isDeleted: true } });
    expectOk(await setPostVote(alice.id, bobPost.id, -1));
    await prisma.savedPost.create({ data: { userId: alice.id, postId: bobPost.id } });
    await prisma.userPreference.create({ data: { userId: alice.id, theme: "dark" } });
    // Sign-up choices (#308), Bob's too: his must not show.
    for (const userId of [alice.id, bob.id]) {
      await prisma.policyAcceptance.create({ data: { userId, policy: "TERMS", version: "2026-12-01" } });
      await prisma.preferenceChange.create({ data: { userId, key: "platformUpdateEmails", value: userId === alice.id } });
    }
    await prisma.report.create({
      data: { reporterId: alice.id, communityId: club.id, postId: bobPost.id, reportedUserId: bob.id, category: "SPAM", customReason: "Alice's reason" },
    });
    const chat = await prisma.conversation.create({
      data: { pairKey: [alice.id, bob.id].sort().join(":"), participants: { create: [{ userId: alice.id }, { userId: bob.id }] } },
    });
    await prisma.message.create({ data: { conversationId: chat.id, senderId: alice.id, body: "Hi Bob, from Alice", createdAt: new Date(Date.now() - 1000) } });
    await prisma.message.create({ data: { conversationId: chat.id, senderId: bob.id, body: "Hi Alice, from Bob" } });
    const photo = await makeImageUpload(alice);
    await prisma.media.update({ where: { id: photo.id }, data: { postId: alicePost.id, attachedAt: new Date() } });
    const photoBytes = Buffer.from("alice-photo-bytes");
    store.media.set(`posts/${photo.id}/lg.webp`, photoBytes);

    // Things done to Alice: the report's and the restriction's authors must stay private.
    await prisma.report.create({
      data: { reporterId: bob.id, communityId: club.id, postId: alicePost.id, reportedUserId: alice.id, category: "SPAM", customReason: "Bob reports Alice secretly" },
    });
    await prisma.communityRestriction.create({
      data: { communityId: club.id, userId: alice.id, moderatorId: bob.id, type: "MUTE", reason: "Cool down" },
    });
    await prisma.notification.create({ data: { userId: alice.id, actorId: bob.id, type: "REPLY", postId: alicePost.id } });
    await prisma.notification.create({
      data: { userId: alice.id, type: "MODERATION", communityId: club.id, note: "Off topic", details: { removed: "post", restriction: null, lifted: null, byTeam: false } },
    });

    // Bob's own activity, which must not leak into Alice's export.
    const bobOnAlice = await makeComment(bob, alicePost, "Bob's comment on Alice's post");
    expectOk(await setCommentVote(bob.id, aliceComment.id, 1));
    const carol = await makeUser();
    const bobAndCarol = await prisma.conversation.create({
      data: { pairKey: [bob.id, carol.id].sort().join(":"), participants: { create: [{ userId: bob.id }, { userId: carol.id }] } },
    });
    await prisma.message.create({ data: { conversationId: bobAndCarol.id, senderId: bob.id, body: "Bob's note to Carol" } });
    const bobPhoto = await makeImageUpload(bob);
    store.media.set(`posts/${bobPhoto.id}/lg.webp`, Buffer.from("bob-photo"));
    // Last: once blocked, Bob can't reply to Alice.
    expectOk(await blockUser(alice.id, { userId: bob.id }));

    const { files } = await exportOf(alice.id);

    expect([...files.keys()].sort()).toEqual(
      ["README.md", ...Object.keys(EXPORT_FILES), `media/${photo.id}.webp`].sort()
    );
    expect(files.get(`media/${photo.id}.webp`)!.equals(photoBytes)).toBe(true);

    expect(json(files, "profile.json")).toMatchObject({
      id: alice.id,
      email: "alice@example.test",
      preferences: { theme: "dark" },
      globalModerator: null,
    });
    expect(json(files, "agreements.json")).toEqual({
      policies: [{ policy: "TERMS", version: "2026-12-01", acceptedAt: expect.any(String) }],
      preferenceChanges: [{ preference: "platformUpdateEmails", value: true, changedAt: expect.any(String) }],
    });
    const posts = json(files, "posts.json");
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ id: alicePost.id, title: "Alice's study notes", photos: [`media/${photo.id}.webp`] });
    expect(posts[0].earlierVersions[0].title).toBe("Alice's first title");
    expect(json(files, "comments.json").map((c: { text: string; deletedByYou: boolean }) => [c.text, c.deletedByYou])).toEqual([
      ["Alice replies to Bob", false],
      ["Alice deleted this", true],
    ]);
    // Posting upvotes your own post, so Alice has two post votes.
    expect(json(files, "votes.json").posts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ post: expect.objectContaining({ id: bobPost.id }), vote: "down" }),
        expect.objectContaining({ post: expect.objectContaining({ id: alicePost.id }), vote: "up" }),
      ])
    );
    expect(json(files, "votes.json").posts).toHaveLength(2);
    expect(json(files, "saved.json").posts[0]).toEqual({
      post: { id: bobPost.id, url: expect.stringMatching(new RegExp(`/posts/${bobPost.id}$`)), community: club.name, createdAt: expect.any(String) },
      savedAt: expect.any(String),
    });
    expect(json(files, "blocks.json")).toEqual([{ username: bob.username, blockedAt: expect.any(String) }]);
    expect(json(files, "reports.json")).toEqual([expect.objectContaining({ yourWords: "Alice's reason", reason: "SPAM" })]);
    expect(json(files, "restrictions.json")).toEqual([
      { community: club.name, type: "MUTE", reason: "Cool down", from: expect.any(String), until: null },
    ]);
    expect(json(files, "messages.json")).toMatchObject({
      sent: [{ to: bob.username, text: "Hi Bob, from Alice" }],
      received: [{ from: bob.username, text: "Hi Alice, from Bob" }],
    });
    expect(json(files, "media.json")).toEqual([expect.objectContaining({ id: photo.id, file: `media/${photo.id}.webp` })]);

    // Nothing of Bob's beyond his username where it gives context.
    const everything = [...files.values()].map((b) => b.toString("utf8")).join("\n");
    for (const secret of [
      "bob-private@example.test",
      bob.id,
      "Bob reports Alice secretly",
      bobOnAlice.body,
      "Bob's note to Carol",
      bobPhoto.id,
      "passwordHash",
    ]) {
      expect(everything).not.toContain(secret);
    }
    // The restriction doesn't name its moderator.
    expect(files.get("restrictions.json")!.toString()).not.toContain(bob.username!);
  });


  it("references other people's posts and comments by metadata only (#318)", async () => {
    const alice = await makeUser();
    const bob = await makeUser();
    const club = await makeCommunity(bob);
    await join(alice, club);

    const bobPost = await makePost(bob, club, "Bob's secret-ish title");
    await prisma.post.update({ where: { id: bobPost.id }, data: { body: "Bob's post body text" } });
    const bobComment = await makeComment(bob, bobPost, "Bob's comment text");

    expectOk(await setPostVote(alice.id, bobPost.id, 1));
    expectOk(await setCommentVote(alice.id, bobComment.id, -1));
    await prisma.savedPost.create({ data: { userId: alice.id, postId: bobPost.id } });
    await prisma.savedComment.create({ data: { userId: alice.id, commentId: bobComment.id } });
    await makeComment(alice, bobPost, "Alice's own reply");

    const { files } = await exportOf(alice.id);

    const ref = {
      id: bobPost.id,
      url: expect.stringMatching(new RegExp(`/posts/${bobPost.id}$`)),
      community: club.name,
      createdAt: bobPost.createdAt.toISOString(),
    };
    // Replying upvotes your own comment, so only Bob's comment is checked here.
    const votes = json(files, "votes.json");
    expect({ ...votes, comments: votes.comments.filter((v: { comment: { id: string } }) => v.comment.id === bobComment.id) }).toEqual({
      posts: [{ post: ref, vote: "up", votedAt: expect.any(String) }],
      comments: [
        {
          comment: { id: bobComment.id, createdAt: bobComment.createdAt.toISOString() },
          post: ref,
          vote: "down",
          votedAt: expect.any(String),
        },
      ],
    });
    expect(json(files, "saved.json")).toEqual({
      posts: [{ post: ref, savedAt: expect.any(String) }],
      comments: [{ comment: { id: bobComment.id, createdAt: bobComment.createdAt.toISOString() }, post: ref, savedAt: expect.any(String) }],
    });
    // Alice's reply stays complete; the post it is on is only a reference.
    expect(json(files, "comments.json")).toEqual([expect.objectContaining({ text: "Alice's own reply", post: ref })]);

    const everything = [...files.values()].map((b) => b.toString("utf8")).join("\n");
    for (const text of ["Bob's secret-ish title", "secret-ish", "Bob's post body text", "Bob's comment text"]) {
      expect(everything).not.toContain(text);
    }
  });

  it("keeps the vote time empty for votes cast before it was recorded", async () => {
    const alice = await makeUser();
    const post = await makePost(alice, await makeCommunity(alice));
    await prisma.postVote.update({ where: { userId_postId: { userId: alice.id, postId: post.id } }, data: { votedAt: null } });

    const { files } = await exportOf(alice.id);

    expect(json(files, "votes.json").posts).toEqual([expect.objectContaining({ vote: "up", votedAt: null })]);
  });
  it("marks the request ready and emails the owner", async () => {
    const user = await makeUser({ email: "ready@example.test" });
    const { id } = await exportOf(user.id);

    const row = await prisma.dataExport.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("READY");
    expect(row.objectKey).toBe(dataExportKey(id));
    expect(Number(row.sizeBytes)).toBe(store.vault.get(dataExportKey(id))!.byteLength);
    expect(row.expiresAt!.getTime() - row.readyAt!.getTime()).toBe(DATA_EXPORT_LIMITS.keepMs);
    expect(sendDataExportReadyEmail).toHaveBeenCalledWith("ready@example.test", row.expiresAt);
  });

  it("is ready even when its email can't be sent (#404)", async () => {
    const user = await makeUser();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sendDataExportReadyEmail).mockRejectedValueOnce(new Error("Email not sent (ECONNECTION)"));
    try {
      const { id } = await exportOf(user.id);
      expect(await prisma.dataExport.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "READY" });
      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });

  it("runs once: a second run of the same job does nothing", async () => {
    const user = await makeUser();
    const { id } = await exportOf(user.id);
    expect(await buildDataExport(id)).toEqual({ status: "skipped" });
    expect(sendDataExportReadyEmail).toHaveBeenCalledTimes(1);
  });

  it("leaves out files a moderator blocked", async () => {
    const user = await makeUser();
    const photo = await makeImageUpload(user);
    await prisma.media.update({ where: { id: photo.id }, data: { sha256: "bad-hash" } });
    await prisma.blockedMediaHash.create({ data: { sha256: "bad-hash", reason: "Illegal" } });
    store.media.set(`posts/${photo.id}/lg.webp`, Buffer.from("blocked"));

    const { files } = await exportOf(user.id);
    expect([...files.keys()].some((name) => name.startsWith("media/"))).toBe(false);
    expect(json(files, "media.json")).toEqual([expect.objectContaining({ id: photo.id, file: null })]);
  });

  it("fails for good when the archive would be too large", async () => {
    const user = await makeUser();
    const photo = await makeImageUpload(user);
    store.media.set(`posts/${photo.id}/lg.webp`, Buffer.alloc(2 * 1024 * 1024, 7));
    process.env.DATA_EXPORT_MAX_MB = "1";

    const { id } = expectOk(await requestDataExport(user.id));
    await expect(buildDataExport(id)).rejects.toBeInstanceOf(UnrecoverableError);

    const row = await prisma.dataExport.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("FAILED");
    expect(row.failureReason).toMatch(/larger than we can put in one download/);
    expect(store.vault.size).toBe(0);
    expect(sendDataExportReadyEmail).not.toHaveBeenCalled();
  });
});

describe("what other people wrote or did (#473)", () => {
  type Received = { id: string; from: string | null; text: string | null; state: string };

  /** Alice and Bob, and `write` to add a message of either. */
  async function conversation() {
    const alice = await makeUser();
    const bob = await makeUser();
    const chat = await prisma.conversation.create({
      data: { pairKey: [alice.id, bob.id].sort().join(":"), participants: { create: [{ userId: alice.id }, { userId: bob.id }] } },
    });
    const write = (from: { id: string }, body: string, state: { deletedAt?: Date; removedAt?: Date } = {}) =>
      prisma.message.create({ data: { conversationId: chat.id, senderId: from.id, body, ...state } });
    return { alice, bob, chat, write };
  }
  const leave = (user: { id: string }, deletionRemovesContent: boolean) =>
    prisma.user.update({ where: { id: user.id }, data: { deletionScheduledAt: new Date(Date.now() + 24 * HOUR), deletionRemovesContent } });
  const receivedBy = async (userId: string): Promise<Received[]> =>
    ((await collectUserData(userId))!.files["messages.json"] as { received: Received[] }).received;

  it("has a received message's text only while the inbox shows it", async () => {
    const { alice, bob, chat, write } = await conversation();
    const now = new Date();
    const shown = await write(bob, "Shown");
    const deleted = await write(bob, "Deleted by Bob", { deletedAt: now });
    const removed = await write(bob, "Removed by a moderator", { removedAt: now });
    const both = await write(bob, "Deleted, then removed", { deletedAt: now, removedAt: now });

    const received = await receivedBy(alice.id);
    const of = (m: { id: string }) => received.find((r) => r.id === m.id);
    expect(of(shown)).toMatchObject({ conversationId: chat.id, from: bob.username, text: "Shown", state: "visible" });
    expect(of(deleted)).toMatchObject({ text: null, state: "deleted" });
    expect(of(removed)).toMatchObject({ text: null, state: "removed" });
    expect(of(both)).toMatchObject({ text: null, state: "deleted" });
  });

  it("follows a sender who is deleting their account, and one who cancels", async () => {
    const { alice, bob, write } = await conversation();
    await write(bob, "From Bob");
    await write(alice, "To Bob");
    await prisma.notification.create({ data: { userId: alice.id, actorId: bob.id, type: "DIRECT_MESSAGE" } });

    await leave(bob, false);
    expect(await receivedBy(alice.id)).toMatchObject([{ from: null, text: "From Bob", state: "visible" }]);
    await leave(bob, true);
    expect(await receivedBy(alice.id)).toMatchObject([{ from: null, text: null, state: "deleted" }]);
    const { files } = (await collectUserData(alice.id))!;
    expect(files["messages.json"]).toMatchObject({ sent: [{ to: null, text: "To Bob" }] });
    expect(files["notifications.json"]).toMatchObject([{ type: "DIRECT_MESSAGE", from: null }]);
    expect(JSON.stringify(files)).not.toContain(bob.username);

    expectOk(await cancelAccountDeletion(bob.id));
    expect(await receivedBy(alice.id)).toMatchObject([{ from: bob.username, text: "From Bob", state: "visible" }]);
  });

  it("keeps the messages you sent, and says no more than the inbox about a removed one", async () => {
    const { alice, write } = await conversation();
    const now = new Date();
    await write(alice, "Removed", { removedAt: now });
    await write(alice, "Deleted, then removed", { deletedAt: now, removedAt: now });

    const { sent } = (await collectUserData(alice.id))!.files["messages.json"] as { sent: { text: string }[] };
    expect(sent.find((m) => m.text === "Removed")).toMatchObject({ state: "removed", removedByModeratorAt: now });
    expect(sent.find((m) => m.text === "Deleted, then removed")).toMatchObject({ state: "deleted", deletedAt: now, removedByModeratorAt: null });
  });
});

describe("everything kept about the user (#473)", () => {
  it("has badges, two-factor settings, moderation actions, created events and the rest", async () => {
    const alice = await makeUser();
    const bob = await makeUser();
    const club = await makeCommunity(alice);
    const content = { type: "doc", content: [] };
    const post = await makePost(alice, club, "Alice's post");
    await prisma.postEditHistory.create({ data: { postId: post.id, previousTitle: "Before", previousContent: content } });
    const comment = await makeComment(alice, post, "Alice's comment");
    await prisma.comment.update({ where: { id: comment.id }, data: { content } });
    await prisma.commentEditHistory.create({ data: { commentId: comment.id, previousBody: "Before", previousContent: content } });
    const event = await prisma.event.create({
      data: { communityId: club.id, creatorId: alice.id, title: "Alice's event", startTime: new Date(), endTime: new Date(Date.now() + HOUR) },
    });

    const badge = await prisma.badge.create({
      data: { slug: "export-lecturer", name: "Export lecturer", description: "A title.", icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" },
    });
    for (const [user, verifiedEmail] of [[alice, "alice-staff@example.test"], [bob, "bob-staff@example.test"]] as const) {
      await prisma.userBadge.create({ data: { userId: user.id, badgeId: badge.id, source: "SELF_VERIFIED", verifiedEmail } });
      await addAuthenticatorApp(user);
      await prisma.recoveryCode.create({ data: { userId: user.id, codeHash: `code-hash-${user.id}` } });
      await prisma.trustedDevice.create({
        data: { userId: user.id, tokenHash: `device-hash-${user.id}`, sessionVersion: 0, client: "WEB", label: `Browser of ${verifiedEmail}`, expiresAt: new Date(Date.now() + HOUR) },
      });
      await prisma.account.create({
        data: { userId: user.id, type: "oauth", provider: "github", providerAccountId: `gh-${verifiedEmail}`, access_token: `token-${user.id}` },
      });
      await prisma.mobileSession.create({
        data: {
          userId: user.id,
          refreshTokenHash: `refresh-hash-${user.id}`,
          sessionVersion: 0,
          deviceName: "Phone",
          platform: "ANDROID",
          pushToken: { create: { token: `ExponentPushToken[${user.id}]`, mutedTypes: ["REPLY"] } },
        },
      });
    }
    await prisma.modLog.createMany({
      data: [
        { moderatorId: alice.id, communityId: club.id, action: "BAN_USER", targetUserId: bob.id, details: { reason: "Alice's note about Bob" } },
        { moderatorId: bob.id, communityId: club.id, action: "MUTE_USER", targetUserId: alice.id, details: { reason: "Bob's note about Alice" } },
      ],
    });
    const chat = await prisma.conversation.create({
      data: { pairKey: [alice.id, bob.id].sort().join(":"), participants: { create: [{ userId: alice.id }, { userId: bob.id }] } },
    });
    const message = await prisma.message.create({ data: { conversationId: chat.id, senderId: bob.id, body: "Hi" } });
    await prisma.report.create({ data: { reporterId: alice.id, reportedUserId: bob.id, messageId: message.id, category: "SPAM" } });
    await prisma.notification.create({ data: { userId: alice.id, type: "BADGE_REVOKED", badgeId: badge.id, note: "Not a lecturer." } });
    await prisma.notification.create({ data: { userId: alice.id, type: "DIRECT_MESSAGE", actorId: bob.id, conversationId: chat.id } });

    const { files } = await exportOf(alice.id);

    expect(json(files, "profile.json").preferences.whoCanMessage).toBe("EVERYONE");
    expect(json(files, "sign-in-methods.json").linkedAccounts).toEqual([{ provider: "github", accountId: "gh-alice-staff@example.test" }]);
    expect(json(files, "badges.json")).toEqual([
      { badge: "Export lecturer", given: "verified by you", verifiedEmail: "alice-staff@example.test", since: expect.any(String) },
    ]);
    expect(json(files, "two-factor.json")).toMatchObject({
      enabledAt: expect.any(String),
      methods: [{ type: "TOTP", confirmedAt: expect.any(String) }],
      recoveryCodes: [{ usedAt: null }],
      rememberedDevices: [{ device: "Browser of alice-staff@example.test", kind: "web", removedAt: null }],
    });
    expect(json(files, "moderation-actions.json")).toEqual([
      { action: "BAN_USER", community: club.name, postId: null, commentId: null, at: expect.any(String) },
    ]);
    expect(json(files, "events.json")).toMatchObject({ signedUpFor: [], created: [{ eventId: event.id, title: "Alice's event" }] });
    expect(json(files, "posts.json")[0].earlierVersions[0].content).toEqual(content);
    expect(json(files, "comments.json")[0]).toMatchObject({ content, earlierVersions: [{ text: "Before", content }] });
    expect(json(files, "sessions.json")).toMatchObject([{ kind: "app", mutedNotifications: ["REPLY"] }]);
    expect(json(files, "reports.json")).toMatchObject([{ about: { messageId: message.id } }]);
    expect(json(files, "messages.json").received).toMatchObject([{ id: message.id }]);
    expect(json(files, "notifications.json")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "BADGE_REVOKED", badge: "Export lecturer", reason: "Not a lecturer." }),
        expect.objectContaining({ type: "DIRECT_MESSAGE", conversationId: chat.id, from: bob.username }),
      ])
    );

    const secret = (await prisma.twoFactorMethod.findFirstOrThrow({ where: { userId: alice.id } })).secretEncrypted!;
    const everything = [...files.values()].map((b) => b.toString("utf8")).join("\n");
    for (const hidden of [secret, "code-hash", "device-hash", "refresh-hash", "token-", "ExponentPushToken", "bob-staff@", "Alice's note", "Bob's note", bob.id]) {
      expect(everything).not.toContain(hidden);
    }
  });

  it("says who took a post or comment down: its author or a moderator", async () => {
    const alice = await makeUser();
    const mod = await makeUser();
    const club = await makeCommunity(mod);
    await join(alice, club);
    const own = await makePost(alice, club, "Deleted by Alice");
    const taken = await makePost(alice, club, "Taken down");
    const comment = await makeComment(alice, own, "Comment taken down");
    expectOk(await removeComment(mod.id, comment.id, club.id, "Off topic"));
    expectOk(await removePost(mod.id, taken.id, club.id, "Off topic"));
    expectOk(await deletePost(alice.id, own.id));

    const { files } = (await collectUserData(alice.id))!;
    expect(files["posts.json"]).toMatchObject([
      { id: own.id, deletedByYou: true, removedByModerator: false },
      { id: taken.id, deletedByYou: false, removedByModerator: true },
    ]);
    expect(files["comments.json"]).toMatchObject([{ id: comment.id, deletedByYou: false, removedByModerator: true }]);

    // Restored (#454), then deleted by Alice herself.
    expectOk(await restorePost(mod.id, taken.id, club.id));
    expectOk(await deletePost(alice.id, taken.id));
    const after = (await collectUserData(alice.id))!.files["posts.json"];
    expect(after).toMatchObject([{ id: own.id }, { id: taken.id, deletedByYou: true, removedByModerator: false }]);
  });

  it("has a decision for every link to a user, and every preference", async () => {
    const name = (l: { table: string; column: string }) => `${l.table}.${l.column}`;
    const links = (await linksToAUser()).map(name);
    expect(links.sort()).toEqual(Object.keys(LINKS_TO_A_USER).sort());
    const plain = (await userIdColumns()).map(name).filter((n) => !links.includes(n));
    expect(plain.sort()).toEqual(Object.keys(PLAIN_USER_IDS).sort());

    const user = await makeUser();
    await prisma.userPreference.create({ data: { userId: user.id } });
    const { files } = (await collectUserData(user.id))!;
    const { preferences } = files["profile.json"] as { preferences: object };
    expect([...Object.keys(preferences), ...NOT_A_PREFERENCE].sort()).toEqual(Object.keys(Prisma.UserPreferenceScalarFieldEnum).sort());
  });
});

describe("requestDataExport", () => {
  it("queues one request and allows the next only after 24 hours", async () => {
    const user = await makeUser();
    const first = expectOk(await requestDataExport(user.id));
    expect(enqueueDataExport).toHaveBeenCalledWith(first.id);

    const again = await requestDataExport(user.id);
    expectFail(again, "CONFLICT");

    const state = await getDataExportState(user.id);
    expect(state.latest).toMatchObject({ id: first.id, status: "PENDING" });
    expect(state.nextRequestAt!.getTime()).toBe(state.latest!.requestedAt.getTime() + DATA_EXPORT_LIMITS.requestEveryMs);

    // A failed request still counts toward the limit.
    await prisma.dataExport.update({ where: { id: first.id }, data: { status: "FAILED" } });
    expectFail(await requestDataExport(user.id), "CONFLICT");

    const later = new Date(Date.now() + DATA_EXPORT_LIMITS.requestEveryMs + HOUR);
    expectOk(await requestDataExport(user.id, later));
    expect((await getDataExportState(user.id, later)).latest!.status).toBe("PENDING");
  });

  it("lets only one of two simultaneous requests through", async () => {
    const user = await makeUser();
    const results = await Promise.all([requestDataExport(user.id), requestDataExport(user.id)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.dataExport.count({ where: { userId: user.id } })).toBe(1);
  });

  it("drops the request if it can't be queued, so the user isn't locked out", async () => {
    const user = await makeUser();
    enqueueDataExport.mockRejectedValueOnce(new Error("Redis down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expectFail(await requestDataExport(user.id), "INTERNAL");
    expect(await prisma.dataExport.count({ where: { userId: user.id } })).toBe(0);
    expectOk(await requestDataExport(user.id));
  });
});

describe("getDataExportDownloadUrl", () => {
  it("gives the owner a link to a ready export, and nobody else", async () => {
    const owner = await makeUser();
    const other = await makeUser();
    expectFail(await getDataExportDownloadUrl(owner.id), "NOT_FOUND");

    const { id } = await exportOf(owner.id);
    const { url } = expectOk(await getDataExportDownloadUrl(owner.id));
    expect(url).toContain(dataExportKey(id));
    expect(url).toMatch(/aresocial-data-\d{4}-\d{2}-\d{2}\.zip/);

    expectFail(await getDataExportDownloadUrl(other.id), "NOT_FOUND");

    const afterExpiry = new Date(Date.now() + DATA_EXPORT_LIMITS.keepMs + HOUR);
    expectFail(await getDataExportDownloadUrl(owner.id, afterExpiry), "NOT_FOUND");
  });
});

describe("expireDataExports", () => {
  it("deletes ZIPs after 7 days and marks them expired", async () => {
    const user = await makeUser();
    const { id } = await exportOf(user.id);

    expect(await expireDataExports()).toEqual({ expired: 0, failed: 0, kept: 0 });
    expect(store.vault.has(dataExportKey(id))).toBe(true);

    const afterExpiry = new Date(Date.now() + DATA_EXPORT_LIMITS.keepMs + HOUR);
    expect(await expireDataExports(afterExpiry)).toEqual({ expired: 1, failed: 0, kept: 0 });
    expect(store.vault.has(dataExportKey(id))).toBe(false);
    const row = await prisma.dataExport.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ status: "EXPIRED", objectKey: null });
    expect((await getDataExportState(user.id, afterExpiry)).latest!.status).toBe("EXPIRED");
  });

  it("keeps a ZIP the store didn't delete for the next run, and expires the others (#476)", async () => {
    const stuck = await exportOf((await makeUser()).id);
    const fine = await exportOf((await makeUser()).id);
    const afterExpiry = new Date(Date.now() + DATA_EXPORT_LIMITS.keepMs + HOUR);
    vi.mocked(tryDeleteObjects).mockResolvedValueOnce([dataExportKey(stuck.id)]);
    expect(await expireDataExports(afterExpiry)).toEqual({ expired: 1, failed: 0, kept: 1 });
    const rowOf = (id: string) => prisma.dataExport.findUniqueOrThrow({ where: { id } });
    expect(await rowOf(stuck.id)).toMatchObject({ status: "READY", objectKey: dataExportKey(stuck.id) });
    expect(await rowOf(fine.id)).toMatchObject({ status: "EXPIRED", objectKey: null });

    expect(await expireDataExports(afterExpiry)).toEqual({ expired: 1, failed: 0, kept: 0 });
    expect(await rowOf(stuck.id)).toMatchObject({ status: "EXPIRED", objectKey: null });
  });

  it("fails requests stuck in PENDING long past the time limit", async () => {
    const user = await makeUser();
    const { id } = expectOk(await requestDataExport(user.id));

    const muchLater = new Date(Date.now() + 3 * 24 * HOUR);
    expect(await expireDataExports(muchLater)).toEqual({ expired: 0, failed: 1, kept: 0 });
    expect((await prisma.dataExport.findUniqueOrThrow({ where: { id } })).status).toBe("FAILED");
  });

  it("leaves a request alone while its job still waits (#390)", async () => {
    const { id } = expectOk(await requestDataExport((await makeUser()).id));
    queuedExports.add(id);
    const muchLater = new Date(Date.now() + 3 * 24 * HOUR);
    expect(await expireDataExports(muchLater)).toEqual({ expired: 0, failed: 0, kept: 0 });
    expect((await prisma.dataExport.findUniqueOrThrow({ where: { id } })).status).toBe("PENDING");
  });
});

describe("nothing is left behind (#390)", () => {
  const rowOf = (id: string) => prisma.dataExport.findUniqueOrThrow({ where: { id } });
  const request = async () => expectOk(await requestDataExport((await makeUser()).id)).id;

  it("has no file in the folder during the upload, or after success or an error", async () => {
    const id = await request();
    const during: string[][] = [];
    vi.mocked(putPrivateFile).mockImplementationOnce(async () => {
      during.push(await readdir(dir));
      throw new Error("storage is down");
    });
    await expect(buildDataExport(id)).rejects.toThrow("storage is down");
    expect(during).toEqual([[]]);
    expect(await readdir(dir)).toEqual([]);
    expect((await rowOf(id)).status).toBe("PENDING");

    expect(await buildDataExport(id)).toMatchObject({ status: "ready" });
    expect(await readdir(dir)).toEqual([]);
  });

  it("deletes the uploaded ZIP when the request fails", async () => {
    const id = await request();
    store.vault.set(dataExportKey(id), Buffer.from("zip"));
    await failDataExport(id);
    expect(store.vault.size).toBe(0);
    expect(await rowOf(id)).toMatchObject({ status: "FAILED", objectKey: null });
  });

  it("deletes it later when storage doesn't answer", async () => {
    const id = await request();
    store.vault.set(dataExportKey(id), Buffer.from("zip"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    vi.mocked(deleteObjects).mockRejectedValueOnce(new Error("storage is down"));
    await failDataExport(id);
    expect(store.vault.size).toBe(1);
    await expireDataExports();
    expect(store.vault.size).toBe(0);
    expect(await rowOf(id)).toMatchObject({ status: "FAILED", objectKey: null });
  });

  it("never touches a ready export", async () => {
    const { id } = await exportOf((await makeUser()).id);
    await failDataExport(id);
    expect(store.vault.has(dataExportKey(id))).toBe(true);
    expect(await rowOf(id)).toMatchObject({ status: "READY", objectKey: dataExportKey(id) });
  });

  it("deletes the uploaded ZIP when the account went away before a retry", async () => {
    const id = await request();
    store.vault.set(dataExportKey(id), Buffer.from("zip"));
    await prisma.dataExport.delete({ where: { id } });
    expect(await buildDataExport(id)).toEqual({ status: "skipped" });
    expect(store.vault.size).toBe(0);
  });

  it("keeps the ZIP when another run of the same job finished first", async () => {
    const id = await request();
    vi.mocked(putPrivateFile).mockImplementationOnce(async (_kind, key) => {
      store.vault.set(key, Buffer.from("zip"));
      await prisma.dataExport.update({ where: { id }, data: { status: "READY", objectKey: key } });
    });
    expect(await buildDataExport(id)).toEqual({ status: "discarded" });
    expect(store.vault.has(dataExportKey(id))).toBe(true);
  });

  it("fails for good when the upload hangs past the time limit", async () => {
    const id = await request();
    process.env.DATA_EXPORT_TIMEOUT_MINUTES = String(3 / 60);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(putPrivateFile).mockImplementationOnce(
      (_kind, _key, _file, _type, signal) =>
        new Promise((_resolve, reject) => signal!.addEventListener("abort", () => reject(signal!.reason)))
    );
    await expect(buildDataExport(id)).rejects.toBeInstanceOf(UnrecoverableError);
    expect(await rowOf(id)).toMatchObject({ status: "FAILED", failureReason: expect.stringMatching(/took too long/) });
    vi.mocked(console.error).mockRestore();
  });
});
