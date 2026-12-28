import { mkdtemp, readdir, rm, type FileHandle } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join as joinPath } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { UnrecoverableError } from "bullmq";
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
import { EXPORT_FILES } from "@/lib/data-export/files";
import { blockUser } from "@/lib/services/blocks";
import { setCommentVote } from "@/lib/services/comments";
import { setPostVote } from "@/lib/services/posts";
import { readZip } from "../helpers/read-zip";
import { expectFail, expectOk, join, makeComment, makeCommunity, makeImageUpload, makePost, makeUser } from "./factories";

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
