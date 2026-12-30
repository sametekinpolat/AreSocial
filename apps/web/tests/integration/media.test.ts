import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import {
  applyProfileImages,
  cleanupMedia,
  completeUpload,
  createUpload,
  getUploadStatuses,
  purgeDeletedMedia,
  reconcileMediaStorage,
} from "@/lib/services/media";
import { getMediaHealth } from "@/lib/media/health";
import { sha256Of } from "@/lib/media/blocklist";
import {
  blockMediaHash,
  findMediaEvidence,
  getEvidenceLog,
  listBlockedFiles,
  openEvidenceFile,
  setEvidenceLegalHold,
  unblockMediaHash,
} from "@/lib/services/evidence";
import {
  getRemovedPostMedia,
  archiveEvidence,
  relocateMedia,
  archiveAndPurge,
} from "@/lib/services/media";
import { expireEvidence, previewExpiry } from "@/lib/services/media-expiry";
import { exportActivityRecords, lookUpActivityRecords, setRecordLegalHold } from "@/lib/services/legal-records";
import { getModerationContext } from "@/lib/moderation/permissions";
import { getPanelContent } from "@/lib/services/moderated-content";
import { removePost } from "@/lib/services/moderation";
import { deletePost, updatePost } from "@/lib/services/posts";
import { postCardInclude } from "@/lib/queries/post-card";
import { pingStorage, tryDeleteObjects } from "@/lib/media/storage";
import { processMedia } from "@/lib/media/processor";
import { MAX_IN_FLIGHT_UPLOADS } from "@/lib/media/config";
import { listNotifications } from "@/lib/services/notifications";
import { setUploadSwitch } from "@/lib/services/upload-switches";
import net from "node:net";
import {
  expectFail,
  expectOk,
  join,
  makeComment,
  makeCommunity,
  makeGlobalModerator,
  makeImageUpload,
  makeModerator,
  makePost,
  makeUser,
} from "./factories";

/**
 * The upload pipeline against a real database, with object storage and the
 * queue replaced by in-memory fakes. Image processing is real (sharp).
 */

const store = vi.hoisted(() => ({
  uploads: new Map<string, Buffer>(),
  renditions: new Map<string, { body: Buffer; type: string }>(),
  vault: new Map<string, { body: Buffer; type: string }>(),
  /** LastModified for listObjects; objects without one count as just written. */
  modified: new Map<string, Date>(),
  /** Keys the store can't move or delete. */
  stuck: new Set<string>(),
}));

vi.mock("@/lib/media/storage", () => {
  type Kind = "UPLOAD" | "MEDIA" | "VAULT";
  const bucket = (kind: Kind): Map<string, unknown> =>
    kind === "UPLOAD" ? store.uploads : kind === "MEDIA" ? store.renditions : store.vault;
  const deleteObjects = vi.fn(async (kind: Kind, keys: string[]) => keys.forEach((k) => bucket(kind).delete(k)));
  const tryDeleteObjects = vi.fn(async (kind: Kind, keys: string[]) => {
    const kept = keys.filter((k) => store.stuck.has(k));
    await deleteObjects(kind, keys.filter((k) => !store.stuck.has(k)));
    return kept;
  });
  return {
    SourceTooLargeError: class extends Error {},
    pingStorage: vi.fn(async () => true),
    presignUpload: vi.fn(async (key: string, contentType: string) => ({
      url: `https://s3.test/uploads/${key}?signed`,
      headers: { "Content-Type": contentType },
      expiresIn: 300,
    })),
    presignGet: vi.fn(async (kind: Kind, key: string) => `https://s3.test/${kind.toLowerCase()}/${key}?signed`),
    headUpload: vi.fn(async (key: string) => (store.uploads.has(key) ? { size: store.uploads.get(key)!.byteLength } : null)),
    readUpload: vi.fn(async (key: string) => store.uploads.get(key) ?? null),
    putRendition: vi.fn(async (key: string, body: Buffer, type: string) => void store.renditions.set(key, { body, type })),
    deleteObjects,
    tryDeleteObjects,
    deleteUploads: vi.fn(async (keys: string[]) => deleteObjects("UPLOAD", keys)),
    deleteRenditions: vi.fn(async (keys: string[]) => deleteObjects("MEDIA", keys)),
    moveObjects: vi.fn(async (keys: string[], from: Kind, to: Kind) => {
      const missing: string[] = [];
      if (keys.some((k) => store.stuck.has(k))) throw new Error("damaged file");
      for (const key of keys) {
        const value = bucket(from).get(key);
        if (value !== undefined) bucket(to).set(key, value);
        else if (!bucket(to).has(key)) missing.push(key);
        bucket(from).delete(key);
      }
      return missing;
    }),
    listObjects: vi.fn(async function* (kind: Kind) {
      const keys = [...bucket(kind).keys()];
      yield keys.map((key) => ({ key, lastModified: store.modified.get(key) ?? new Date() }));
    }),
  };
});

const enqueue = vi.hoisted(() => vi.fn(async (mediaId: string) => void mediaId));
const enqueueRelocate = vi.hoisted(() => vi.fn(async () => {}));
const fakeQueue = vi.hoisted(() => ({
  workers: [{}] as unknown[],
  waiting: [] as { timestamp: number }[],
  failed: 0,
  exports: { workers: [{}] as unknown[], waiting: 0, failed: 0 },
  pushes: { workers: [{}] as unknown[], waiting: [] as { timestamp: number; opts: { delay?: number } }[], failed: 0 },
  emails: {
    workers: [{}] as unknown[],
    waiting: [] as { timestamp: number; attemptsMade: number; data: { heldUntil?: number } }[],
    delayed: 0,
    failed: [] as { finishedOn: number }[],
  },
}));
vi.mock("@/lib/media/queue", () => ({
  enqueueProcessMedia: enqueue,
  enqueueRelocateMedia: enqueueRelocate,
  withMediaQueue: async (work: (queue: unknown) => unknown) => work({
    getJobCounts: async () => ({ waiting: fakeQueue.waiting.length, active: 0, delayed: 0, failed: fakeQueue.failed }),
    getWorkers: async () => fakeQueue.workers,
    getWaiting: async () => fakeQueue.waiting.slice(0, 1),
  }),
  withExportQueue: async (work: (queue: unknown) => unknown) => work({
    getJobCounts: async () => ({ waiting: fakeQueue.exports.waiting, active: 0, failed: fakeQueue.exports.failed }),
    getWorkers: async () => fakeQueue.exports.workers,
  }),
  withPushQueue: async (work: (queue: unknown) => unknown) => work({
    getJobCounts: async () => ({ waiting: fakeQueue.pushes.waiting.length, active: 0, failed: fakeQueue.pushes.failed }),
    getWorkers: async () => fakeQueue.pushes.workers,
    getWaiting: async () => fakeQueue.pushes.waiting.slice(0, 1),
  }),
  withEmailQueue: async (work: (queue: unknown) => unknown) => work({
    getJobCounts: async () => ({ prioritized: fakeQueue.emails.waiting.length, active: 0, delayed: fakeQueue.emails.delayed, failed: fakeQueue.emails.failed.length }),
    getWorkers: async () => fakeQueue.emails.workers,
    getPrioritized: async () => fakeQueue.emails.waiting,
    getFailed: async (from: number, to: number) => fakeQueue.emails.failed.slice(from, to + 1),
  }),
}));

beforeEach(() => {
  store.uploads.clear();
  store.renditions.clear();
  store.vault.clear();
  store.modified.clear();
  store.stuck.clear();
  Object.assign(process.env, {
    S3_ACCESS_KEY_ID: "test",
    S3_SECRET_ACCESS_KEY: "test",
    S3_UPLOAD_BUCKET: "uploads",
    S3_MEDIA_BUCKET: "media",
    S3_VAULT_BUCKET: "vault",
    MEDIA_PUBLIC_BASE_URL: "https://media.test",
  });
});

const jpeg = (width = 1200, height = 800) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 80, b: 40 } } }).jpeg().toBuffer();

/** Ticket → "browser upload" → complete. */
async function uploadThrough(userId: string, body: Buffer, purpose = "POST_IMAGE", mimeType = "image/jpeg") {
  const ticket = expectOk(await createUpload(userId, { purpose, mimeType, size: body.byteLength }));
  const row = await prisma.media.findUniqueOrThrow({ where: { id: ticket.id } });
  store.uploads.set(row.sourceKey, body);
  return { ticket, row, status: expectOk(await completeUpload(userId, ticket.id)) };
}

describe("createUpload", () => {
  it("issues a signed ticket and a PENDING row under a server-made key", async () => {
    const user = await makeUser();
    const ticket = expectOk(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/png", size: 1234 }));

    expect(ticket.uploadUrl).toContain(`uploads/${user.id}/${ticket.id}`);
    expect(ticket.headers).toEqual({ "Content-Type": "image/png" });
    expect(await prisma.media.findUniqueOrThrow({ where: { id: ticket.id } })).toMatchObject({
      userId: user.id,
      status: "PENDING",
      purpose: "POST_IMAGE",
      sourceKey: `uploads/${user.id}/${ticket.id}`,
      declaredSize: 1234,
    });
  });

  it("refuses unsupported types, oversized files, and video while its switch is off (#331)", async () => {
    const user = await makeUser();
    expectFail(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/svg+xml", size: 10 }), "INVALID");
    expectFail(await createUpload(user.id, { purpose: "AVATAR", mimeType: "image/gif", size: 10 }), "INVALID");
    expectFail(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/png", size: 16 * 1024 * 1024 }), "INVALID");
    expectFail(await createUpload(user.id, { purpose: "POST_VIDEO", mimeType: "video/mp4", size: 10 }), "UNAVAILABLE");
    expectFail(await createUpload(user.id, { purpose: "EVERYTHING", mimeType: "image/png", size: 10 }), "INVALID");
    expect(await prisma.media.count()).toBe(0);
  });

  it("caps how many uploads a user can have in flight", async () => {
    const user = await makeUser();
    for (let i = 0; i < MAX_IN_FLIGHT_UPLOADS; i++) await makeImageUpload(user, { status: "PENDING" });
    expectFail(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/png", size: 10 }), "CONFLICT");
  });
});

describe("upload switches (#331)", () => {
  async function setSwitch(kind: "photos" | "video", state: "on" | "maintenance" | "off", message?: string) {
    const mod = await makeUser();
    await makeGlobalModerator(mod);
    expectOk(await setUploadSwitch(mod.id, { kind, state, message }));
  }

  it("refuses new photo, avatar and banner tickets while photos are paused or off, with the notice", async () => {
    const user = await makeUser();
    await setSwitch("photos", "maintenance", "Back soon.");
    for (const purpose of ["POST_IMAGE", "AVATAR", "BANNER"]) {
      const result = await createUpload(user.id, { purpose, mimeType: "image/jpeg", size: 1234 });
      expect(result).toEqual({ ok: false, code: "UNAVAILABLE", error: "Photo uploads are paused for maintenance. Back soon." });
    }
    await setSwitch("photos", "off");
    expectFail(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/jpeg", size: 1234 }), "UNAVAILABLE");
    expect(await prisma.media.count()).toBe(0);

    await setSwitch("photos", "on");
    expectOk(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/jpeg", size: 1234 }));
  });

  it("hands out no video tickets, even with a stored On (#445), without touching photos", async () => {
    const user = await makeUser();
    await prisma.uploadSwitch.create({ data: { kind: "VIDEO", state: "ON" } });
    const video = { purpose: "POST_VIDEO", mimeType: "video/mp4", size: 1234 };
    expect(await createUpload(user.id, video)).toEqual({ ok: false, code: "UNAVAILABLE", error: "Video posts are coming soon." });
    await setSwitch("video", "maintenance");
    expectFail(await createUpload(user.id, video), "UNAVAILABLE");
    expectOk(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/jpeg", size: 1234 }));
  });

  it("lets an upload that already has a ticket finish after uploads are paused", async () => {
    const user = await makeUser();
    const body = await jpeg();
    const ticket = expectOk(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/jpeg", size: body.byteLength }));
    const row = await prisma.media.findUniqueOrThrow({ where: { id: ticket.id } });
    store.uploads.set(row.sourceKey, body);

    await setSwitch("photos", "maintenance");
    expect(expectOk(await completeUpload(user.id, ticket.id)).status).toBe("processing");
  });
});

describe("completeUpload", () => {
  it("queues the upload once, however many times it is completed", async () => {
    const user = await makeUser();
    const { ticket, status } = await uploadThrough(user.id, await jpeg());

    expect(status.status).toBe("processing");
    expectOk(await completeUpload(user.id, ticket.id));
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(enqueue).toHaveBeenCalledWith(ticket.id);
  });

  it("hides other users' uploads and needs the file to be in storage", async () => {
    const user = await makeUser();
    const other = await makeUser();
    const ticket = expectOk(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/png", size: 10 }));

    expectFail(await completeUpload(other.id, ticket.id), "NOT_FOUND");
    expectFail(await completeUpload(user.id, ticket.id), "INVALID"); // nothing uploaded yet
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("fails an upload whose size doesn't match the ticket", async () => {
    const user = await makeUser();
    const ticket = expectOk(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/png", size: 10 }));
    const row = await prisma.media.findUniqueOrThrow({ where: { id: ticket.id } });
    store.uploads.set(row.sourceKey, Buffer.alloc(20));

    const status = expectOk(await completeUpload(user.id, ticket.id));
    expect(status).toMatchObject({ status: "failed", error: expect.any(String) });
    expect(store.uploads.has(row.sourceKey)).toBe(false);
    expect(enqueue).not.toHaveBeenCalled();
  });
});

describe("processMedia (worker)", () => {
  it("writes WebP renditions, records them and deletes the source", async () => {
    const user = await makeUser();
    const { ticket, row } = await uploadThrough(user.id, await jpeg(3000, 2000));

    expect(await processMedia(ticket.id)).toBe("ready");

    const media = await prisma.media.findUniqueOrThrow({ where: { id: ticket.id } });
    expect(media).toMatchObject({ status: "READY", detectedMime: "image/jpeg", width: 3000, height: 2000 });
    expect(Object.keys(media.variants as object).sort()).toEqual(["lg", "md", "sm"]);
    expect([...store.renditions.keys()].sort()).toEqual([
      `posts/${ticket.id}/lg.webp`,
      `posts/${ticket.id}/md.webp`,
      `posts/${ticket.id}/sm.webp`,
    ]);
    expect([...store.renditions.values()].every((r) => r.type === "image/webp")).toBe(true);
    expect(store.uploads.has(row.sourceKey)).toBe(false);

    const [status] = expectOk(await getUploadStatuses(user.id, [ticket.id]));
    expect(status).toMatchObject({ status: "ready", url: `https://media.test/posts/${ticket.id}/lg.webp` });
  });

  it("rejects a file whose bytes aren't the image it claimed to be", async () => {
    const user = await makeUser();
    const html = Buffer.from("<html><script>alert(1)</script></html>".padEnd(2000, " "));
    const { ticket, row } = await uploadThrough(user.id, html, "POST_IMAGE", "image/png");

    expect(await processMedia(ticket.id)).toBe("rejected");
    expect(await prisma.media.findUniqueOrThrow({ where: { id: ticket.id } })).toMatchObject({
      status: "FAILED",
      failureReason: "That file isn't a supported image.",
    });
    expect(store.renditions.size).toBe(0);
    expect(store.uploads.has(row.sourceKey)).toBe(false);
  });

  it("skips uploads that aren't waiting for processing", async () => {
    const user = await makeUser();
    const ready = await makeImageUpload(user);
    expect(await processMedia(ready.id)).toBe("skipped");
  });
});

describe("animations from before their height was right (#478)", () => {
  const correct = readFileSync("prisma/migrations/20270118140000_animation_heights/migration.sql", "utf8")
    .split(";")
    .filter((statement) => statement.includes("UPDATE "));

  /** A READY upload saved as `width` × `height`, whose renditions have the shape of `shape`. */
  async function saved(userId: string, mime: string, [width, height]: number[], shape: number[]) {
    const { id } = await makeImageUpload({ id: userId });
    const variant = (name: string, w: number) => ({
      key: `posts/${id}/${name}.webp`,
      width: w,
      height: Math.round((w * shape[1]) / shape[0]),
      bytes: 1000,
      mime: "image/webp",
    });
    const variants = { sm: variant("sm", Math.min(width, 640)), ...(width > 1280 && { md: variant("md", 1280) }) };
    return prisma.media.update({ where: { id }, data: { detectedMime: mime, width, height, variants, attachedAt: new Date() } });
  }

  it("get it from the migration, in evidence too, and nothing else changes", async () => {
    const { id: userId } = await makeUser();
    const gif = await saved(userId, "image/gif", [640, 48], [640, 480]);
    const flat = await saved(userId, "image/gif", [320, 0], [320, 240]);
    const twoFrames = await saved(userId, "image/webp", [1920, 541], [1920, 1081]);
    const still = await saved(userId, "image/webp", [640, 480], [640, 480]);
    const jpegRow = await saved(userId, "image/jpeg", [640, 48], [640, 480]);
    const gone = await saved(userId, "image/gif", [640, 48], [640, 480]);
    await prisma.media.delete({ where: { id: gone.id } });
    const evidence = await prisma.mediaEvidence.findUniqueOrThrow({ where: { id: gone.id } });
    expect(evidence.height).toBe(48);

    expect(correct).toHaveLength(2);
    for (const statement of correct) await prisma.$executeRawUnsafe(statement);

    const row = (id: string) => prisma.media.findUniqueOrThrow({ where: { id } });
    expect(await row(gif.id)).toEqual({ ...gif, height: 480 });
    expect(await row(flat.id)).toEqual({ ...flat, height: 240 });
    expect((await row(twoFrames.id)).height).toBeGreaterThanOrEqual(1080);
    expect(await row(still.id)).toEqual(still);
    expect(await row(jpegRow.id)).toEqual(jpegRow);
    expect(await prisma.mediaEvidence.findUniqueOrThrow({ where: { id: gone.id } })).toEqual({ ...evidence, height: 480 });
  });
});

describe("applyProfileImages", () => {
  it("sets the avatar and banner URLs and deletes the images they replace", async () => {
    const user = await makeUser();
    const oldAvatar = await makeImageUpload(user, { purpose: "AVATAR" });
    expectOk(await applyProfileImages(user.id, { avatarId: oldAvatar.id }));

    const avatar = await makeImageUpload(user, { purpose: "AVATAR" });
    const banner = await makeImageUpload(user, { purpose: "BANNER" });
    const result = expectOk(await applyProfileImages(user.id, { avatarId: avatar.id, bannerId: banner.id }));

    expect(result).toEqual({
      image: `https://media.test/avatars/${avatar.id}/md.webp`,
      bannerImageUrl: `https://media.test/banners/${banner.id}/lg.webp`,
    });
    expect(await prisma.media.findUnique({ where: { id: oldAvatar.id } })).toBeNull();
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject(result);
  });

  it("refuses uploads of the wrong kind, still processing, or someone else's", async () => {
    const user = await makeUser();
    const other = await makeUser();
    const postImage = await makeImageUpload(user);
    const processing = await makeImageUpload(user, { purpose: "AVATAR", status: "PROCESSING" });
    const theirs = await makeImageUpload(other, { purpose: "AVATAR" });

    expectFail(await applyProfileImages(user.id, { avatarId: postImage.id }), "NOT_FOUND");
    expectFail(await applyProfileImages(user.id, { avatarId: processing.id }), "CONFLICT");
    expectFail(await applyProfileImages(user.id, { avatarId: theirs.id }), "NOT_FOUND");
    expectFail(await applyProfileImages(user.id, {}), "INVALID");
  });
});

describe("cleanupMedia", () => {
  it("removes stale and unused uploads and keeps the rest", async () => {
    const user = await makeUser();
    const old = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const abandoned = await makeImageUpload(user, { status: "PENDING" });
    const unused = await makeImageUpload(user);
    const used = await makeImageUpload(user);
    const fresh = await makeImageUpload(user);
    await prisma.media.updateMany({ where: { id: { in: [abandoned.id, unused.id, used.id] } }, data: { uploadedAt: old } });
    await prisma.media.update({ where: { id: used.id }, data: { attachedAt: old } });

    expect(await cleanupMedia()).toBe(2);
    const left = await prisma.media.findMany({ select: { id: true } });
    expect(left.map((m) => m.id).sort()).toEqual([used.id, fresh.id].sort());
  });
});

// ─── Storage lifecycle (#103) ─────────────────────────────────────────────────

type Row = { id: string; sourceKey: string; variants: unknown };
const renditionKeys = (m: Row) => Object.values((m.variants ?? {}) as Record<string, { key: string }>).map((v) => v.key);

const queued = async () =>
  (await prisma.mediaDeletion.findMany({ select: { bucket: true, key: true } }))
    .map((d) => `${d.bucket}:${d.key}`)
    .sort();

/** Puts a row's objects in the fake store, as if it had been processed. */
function storeObjectsOf(m: Row, { withSource = true } = {}) {
  if (withSource) store.uploads.set(m.sourceKey, Buffer.from("src"));
  for (const key of renditionKeys(m)) store.renditions.set(key, { body: Buffer.from("r"), type: "image/webp" });
}

const where = (m: Row) => ({
  public: renditionKeys(m).filter((k) => store.renditions.has(k)).length,
  vault: renditionKeys(m).filter((k) => store.vault.has(k)).length,
});

/** A processed photo attached to a fresh post by a regular member of a fresh community. */
async function photoPost() {
  const owner = await makeUser();
  const author = await makeUser();
  const community = await makeCommunity(owner);
  await join(author, community);
  const post = await makePost(author, community);
  const photo = await makeImageUpload(author);
  await prisma.media.update({ where: { id: photo.id }, data: { postId: post.id, attachedAt: new Date() } });
  storeObjectsOf(photo, { withSource: false });
  return { owner, author, community, post, photo };
}

describe("hiding media on removal", () => {
  it("restricts a moderator's removal to moderators and moves the files to the vault", async () => {
    const { community, post, photo } = await photoPost();
    const mod = await makeUser();
    await makeModerator(mod, community, { canManagePosts: true });

    expectOk(await removePost(mod.id, post.id, community.id));
    expect(await prisma.media.findUniqueOrThrow({ where: { id: photo.id } })).toMatchObject({ access: "MODERATORS", location: "MEDIA" });
    expect(enqueueRelocate).toHaveBeenCalled();

    expect(await relocateMedia()).toEqual({ moved: 1, failed: 0 });
    expect(await prisma.media.findUniqueOrThrow({ where: { id: photo.id } })).toMatchObject({ location: "VAULT" });
    expect(where(photo)).toEqual({ public: 0, vault: 3 });
    expect(await relocateMedia()).toEqual({ moved: 0, failed: 0 });
  });

  it("restricts a global moderator's removal and the author's own deletion to admins", async () => {
    const a = await photoPost();
    const globalMod = await makeUser();
    await makeGlobalModerator(globalMod);
    expectOk(await removePost(globalMod.id, a.post.id, a.community.id));
    expect((await prisma.media.findUniqueOrThrow({ where: { id: a.photo.id } })).access).toBe("ADMINS");

    const b = await photoPost();
    expectOk(await deletePost(b.author.id, b.post.id));
    expect((await prisma.media.findUniqueOrThrow({ where: { id: b.photo.id } })).access).toBe("ADMINS");
  });

  it("never lowers access", async () => {
    const { photo } = await photoPost();
    await prisma.media.update({ where: { id: photo.id }, data: { access: "ADMINS" } });
    const { restrictMedia } = await import("@/lib/media/access");
    expect(await restrictMedia(prisma, { postId: photo.postId! }, "MODERATORS")).toBe(0);
    expect((await prisma.media.findUniqueOrThrow({ where: { id: photo.id } })).access).toBe("ADMINS");
  });

  it("keeps hidden media out of post cards", async () => {
    const { post, photo } = await photoPost();
    await prisma.media.update({ where: { id: photo.id }, data: { access: "MODERATORS" } });
    const row = await prisma.post.findUniqueOrThrow({ where: { id: post.id }, include: postCardInclude() });
    expect(row.media).toEqual([]);
  });

  it("moves media back to the public bucket if access returns to PUBLIC", async () => {
    const { photo } = await photoPost();
    await prisma.media.update({ where: { id: photo.id }, data: { access: "MODERATORS" } });
    await relocateMedia();
    await prisma.media.update({ where: { id: photo.id }, data: { access: "PUBLIC" } });
    await relocateMedia();
    expect(where(photo)).toEqual({ public: 3, vault: 0 });
  });
});

describe("getRemovedPostMedia", () => {
  it("gives moderators signed links and withholds admin-only photos from them", async () => {
    const { author, community, post, photo } = await photoPost();
    const adminOnly = await makeImageUpload(author);
    await prisma.media.update({ where: { id: adminOnly.id }, data: { postId: post.id, attachedAt: new Date(), position: 1, access: "ADMINS" } });
    await prisma.media.update({ where: { id: photo.id }, data: { access: "MODERATORS" } });
    await relocateMedia();

    const mod = await makeUser();
    await makeModerator(mod, community, { canManagePosts: true });
    const forMod = expectOk(await getRemovedPostMedia(mod.id, post.id));
    expect(forMod.items.map((i) => i.id)).toEqual([photo.id]);
    expect(forMod.items[0].url).toBe(`https://s3.test/vault/posts/${photo.id}/lg.webp?signed`);
    expect(forMod.withheld).toBe(1);

    const globalMod = await makeUser();
    await makeGlobalModerator(globalMod);
    const forGlobal = expectOk(await getRemovedPostMedia(globalMod.id, post.id));
    expect(forGlobal.items.map((i) => i.id)).toEqual([photo.id, adminOnly.id]);
    expect(forGlobal.withheld).toBe(0);

    // Seeing admin-only photos is logged as evidence access (#103); the community moderator's view is not.
    expect(await prisma.evidenceAccessLog.findMany({ where: { actorId: { in: [mod.id, globalMod.id] } } })).toEqual([
      expect.objectContaining({
        actorId: globalMod.id,
        action: "VIEW_REMOVED_MEDIA",
        targetPostId: post.id,
        details: { mediaIds: [adminOnly.id] },
      }),
    ]);
  });

  it("is not found for anyone else, the author included", async () => {
    const { author, community, post } = await photoPost();
    const noPerms = await makeUser();
    await makeModerator(noPerms, community, { canManagePosts: false });
    expectFail(await getRemovedPostMedia(author.id, post.id), "NOT_FOUND");
    expectFail(await getRemovedPostMedia(noPerms.id, post.id), "NOT_FOUND");
    expectFail(await getRemovedPostMedia((await makeUser()).id, post.id), "NOT_FOUND");
    expectFail(await getRemovedPostMedia(author.id, "not-a-uuid"), "NOT_FOUND");
  });
});

describe("deletion: evidence and outbox", () => {
  it("keeps used media as evidence, moves it to the vault, and records who the account was", async () => {
    const user = await makeUser({ username: "doxxer", email: "doxxer@example.test" });
    const avatar = await makeImageUpload(user, { purpose: "AVATAR" });
    expectOk(await applyProfileImages(user.id, { avatarId: avatar.id }));
    storeObjectsOf(avatar, { withSource: false });
    const unused = await makeImageUpload(user);
    storeObjectsOf(unused);

    await prisma.user.delete({ where: { id: user.id } });

    // Used: evidence, files untouched until archived. Unused: queued for deletion.
    const evidence = await prisma.mediaEvidence.findUniqueOrThrow({ where: { id: avatar.id } });
    expect(evidence).toMatchObject({ userId: user.id, purpose: "AVATAR", location: "MEDIA", archivedAt: null });
    expect(await queued()).toEqual(
      [`UPLOAD:${avatar.sourceKey}`, `UPLOAD:${unused.sourceKey}`, ...renditionKeys(unused).map((k) => `MEDIA:${k}`)].sort()
    );
    expect(await prisma.deletedAccount.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      username: "doxxer",
      email: "doxxer@example.test",
    });

    expect(await archiveEvidence()).toEqual({ moved: 1, failed: 0 });
    expect(where(avatar)).toEqual({ public: 0, vault: 3 });
    expect(await prisma.mediaEvidence.findUniqueOrThrow({ where: { id: avatar.id } })).toMatchObject({ location: "VAULT" });

    await purgeDeletedMedia();
    expect(store.uploads.size).toBe(0);
    expect(where(unused)).toEqual({ public: 0, vault: 0 });
    expect(where(avatar)).toEqual({ public: 0, vault: 3 });
  });

  it("keeps hidden media's vault files when the post's row is later deleted", async () => {
    const { post, photo } = await photoPost();
    await prisma.media.update({ where: { id: photo.id }, data: { access: "ADMINS" } });
    await relocateMedia();

    // Nothing in the app deletes posts for good any more (#399), but a later clean-up job may.
    await prisma.post.delete({ where: { id: post.id } });
    expect(await prisma.mediaEvidence.findUniqueOrThrow({ where: { id: photo.id } })).toMatchObject({
      access: "ADMINS",
      location: "VAULT",
    });
    await archiveEvidence();
    expect(where(photo)).toEqual({ public: 0, vault: 3 });
  });

  it("queues a replaced avatar's files only after keeping it as evidence", async () => {
    const user = await makeUser();
    const oldAvatar = await makeImageUpload(user, { purpose: "AVATAR" });
    expectOk(await applyProfileImages(user.id, { avatarId: oldAvatar.id }));
    expectOk(await applyProfileImages(user.id, { avatarId: (await makeImageUpload(user, { purpose: "AVATAR" })).id }));
    expect(await prisma.mediaEvidence.count({ where: { id: oldAvatar.id } })).toBe(1);
    expect(await queued()).toEqual([`UPLOAD:${oldAvatar.sourceKey}`]);
  });

  it("deletes never-used uploads outright and leaves the queue alone on updates", async () => {
    const user = await makeUser();
    const abandoned = await makeImageUpload(user, { status: "FAILED" });
    await prisma.media.update({ where: { id: abandoned.id }, data: { uploadedAt: new Date(0), altText: "x" } });
    expect(await queued()).toEqual([]);
    expect(await cleanupMedia()).toBe(1);
    expect(await queued()).toEqual([`UPLOAD:${abandoned.sourceKey}`]);
    expect(await prisma.mediaEvidence.count()).toBe(0);
  });
});

describe("expireEvidence", () => {
  const DAY = 24 * 60 * 60 * 1000;

  async function deletedAvatar(daysAgo: number) {
    const user = await makeUser();
    const avatar = await makeImageUpload(user, { purpose: "AVATAR" });
    expectOk(await applyProfileImages(user.id, { avatarId: avatar.id }));
    storeObjectsOf(avatar, { withSource: false });
    await prisma.user.delete({ where: { id: user.id } });
    await archiveEvidence();
    const deletedAt = new Date(Date.now() - daysAgo * DAY);
    await prisma.mediaEvidence.update({ where: { id: avatar.id }, data: { deletedAt } });
    await prisma.deletedAccount.update({ where: { id: user.id }, data: { deletedAt } });
    return { user, avatar };
  }

  it("erases evidence and accounts past the retention period, except on legal hold", async () => {
    process.env.MEDIA_EVIDENCE_RETENTION_DAYS = "30";
    try {
      const expired = await deletedAvatar(31);
      const recent = await deletedAvatar(29);
      const held = await deletedAvatar(400);
      await prisma.mediaEvidence.update({ where: { id: held.avatar.id }, data: { legalHold: true } });

      expect(await previewExpiry()).toMatchObject({ evidence: 1, accounts: 1 });
      expect(await expireEvidence()).toEqual({ evidence: 1, accounts: 1 });
      expect(await prisma.mediaEvidence.findMany({ select: { id: true } })).toEqual(
        expect.arrayContaining([{ id: recent.avatar.id }, { id: held.avatar.id }])
      );
      expect(await prisma.mediaEvidence.count()).toBe(2);
      // The held evidence keeps its account record even though it is old.
      expect((await prisma.deletedAccount.findMany({ select: { id: true } })).map((a) => a.id).sort()).toEqual(
        [recent.user.id, held.user.id].sort()
      );

      await purgeDeletedMedia();
      expect(where(expired.avatar)).toEqual({ public: 0, vault: 0 });
      expect(where(held.avatar).vault).toBe(3);
    } finally {
      delete process.env.MEDIA_EVIDENCE_RETENTION_DAYS;
    }
  });

  it("keeps everything for 10 years by default", async () => {
    await deletedAvatar(9 * 365);
    expect(await expireEvidence()).toEqual({ evidence: 0, accounts: 0 });
  });
});

describe("a deleted account's name and email (#415)", () => {
  const DAY = 24 * 60 * 60 * 1000;
  beforeEach(() => void (process.env.MEDIA_EVIDENCE_RETENTION_DAYS = "30"));
  afterEach(() => void delete process.env.MEDIA_EVIDENCE_RETENTION_DAYS);

  /** An account whose final deletion was this long ago: the emptied row stays, and nothing else is kept. */
  async function deletedAccount(daysAgo = 31, name = "gone_415") {
    const user = await makeUser();
    await prisma.user.update({ where: { id: user.id }, data: { username: null, email: null, name: null, deletedAt: new Date() } });
    await prisma.deletedAccount.create({
      data: { id: user.id, username: name, email: `${name}@example.test`, reservesUsername: true, deletedAt: new Date(Date.now() - daysAgo * DAY) },
    });
    return user;
  }

  /** Runs the job, checks the preview said the same, and returns how many names went. */
  async function expireNames() {
    const { accounts: previewed } = await previewExpiry();
    const { accounts } = await expireEvidence();
    expect(previewed).toBe(accounts);
    return accounts;
  }

  async function globalModerator() {
    const admin = await makeUser();
    await makeGlobalModerator(admin);
    return admin;
  }

  it("goes when nothing refers to the account, and not before the period is over", async () => {
    await deletedAccount(31, "old_415");
    await deletedAccount(29, "recent_415");
    // Somebody else's records and hold keep nobody else's name.
    const other = await makeUser();
    await prisma.contentOrigin.create({ data: { action: "SIGN_UP", targetId: other.id, userId: other.id, client: "WEB" } });
    await prisma.legalHold.create({ data: { kind: "USER", targetId: other.id, reason: "x", setById: other.id } });

    expect(await expireNames()).toBe(1);
    expect((await prisma.deletedAccount.findMany()).map((a) => a.username)).toEqual(["recent_415"]);
  });

  it("stays while the account is on hold, is still found by name and email, and goes after the release", async () => {
    const admin = await globalModerator();
    const user = await deletedAccount();
    expectOk(await setRecordLegalHold(admin.id, { kind: "USER", targetId: user.id, hold: true, reason: "Court order 12" }));
    expect(await expireNames()).toBe(0);

    // With records too, the lookup and the file still say whose they are.
    const { id } = await prisma.contentOrigin.create({ data: { action: "SIGN_UP", targetId: user.id, userId: user.id, client: "WEB" } });
    for (const q of ["u/gone_415", "gone_415@example.test"]) {
      const input = { q, reason: "Court order 12" };
      expect(expectOk(await lookUpActivityRecords(admin.id, input)).records).toMatchObject([{ id, username: "gone_415", accountDeleted: true, held: true }]);
      expect(expectOk(await exportActivityRecords(admin.id, input)).csv).toContain(`"${user.id}","gone_415"`);
    }
    await prisma.contentOrigin.deleteMany();

    expectOk(await setRecordLegalHold(admin.id, { kind: "USER", targetId: user.id, hold: false }));
    expect(await expireNames()).toBe(1);
  });

  it.each(["POST", "COMMENT"] as const)("stays for the author of a held %s without activity records, until the release", async (kind) => {
    const admin = await globalModerator();
    const user = await deletedAccount();
    const club = await makeCommunity(admin);
    await join(user, club);
    const post = await makePost(kind === "POST" ? user : admin, club);
    const targetId = kind === "POST" ? post.id : (await makeComment(user, post)).id;
    await prisma.contentOrigin.deleteMany();
    expectOk(await setRecordLegalHold(admin.id, { kind, targetId, hold: true, reason: "Court order 13" }));
    expect(await expireNames()).toBe(0);

    // The post or comment itself stays, and doesn't keep the name.
    expectOk(await setRecordLegalHold(admin.id, { kind, targetId, hold: false }));
    expect(await expireNames()).toBe(1);
  });

  it("stays while an activity record or a sign-in is kept", async () => {
    const user = await deletedAccount();
    const userId = user.id;
    const kept = [
      async () => {
        await prisma.contentOrigin.create({ data: { action: "POST_CREATE", targetId: crypto.randomUUID(), userId, client: "WEB" } });
        return () => prisma.contentOrigin.deleteMany();
      },
      async () => {
        await prisma.webSession.create({ data: { userId, revokedAt: new Date() } });
        return () => prisma.webSession.deleteMany();
      },
      async () => {
        await prisma.mobileSession.create({
          data: { userId, refreshTokenHash: "h", sessionVersion: 0, deviceName: "Pixel 8", platform: "ANDROID", revokedAt: new Date() },
        });
        return () => prisma.mobileSession.deleteMany();
      },
    ];
    for (const keep of kept) {
      const expire = await keep();
      expect(await expireNames()).toBe(0);
      await expire();
    }
    expect(await expireNames()).toBe(1);
  });

  it.each(["deletedAt", "removedAt"] as const)("stays while a message with %s set still has its text, not for a normal message", async (hidden) => {
    const user = await deletedAccount();
    const conversation = await prisma.conversation.create({ data: {} });
    const message = await prisma.message.create({ data: { conversationId: conversation.id, senderId: user.id, body: "x", [hidden]: new Date() } });
    expect(await expireNames()).toBe(0);
    await prisma.message.update({ where: { id: message.id }, data: { body: null } });
    await prisma.message.create({ data: { conversationId: conversation.id, senderId: user.id, body: "Still shown" } });
    expect(await expireNames()).toBe(1);
  });
});

describe("hidden photos expire too (#455)", () => {
  const DAY = 24 * 60 * 60 * 1000;
  beforeEach(() => void (process.env.MEDIA_EVIDENCE_RETENTION_DAYS = "30"));
  afterEach(() => void delete process.env.MEDIA_EVIDENCE_RETENTION_DAYS);

  const row = (photo: Row) => prisma.media.findUnique({ where: { id: photo.id } });
  /** Only the date is set by hand: the trigger leaves it alone when `access` doesn't change. */
  const hiddenSince = (photo: Row, daysAgo: number) =>
    prisma.media.update({ where: { id: photo.id }, data: { restrictedAt: new Date(Date.now() - daysAgo * DAY) } });

  /** A photo whose post its author deleted this long ago, with its files in the vault. */
  async function deletedPhoto(daysAgo: number) {
    const made = await photoPost();
    expectOk(await deletePost(made.author.id, made.post.id));
    await relocateMedia();
    await hiddenSince(made.photo, daysAgo);
    return made;
  }

  async function expireAndPurge() {
    const preview = await previewExpiry();
    const { evidence } = await expireEvidence();
    // The preview has to be right: it is what people decide on.
    expect(preview.hidden + preview.evidence).toBe(evidence);
    await purgeDeletedMedia();
    return evidence;
  }

  it("dates a photo when it is first hidden, and clears the date if it becomes public again", async () => {
    const { community, post, photo } = await photoPost();
    expect((await row(photo))!.restrictedAt).toBeNull();
    const mod = await makeUser();
    await makeModerator(mod, community, { canManagePosts: true });
    expectOk(await removePost(mod.id, post.id, community.id));
    expect(Math.abs((await row(photo))!.restrictedAt!.getTime() - Date.now())).toBeLessThan(60_000);

    const { restrictedAt } = await hiddenSince(photo, 10);
    await prisma.media.update({ where: { id: photo.id }, data: { access: "ADMINS" } });
    expect((await row(photo))!.restrictedAt).toEqual(restrictedAt);

    await prisma.media.update({ where: { id: photo.id }, data: { access: "PUBLIC" } });
    expect((await row(photo))!.restrictedAt).toBeNull();
  });

  it("erases old hidden photos and keeps their post, and leaves recent and public ones alone", async () => {
    const old = await deletedPhoto(31);
    const recent = await deletedPhoto(29);
    const visible = await photoPost();
    await prisma.media.update({ where: { id: visible.photo.id }, data: { uploadedAt: new Date(0), attachedAt: new Date(0) } });

    expect(await previewExpiry()).toMatchObject({ days: 30, hidden: 1, evidence: 0, bytes: 3000, accounts: 0, keptBack: 0 });
    expect(await row(old.photo)).not.toBeNull(); // the preview changed nothing
    expect(await previewExpiry(20)).toMatchObject({ hidden: 2 });

    expect(await expireAndPurge()).toBe(1);
    expect(await row(old.photo)).toBeNull();
    expect(where(old.photo)).toEqual({ public: 0, vault: 0 });
    expect(await prisma.mediaEvidence.count()).toBe(0);
    expect(await prisma.post.findUnique({ where: { id: old.post.id } })).toMatchObject({ isDeleted: true });
    expect(where(recent.photo)).toEqual({ public: 0, vault: 3 });
    expect(where(visible.photo)).toEqual({ public: 3, vault: 0 });
  });

  it("keeps the mod log, and shows moderators no photos once they have expired", async () => {
    const { community, post, photo } = await photoPost();
    const mod = await makeUser();
    await makeModerator(mod, community, { canManagePosts: true });
    expectOk(await removePost(mod.id, post.id, community.id));
    await relocateMedia();
    await hiddenSince(photo, 31);
    const shown = async () => (await getPanelContent(community.id, await getModerationContext(mod.id, community.id))).posts.find((p) => p.id === post.id);
    expect(await shown()).toMatchObject({ mediaCount: 1 });

    expect(await expireAndPurge()).toBe(1);
    expect(await shown()).toMatchObject({ mediaCount: 0 });
    expect(expectOk(await getRemovedPostMedia(mod.id, post.id))).toEqual({ items: [], withheld: 0 });
    expect(await prisma.modLog.count({ where: { targetPostId: post.id, action: "REMOVE_POST" } })).toBe(1);
  });

  it("keeps the first date when the row is deleted another way, without a second full period", async () => {
    const { post, photo } = await deletedPhoto(31);
    await prisma.post.delete({ where: { id: post.id } });
    const evidence = await prisma.mediaEvidence.findUniqueOrThrow({ where: { id: photo.id } });
    expect(Date.now() - evidence.deletedAt.getTime()).toBeGreaterThan(30 * DAY);
    // Its files are in the vault already, so the health check has no delay to report.
    expect(evidence.archivedAt).not.toBeNull();
    expect((await getMediaHealth()).backlog.unarchivedEvidence).toBe(0);
    expect(await expireAndPurge()).toBe(1);
  });

  it("waits for photos whose files aren't in the vault yet", async () => {
    const { photo } = await deletedPhoto(31);
    await prisma.media.update({ where: { id: photo.id }, data: { location: "MEDIA" } });
    expect(await previewExpiry()).toMatchObject({ hidden: 0, keptBack: 1 });
    expect(await expireAndPurge()).toBe(0);
    expect(await row(photo)).not.toBeNull();
  });

  it.each(["USER", "POST", "COMMENT"] as const)("keeps photos under a legal hold on the %s until it is released", async (kind) => {
    const held = await deletedPhoto(31);
    const edited = await deletedPhoto(31);
    const commentId = crypto.randomUUID();
    // The same rule for a photo that is evidence already.
    await prisma.media.delete({ where: { id: edited.photo.id } });
    if (kind === "COMMENT") {
      const comment = await prisma.comment.create({ data: { id: commentId, userId: held.author.id, postId: held.post.id, body: "x" } });
      await prisma.media.update({ where: { id: held.photo.id }, data: { commentId: comment.id, postId: null } });
      await prisma.mediaEvidence.update({ where: { id: edited.photo.id }, data: { commentId } });
    }
    const targets = { USER: [held.author.id, edited.author.id], POST: [held.post.id, edited.post.id], COMMENT: [commentId] }[kind];
    const setBy = await makeUser();
    await prisma.legalHold.createMany({ data: targets.map((targetId) => ({ kind, targetId, reason: "court order", setById: setBy.id })) });

    expect(await previewExpiry()).toMatchObject({ hidden: 0, evidence: 0, keptBack: 2 });
    expect(await expireAndPurge()).toBe(0);
    expect(where(held.photo).vault).toBe(3);

    await prisma.legalHold.updateMany({ data: { releasedAt: new Date() } });
    expect(await expireAndPurge()).toBe(2);
    expect(where(held.photo).vault).toBe(0);
  });

  it("keeps photos of a post with an open report until it is decided", async () => {
    const { author, community, post, photo } = await deletedPhoto(31);
    const reporter = await makeUser();
    const about = { reporterId: reporter.id, reportedUserId: author.id, postId: post.id };
    const report = await prisma.report.create({
      data: { ...about, communityId: community.id, category: "HARASSMENT", status: "RESOLVED", platformStatus: "PENDING" },
    });
    expect(await expireAndPurge()).toBe(0);
    await prisma.report.update({ where: { id: report.id }, data: { status: "PENDING", platformStatus: "DISMISSED" } });
    expect(await expireAndPurge()).toBe(0);

    // Without a community, `status` stays PENDING for ever and means nothing.
    await prisma.report.update({ where: { id: report.id }, data: { communityId: null } });
    expect(await expireAndPurge()).toBe(1);
    expect(where(photo).vault).toBe(0);
  });

  it("keeps a replaced avatar while the profile has an open report, but not the person's post photos", async () => {
    const { author, photo } = await deletedPhoto(31);
    const avatar = await makeImageUpload(author, { purpose: "AVATAR" });
    await prisma.media.update({ where: { id: avatar.id }, data: { attachedAt: new Date() } });
    await prisma.media.delete({ where: { id: avatar.id } });
    await archiveEvidence();
    await prisma.mediaEvidence.update({ where: { id: avatar.id }, data: { deletedAt: new Date(0) } });
    const report = await prisma.report.create({
      data: { reporterId: (await makeUser()).id, reportedUserId: author.id, category: "HARASSMENT", platformStatus: "PENDING" },
    });
    expect(await expireAndPurge()).toBe(1);
    expect(await row(photo)).toBeNull();
    expect(await prisma.mediaEvidence.count({ where: { id: avatar.id } })).toBe(1);

    await prisma.report.update({ where: { id: report.id }, data: { platformStatus: "RESOLVED" } });
    expect(await expireAndPurge()).toBe(1);
  });

  it("keeps a deleted account's record while one of its hidden photos is kept", async () => {
    const { author, post, photo } = await deletedPhoto(31);
    await prisma.contentOrigin.deleteMany(); // they would keep it too (#415)
    await prisma.deletedAccount.create({ data: { id: author.id, username: "gone", deletedAt: new Date(0) } });
    const hold = await prisma.legalHold.create({ data: { kind: "POST", targetId: post.id, reason: "x", setById: author.id } });
    expect(await previewExpiry()).toMatchObject({ accounts: 0 });
    expect(await expireEvidence()).toEqual({ evidence: 0, accounts: 0 });

    // Without the hold, the photo alone keeps it.
    await prisma.legalHold.delete({ where: { id: hold.id } });
    await prisma.media.update({ where: { id: photo.id }, data: { location: "MEDIA" } });
    expect(await previewExpiry()).toMatchObject({ accounts: 0 });
    expect(await expireEvidence()).toEqual({ evidence: 0, accounts: 0 });

    await prisma.media.update({ where: { id: photo.id }, data: { location: "VAULT" } });
    expect(await previewExpiry()).toMatchObject({ hidden: 1, accounts: 1 });
    expect(await expireEvidence()).toEqual({ evidence: 1, accounts: 1 });
  });

  it("goes on after a full batch", async () => {
    const { author, post, photo } = await deletedPhoto(31);
    const { id: _, sourceKey, variants, ...copy } = (await row(photo))!;
    void _;
    await prisma.media.createMany({
      data: Array.from({ length: 500 }, (_, i) => ({ ...copy, variants: variants!, userId: author.id, postId: post.id, sourceKey: `${sourceKey}-${i}` })),
    });
    expect(await expireAndPurge()).toBe(501);
    expect(await prisma.media.count()).toBe(0);
  });

  it("erases nothing with the default of ten years", async () => {
    delete process.env.MEDIA_EVIDENCE_RETENTION_DAYS;
    await deletedPhoto(9 * 365);
    expect(await expireAndPurge()).toBe(0);
  });
});

describe("evidence access (#103)", () => {
  /** A deleted user's avatar, kept as evidence and moved into the vault. */
  async function goneAvatar(username = "gone") {
    const user = await makeUser({ username, email: `${username}@example.test` });
    const avatar = await makeImageUpload(user, { purpose: "AVATAR" });
    expectOk(await applyProfileImages(user.id, { avatarId: avatar.id }));
    await prisma.user.delete({ where: { id: user.id } });
    await archiveEvidence();
    return { user, avatar };
  }

  async function admin() {
    const user = await makeUser({ username: `admin_${Math.random().toString(36).slice(2, 8)}` });
    await makeGlobalModerator(user);
    return user;
  }

  const logOf = (actorId: string) =>
    prisma.evidenceAccessLog.findMany({ where: { actorId }, orderBy: { createdAt: "asc" } });

  it("is only for global moderators", async () => {
    const { user, avatar } = await goneAvatar();
    const outsider = await makeUser();
    expectFail(await findMediaEvidence(outsider.id, { userId: user.id }), "NOT_FOUND");
    expectFail(await openEvidenceFile(outsider.id, avatar.id), "NOT_FOUND");
    expectFail(await setEvidenceLegalHold(outsider.id, { evidenceId: avatar.id, hold: true, reason: "Court order" }), "NOT_FOUND");
    expectFail(await listBlockedFiles(outsider.id), "NOT_FOUND");
    expectFail(await getEvidenceLog(outsider.id), "NOT_FOUND");
    expect(await logOf(outsider.id)).toEqual([]);
  });

  it("finds evidence by what admins know, and logs every search", async () => {
    const { user, avatar } = await goneAvatar();
    const mod = await admin();

    expectFail(await findMediaEvidence(mod.id, {}), "INVALID");
    for (const q of ["gone", "u/GONE", "@gone", "Gone@Example.test", user.id, avatar.id]) {
      const records = expectOk(await findMediaEvidence(mod.id, { q }));
      expect(records.map((r) => r.id), q).toEqual([avatar.id]);
    }
    const [record] = expectOk(await findMediaEvidence(mod.id, { userId: user.id }));
    expect(record).toMatchObject({
      id: avatar.id,
      uploader: { id: user.id, username: "gone", deleted: true },
      legalHold: false,
      hasFile: true,
      blocked: false,
    });
    expect(record).not.toHaveProperty("url");
    expect(record.expiresAt!.getTime() - record.deletedAt.getTime()).toBe(3650 * 24 * 60 * 60 * 1000);
    expect(expectOk(await findMediaEvidence(mod.id, { q: "nobody_here" }))).toEqual([]);

    const log = await logOf(mod.id);
    expect(log.map((l) => l.action)).toEqual(Array(8).fill("SEARCH"));
    expect(log[0]).toMatchObject({ actorUsername: mod.username, targetUserId: user.id, details: { query: "gone", found: 1 } });
    expect(log[7].details).toEqual({ query: "nobody_here", found: 0 });
  });

  it("finds a post's evidence from its link", async () => {
    const author = await makeUser();
    const community = await makeCommunity(author);
    const post = await makePost(author, community, "Holiday photos");
    const photo = await makeImageUpload(author);
    await prisma.media.update({ where: { id: photo.id }, data: { postId: post.id, attachedAt: new Date() } });
    await prisma.media.delete({ where: { id: photo.id } });
    const mod = await admin();

    const link = `https://aresocial.test/communities/${community.name}/comments/${post.id}/holiday-photos`;
    const [record] = expectOk(await findMediaEvidence(mod.id, { q: link }));
    expect(record).toMatchObject({ id: photo.id, postId: post.id, post: { title: "Holiday photos" } });
    expect(record.post!.path).toContain(post.id);
    expect((await logOf(mod.id))[0]).toMatchObject({ targetPostId: post.id });

    // A photo from a comment opens that comment (#419).
    const commentId = crypto.randomUUID();
    await prisma.mediaEvidence.updateMany({ where: { id: photo.id }, data: { commentId } });
    const [again] = expectOk(await findMediaEvidence(mod.id, { q: `${link}?comment=${commentId}` }));
    expect(again.post!.path).toMatch(new RegExp(`${post.id}/.+\\?comment=${commentId}$`));
  });

  it("opens a file only on request, logging it first", async () => {
    const { user, avatar } = await goneAvatar();
    const mod = await admin();
    expectOk(await findMediaEvidence(mod.id, { userId: user.id }));
    expect((await logOf(mod.id)).map((l) => l.action)).toEqual(["SEARCH"]);

    const opened = expectOk(await openEvidenceFile(mod.id, avatar.id));
    expect(opened.url).toBe(`https://s3.test/vault/avatars/${avatar.id}/md.webp?signed`);
    expect(opened.expiresInSeconds).toBe(300);
    expect((await logOf(mod.id))[1]).toMatchObject({ action: "VIEW_FILE", evidenceId: avatar.id, targetUserId: user.id });

    expectFail(await openEvidenceFile(mod.id, "not-a-uuid"), "NOT_FOUND");
    expect(await logOf(mod.id)).toHaveLength(2);
  });

  it("puts evidence on legal hold with a reason and logs the change", async () => {
    const { user, avatar } = await goneAvatar();
    const mod = await admin();

    expectFail(await setEvidenceLegalHold(mod.id, { evidenceId: avatar.id, hold: true }), "INVALID");
    expectOk(await setEvidenceLegalHold(mod.id, { evidenceId: avatar.id, hold: true, reason: "Court order 2026/123" }));
    const [held] = expectOk(await findMediaEvidence(mod.id, { userId: user.id }));
    expect(held).toMatchObject({ legalHold: true, legalHoldReason: "Court order 2026/123", expiresAt: null });
    expectOk(await setEvidenceLegalHold(mod.id, { evidenceId: avatar.id, hold: false }));

    const log = await logOf(mod.id);
    expect(log.map((l) => l.action)).toEqual(["LEGAL_HOLD", "SEARCH", "LEGAL_HOLD_RELEASE"]);
    expect(log[0]).toMatchObject({ evidenceId: avatar.id, details: { reason: "Court order 2026/123" } });
    expect(log[2].details).toEqual({ previousReason: "Court order 2026/123" });
  });

  it("logs blocking and unblocking, and lists blocked files", async () => {
    const mod = await admin();
    const hash = "cd".repeat(32);
    expectOk(await blockMediaHash(mod.id, { sha256: hash, reason: "Known abusive image" }));
    expect(expectOk(await listBlockedFiles(mod.id))).toEqual([
      expect.objectContaining({ sha256: hash, reason: "Known abusive image", blockedBy: mod.username }),
    ]);
    expectOk(await unblockMediaHash(mod.id, hash));
    expectFail(await unblockMediaHash(mod.id, hash), "NOT_FOUND");

    const log = await logOf(mod.id);
    expect(log.map((l) => l.action)).toEqual(["BLOCK_FILE", "UNBLOCK_FILE"]);
    expect(log[0]).toMatchObject({ sha256: hash, details: { reason: "Known abusive image", hidden: 0 } });
  });

  it("shows the log newest first, filtered and in pages", async () => {
    const one = await admin();
    const two = await admin();
    for (let i = 0; i < 3; i++) expectOk(await findMediaEvidence(one.id, { q: `nobody_${i}` }));
    expectOk(await blockMediaHash(two.id, { sha256: "ef".repeat(32), reason: "Spam image" }));

    const page = expectOk(await getEvidenceLog(one.id, { actorId: one.id }));
    expect(page.entries.map((e) => e.details?.query)).toEqual(["nobody_2", "nobody_1", "nobody_0"]);
    expect(page.actors).toEqual(expect.arrayContaining([{ id: one.id, username: one.username }, { id: two.id, username: two.username }]));
    const blocks = expectOk(await getEvidenceLog(one.id, { actorId: two.id, action: "BLOCK_FILE" }));
    expect(blocks.entries).toHaveLength(1);
    expect(blocks.nextCursor).toBeNull();
    expectFail(await getEvidenceLog(one.id, { action: "DELETE" }), "INVALID");
  });

  it("can't be changed or emptied, even directly in the database", async () => {
    const mod = await admin();
    expectOk(await findMediaEvidence(mod.id, { q: "nobody" }));
    const [entry] = await logOf(mod.id);
    await expect(prisma.evidenceAccessLog.update({ where: { id: entry.id }, data: { actorUsername: "someone" } })).rejects.toThrow();
    await expect(prisma.evidenceAccessLog.delete({ where: { id: entry.id } })).rejects.toThrow();
    await expect(prisma.$executeRawUnsafe(`TRUNCATE "EvidenceAccessLog"`)).rejects.toThrow(/append-only/);
    // Deleting the moderator's account leaves the entry, name included.
    await prisma.user.delete({ where: { id: mod.id } });
    expect(await logOf(mod.id)).toEqual([expect.objectContaining({ id: entry.id, actorUsername: mod.username })]);
  });
});

describe("purgeDeletedMedia", () => {
  it("keeps the queue when storage fails, so the next run retries", async () => {
    const user = await makeUser();
    const gone = await makeImageUpload(user);
    storeObjectsOf(gone);
    await prisma.media.delete({ where: { id: gone.id } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (let i = 0; i < 2; i++) vi.mocked(tryDeleteObjects).mockRejectedValueOnce(new Error("store down"));

    await expect(purgeDeletedMedia()).rejects.toThrow("store down");
    expect((await queued()).length).toBe(4);
    expect(await purgeDeletedMedia()).toEqual({ purged: 4, failed: 0 });
    expect(await queued()).toEqual([]);
    expect(where(gone)).toEqual({ public: 0, vault: 0 });
  });

  it("keeps only the files the store didn't delete, and gets past a full batch of them (#476)", async () => {
    const stuck = Array.from({ length: 1000 }, (_, i) => `posts/stuck-${i}/sm.webp`);
    stuck.forEach((key) => store.stuck.add(key));
    await prisma.mediaDeletion.createMany({ data: stuck.map((key) => ({ bucket: "MEDIA" as const, key })) });
    await prisma.mediaDeletion.create({ data: { bucket: "MEDIA", key: "posts/fine/sm.webp" } });

    expect(await purgeDeletedMedia()).toEqual({ purged: 1, failed: 1000 });
    expect(await queued()).not.toContain("MEDIA:posts/fine/sm.webp");
    store.stuck.clear();
    expect(await purgeDeletedMedia()).toEqual({ purged: 1000, failed: 0 });
  });

  it("still empties the other buckets when one fails (#476)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await prisma.mediaDeletion.createMany({
      data: [{ bucket: "MEDIA", key: "posts/a/sm.webp" }, { bucket: "VAULT", key: "posts/b/sm.webp" }],
    });
    vi.mocked(tryDeleteObjects).mockRejectedValueOnce(new Error("NoSuchBucket"));
    await expect(purgeDeletedMedia()).rejects.toThrow("NoSuchBucket");
    expect(await queued()).toEqual(["MEDIA:posts/a/sm.webp"]);
  });
});

describe("a file the storage can't move (#476)", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));

  const breakFile = (m: Row) => store.stuck.add(renditionKeys(m)[0]);
  const hidden = async (user: { id: string }) => {
    const photo = await makeImageUpload(user);
    storeObjectsOf(photo, { withSource: false });
    return prisma.media.update({ where: { id: photo.id }, data: { access: "ADMINS", attachedAt: new Date() } });
  };
  const mediaOf = (m: Row) => prisma.media.findUniqueOrThrow({ where: { id: m.id } });
  const evidenceOf = (m: Row) => prisma.mediaEvidence.findUniqueOrThrow({ where: { id: m.id } });

  it("doesn't hold up the other removed photos, shows in the health check, and recovers", async () => {
    const user = await makeUser();
    const bad = await hidden(user);
    const good = await hidden(user);
    breakFile(bad);

    expect(await relocateMedia()).toEqual({ moved: 1, failed: 1 });
    expect(where(good)).toEqual({ public: 0, vault: 3 });
    expect(await mediaOf(bad)).toMatchObject({ location: "MEDIA", moveFailedAt: expect.any(Date) });
    expect(await getMediaHealth()).toMatchObject({ healthy: false, backlog: { failedMoves: 1, hiddenInPublicBucket: 1 } });

    store.stuck.clear();
    expect(await relocateMedia()).toEqual({ moved: 1, failed: 0 });
    expect(await mediaOf(bad)).toMatchObject({ location: "VAULT", moveFailedAt: null });
    expect(await getMediaHealth()).toMatchObject({ healthy: true, backlog: { failedMoves: 0 } });
  });

  it("goes last on the next run, so a full batch of them doesn't block a new one", async () => {
    const user = await makeUser();
    for (let i = 0; i < 101; i++) breakFile(await hidden(user));
    expect(await relocateMedia()).toEqual({ moved: 0, failed: 100 });
    // The newest upload, so by age alone it would come last.
    const fresh = await hidden(user);
    expect(await relocateMedia()).toEqual({ moved: 1, failed: 99 });
    expect(where(fresh)).toEqual({ public: 0, vault: 3 });
    // Every failing one has had a turn.
    expect(await prisma.media.count({ where: { userId: user.id, moveFailedAt: null, location: "MEDIA" } })).toBe(0);
  });

  it("stops early when the storage doesn't answer", async () => {
    const user = await makeUser();
    for (let i = 0; i < 8; i++) breakFile(await hidden(user));
    vi.mocked(pingStorage).mockResolvedValueOnce(false);
    expect(await relocateMedia()).toEqual({ moved: 0, failed: 5 });
  });

  it("doesn't hold up other evidence or the delete queue", async () => {
    const user = await makeUser();
    const bad = await hidden(user);
    const good = await hidden(user);
    await prisma.media.deleteMany({ where: { id: { in: [bad.id, good.id] } } });
    breakFile(bad);

    expect(await archiveAndPurge()).toEqual({ archived: { moved: 1, failed: 1 }, purged: { purged: 2, failed: 0 } });
    expect(await evidenceOf(good)).toMatchObject({ location: "VAULT", archivedAt: expect.any(Date) });
    expect(await evidenceOf(bad)).toMatchObject({ location: "MEDIA", archivedAt: null, moveFailedAt: expect.any(Date) });
    expect((await getMediaHealth()).backlog.failedMoves).toBe(1);

    store.stuck.clear();
    expect(await archiveEvidence()).toEqual({ moved: 1, failed: 0 });
    expect(await evidenceOf(bad)).toMatchObject({ location: "VAULT", moveFailedAt: null });
  });

  it("empties the delete queue even when archiving stops with an error", async () => {
    await prisma.mediaDeletion.create({ data: { bucket: "MEDIA", key: "posts/a/sm.webp" } });
    vi.spyOn(prisma.mediaEvidence, "findMany").mockRejectedValueOnce(new Error("archive failed"));
    await expect(archiveAndPurge()).rejects.toThrow("archive failed");
    expect(await queued()).toEqual([]);
  });
});

describe("reconcileMediaStorage", () => {
  it("deletes old objects with no owner and nothing else", async () => {
    const user = await makeUser();
    const live = await makeImageUpload(user);
    const orphan = await makeImageUpload(user);
    const youngOrphan = await makeImageUpload(user);
    for (const m of [live, orphan, youngOrphan]) storeObjectsOf(m);
    store.renditions.set("unrelated/readme.txt", { body: Buffer.from("x"), type: "text/plain" });
    // Evidence in the vault has no Media row but must stay.
    const kept = await makeImageUpload(user, { purpose: "AVATAR" });
    expectOk(await applyProfileImages(user.id, { avatarId: kept.id }));
    storeObjectsOf(kept, { withSource: false });
    await prisma.media.delete({ where: { id: kept.id } });
    await archiveEvidence();
    // A vault object with neither a row nor evidence.
    store.vault.set(`posts/${crypto.randomUUID()}/md.webp`, { body: Buffer.from("x"), type: "image/webp" });

    const old = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    for (const key of [...store.uploads.keys(), ...store.renditions.keys(), ...store.vault.keys()]) {
      if (!key.includes(youngOrphan.id)) store.modified.set(key, old);
    }
    // Bypass the trigger's queue, as a crash or manual edit would.
    await prisma.media.deleteMany({ where: { id: { in: [orphan.id, youngOrphan.id] } } });
    await prisma.mediaDeletion.deleteMany();

    const result = await reconcileMediaStorage();

    expect(result).toMatchObject({ deleted: 5, failed: 0, leftInPublic: 0 });
    const left = [...store.uploads.keys(), ...store.renditions.keys(), ...store.vault.keys()];
    expect(left.some((k) => k.includes(orphan.id))).toBe(false);
    expect(left.filter((k) => k.includes(live.id))).toHaveLength(4);
    expect(left.filter((k) => k.includes(youngOrphan.id))).toHaveLength(4);
    expect(left.filter((k) => k.includes(kept.id))).toHaveLength(3);
    expect(left).toContain("unrelated/readme.txt");
    expect(store.vault.size).toBe(3);
  });

  const OLD = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const age = (m: Row) => renditionKeys(m).forEach((key) => store.modified.set(key, OLD));

  it("finds hidden photos and evidence left in the public bucket, and moves them (#476)", async () => {
    const user = await makeUser();
    const inVault = { access: "ADMINS", location: "VAULT", attachedAt: new Date() } as const;
    const photo = await makeImageUpload(user);
    const evidence = await makeImageUpload(user);
    // Only the public copy exists: it must not be deleted before the vault has one.
    for (const m of [photo, evidence]) {
      storeObjectsOf(m, { withSource: false });
      age(m);
      await prisma.media.update({ where: { id: m.id }, data: inVault });
    }
    await prisma.media.delete({ where: { id: evidence.id } });
    await prisma.mediaEvidence.update({ where: { id: evidence.id }, data: { archivedAt: new Date() } });

    expect(await reconcileMediaStorage()).toMatchObject({ deleted: 0, leftInPublic: 2 });
    await relocateMedia();
    await archiveEvidence();
    for (const m of [photo, evidence]) expect(where(m)).toEqual({ public: 0, vault: 3 });
    expect(await prisma.media.findUniqueOrThrow({ where: { id: photo.id } })).toMatchObject({ location: "VAULT" });
    expect(await reconcileMediaStorage()).toMatchObject({ deleted: 0, leftInPublic: 0 });
  });

  it("carries on when files can't be deleted (#476)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const keyOf = () => `posts/${crypto.randomUUID()}/md.webp`;
    const [stuck, fine, vault] = [keyOf(), keyOf(), keyOf()];
    for (const key of [stuck, fine]) store.renditions.set(key, { body: Buffer.from("x"), type: "image/webp" });
    store.vault.set(vault, { body: Buffer.from("x"), type: "image/webp" });
    for (const key of [stuck, fine, vault]) store.modified.set(key, OLD);
    store.stuck.add(stuck);

    expect(await reconcileMediaStorage()).toMatchObject({ deleted: 2, failed: 1 });
    expect([...store.renditions.keys(), ...store.vault.keys()]).toEqual([stuck]);
  });
});

describe("upload quotas (#102)", () => {
  const QUOTA_VARS = ["MEDIA_USER_STORAGE_MB", "MEDIA_USER_DAILY_UPLOAD_MB", "MEDIA_USER_DAILY_UPLOADS"];
  afterEach(() => QUOTA_VARS.forEach((name) => delete process.env[name]));
  const ticket = (userId: string, size = 1000) => createUpload(userId, { purpose: "POST_IMAGE", mimeType: "image/png", size });

  it("counts stored renditions and uploads in progress toward the storage limit", async () => {
    const user = await makeUser();
    process.env.MEDIA_USER_STORAGE_MB = String(10_000 / (1024 * 1024)); // 10,000 bytes
    await makeImageUpload(user); // 3,000 stored
    await makeImageUpload(user, { status: "PENDING" }); // 1,000 declared

    expectOk(await ticket(user.id, 6000)); // exactly 10,000
    expect(await ticket(user.id, 1)).toMatchObject({ ok: false, code: "CONFLICT", error: expect.stringMatching(/storage/) });
    // Other users have their own quota.
    expectOk(await ticket((await makeUser()).id, 6000));
  });

  it("frees the space of a deleted or removed post at once (#455)", async () => {
    process.env.MEDIA_USER_STORAGE_MB = String(3000 / (1024 * 1024)); // exactly one photo
    const own = await photoPost();
    expectFail(await ticket(own.author.id), "CONFLICT");
    expectOk(await deletePost(own.author.id, own.post.id));
    expectOk(await ticket(own.author.id, 3000));

    const removed = await photoPost();
    const mod = await makeUser();
    await makeModerator(mod, removed.community, { canManagePosts: true });
    expectFail(await ticket(removed.author.id), "CONFLICT");
    expectOk(await removePost(mod.id, removed.post.id, removed.community.id));
    expectOk(await ticket(removed.author.id, 3000));
  });

  it("counts a day's uploads that were removed again", async () => {
    const { author, post, photo } = await photoPost(); // 1,000 bytes uploaded
    expectOk(await updatePost(author.id, post.id, { title: "No photo", body: "text", media: null }));
    expect(await prisma.media.count({ where: { id: photo.id } })).toBe(0);
    process.env.MEDIA_USER_DAILY_UPLOAD_MB = String(1500 / (1024 * 1024));
    expectFail(await ticket(author.id, 501), "CONFLICT");
    expectOk(await ticket(author.id, 500));

    process.env.MEDIA_USER_DAILY_UPLOAD_MB = "500";
    process.env.MEDIA_USER_DAILY_UPLOADS = "2";
    expectFail(await ticket(author.id), "CONFLICT");
    // An image of a link preview isn't an upload.
    await prisma.mediaEvidence.updateMany({ data: { purpose: "LINK_PREVIEW" } });
    expectOk(await ticket(author.id));
  });

  it("limits uploads per day by count and by size", async () => {
    const user = await makeUser();
    process.env.MEDIA_USER_DAILY_UPLOADS = "2";
    expectOk(await ticket(user.id));
    expectOk(await ticket(user.id));
    expect(await ticket(user.id)).toMatchObject({ ok: false, code: "CONFLICT", error: expect.stringMatching(/today's upload limit/) });

    // Uploads older than a day don't count.
    await prisma.media.updateMany({ where: { userId: user.id }, data: { uploadedAt: new Date(Date.now() - 25 * 3600 * 1000) } });
    expectOk(await ticket(user.id));

    const other = await makeUser();
    process.env.MEDIA_USER_DAILY_UPLOADS = "300";
    process.env.MEDIA_USER_DAILY_UPLOAD_MB = String(5000 / (1024 * 1024));
    expectOk(await ticket(other.id, 5000));
    expectFail(await ticket(other.id, 1), "CONFLICT");
  });

  it("records the renditions' size when processing", async () => {
    const user = await makeUser();
    const { ticket: t } = await uploadThrough(user.id, await jpeg(1600, 900));
    await processMedia(t.id);
    const media = await prisma.media.findUniqueOrThrow({ where: { id: t.id } });
    const total = Object.values(media.variants as Record<string, { bytes: number }>).reduce((sum, v) => sum + v.bytes, 0);
    expect(media.storedBytes).toBe(total);
    expect(total).toBeGreaterThan(0);
  });
});

describe("blocked files (#102)", () => {
  it("refuses a blocked file in the worker and lets it through once unblocked", async () => {
    const admin = await makeUser();
    await makeGlobalModerator(admin);
    const user = await makeUser();
    const file = await jpeg(800, 600);

    expectOk(await blockMediaHash(admin.id, { sha256: sha256Of(file).toUpperCase(), reason: "Known abusive image" }));
    const { ticket: t, row } = await uploadThrough(user.id, file);
    expect(await processMedia(t.id)).toBe("rejected");
    expect(await prisma.media.findUniqueOrThrow({ where: { id: t.id } })).toMatchObject({
      status: "FAILED",
      failureReason: "This file was blocked by our security checks.",
    });
    expect(store.uploads.has(row.sourceKey)).toBe(false);
    expect(store.renditions.size).toBe(0);

    expectOk(await unblockMediaHash(admin.id, sha256Of(file)));
    const again = await uploadThrough(user.id, file);
    expect(await processMedia(again.ticket.id)).toBe("ready");
  });

  it("blocks from an evidence record and hides copies already posted", async () => {
    const admin = await makeUser();
    await makeGlobalModerator(admin);
    const author = await makeUser();
    const community = await makeCommunity(author);
    const hash = "ab".repeat(32);
    const evidence = await makeImageUpload(author);
    const post = await makePost(author, community);
    await prisma.media.update({ where: { id: evidence.id }, data: { sha256: hash, postId: post.id, attachedAt: new Date() } });
    await prisma.media.delete({ where: { id: evidence.id } }); // the trigger keeps it as evidence
    const copy = await makeImageUpload(author);
    const other = await makeImageUpload(author);
    await prisma.media.update({ where: { id: copy.id }, data: { sha256: hash } });

    const result = expectOk(await blockMediaHash(admin.id, { evidenceId: evidence.id, reason: "Doxxing" }));
    expect(result).toEqual({ sha256: hash, hidden: 1 });
    expect((await prisma.media.findUniqueOrThrow({ where: { id: copy.id } })).access).toBe("ADMINS");
    expect((await prisma.media.findUniqueOrThrow({ where: { id: other.id } })).access).toBe("PUBLIC");
    expect(await prisma.blockedMediaHash.findUniqueOrThrow({ where: { sha256: hash } })).toMatchObject({
      reason: "Doxxing",
      blockedById: admin.id,
    });
    expect(enqueueRelocate).toHaveBeenCalled();
  });

  it("is only for global moderators and needs a reason", async () => {
    const user = await makeUser();
    const admin = await makeUser();
    await makeGlobalModerator(admin);
    expectFail(await blockMediaHash(user.id, { sha256: "ab".repeat(32), reason: "Because" }), "NOT_FOUND");
    expectFail(await unblockMediaHash(user.id, "ab".repeat(32)), "NOT_FOUND");
    expectFail(await blockMediaHash(admin.id, { sha256: "ab".repeat(32), reason: "" }), "INVALID");
    expectFail(await blockMediaHash(admin.id, { sha256: "not-a-hash", reason: "Because" }), "INVALID");
    expect(await prisma.blockedMediaHash.count()).toBe(0);
  });
});

describe("getMediaHealth (#102)", () => {
  beforeEach(() => Object.assign(fakeQueue, { workers: [{}], waiting: [], failed: 0, exports: { workers: [{}], waiting: 0, failed: 0 }, pushes: { workers: [{}], waiting: [], failed: 0 }, emails: { workers: [{}], waiting: [], delayed: 0, failed: [] } }));

  it("is healthy when workers keep up", async () => {
    await makeImageUpload(await makeUser());
    expect(await getMediaHealth()).toMatchObject({ healthy: true, problems: [], queue: { workers: 1 }, storage: { reachable: true } });
  });

  it("accepts exports that wait their turn, but not a missing export worker (#390)", async () => {
    fakeQueue.exports.waiting = 20;
    expect(await getMediaHealth()).toMatchObject({ healthy: true, exports: { workers: 1, waiting: 20 } });
    fakeQueue.exports.workers = [];
    expect((await getMediaHealth()).problems).toEqual(["No export worker is connected."]);
  });

  it("counts failed exports with the other failed jobs (#390)", async () => {
    Object.assign(fakeQueue, { failed: 30 });
    fakeQueue.exports.failed = 21;
    expect((await getMediaHealth()).problems).toEqual(["51 jobs failed recently."]);
  });

  it("reports a missing push worker and a push run that waits too long, but not failed runs (#391)", async () => {
    const now = new Date();
    const minutesAgo = (n: number) => now.getTime() - n * 60 * 1000;
    fakeQueue.pushes.failed = 500;
    // Receipts wait 15 minutes on purpose.
    fakeQueue.pushes.waiting = [{ timestamp: minutesAgo(16), opts: { delay: 15 * 60 * 1000 } }];
    expect(await getMediaHealth(now)).toMatchObject({ healthy: true, pushes: { workers: 1, waiting: 1, failed: 500, oldestWaitingMs: 60_000 } });
    fakeQueue.pushes = { workers: [], waiting: [{ timestamp: minutesAgo(6), opts: {} }], failed: 0 };
    expect((await getMediaHealth(now)).problems).toEqual(["No push worker is connected.", "A push run has waited 6 minutes."]);
  });

  it("reports a missing email worker, an email that waits too long and many recent failures, but not held ones (#452)", async () => {
    const now = new Date();
    const minutesAgo = (n: number) => now.getTime() - n * 60 * 1000;
    const failed = (count: number, minutes: number) => Array.from({ length: count }, () => ({ finishedOn: minutesAgo(minutes) }));
    fakeQueue.emails = {
      workers: [{}],
      // Held back since yesterday, and free to go for a minute.
      waiting: [{ timestamp: minutesAgo(900), attemptsMade: 0, data: { heldUntil: minutesAgo(1) } }],
      delayed: 40,
      failed: [...failed(9, 30), ...failed(50, 90)],
    };
    expect(await getMediaHealth(now)).toMatchObject({
      healthy: true,
      emails: { workers: 1, waiting: 1, delayed: 40, failed: 59, oldestWaitingMs: 60_000 },
    });
    fakeQueue.emails = { workers: [], waiting: [{ timestamp: minutesAgo(6), attemptsMade: 0, data: {} }], delayed: 0, failed: failed(10, 30) };
    expect((await getMediaHealth(now)).problems).toEqual([
      "No email worker is connected.",
      "An email has waited 6 minutes.",
      "10 or more emails couldn't be sent within the last hour.",
    ]);
  });

  it("reports storage that doesn't answer (#450)", async () => {
    vi.mocked(pingStorage).mockResolvedValueOnce(false);
    expect(await getMediaHealth()).toMatchObject({
      healthy: false,
      problems: ["Media storage isn't answering."],
      storage: { reachable: false },
    });
  });

  it("reports missing workers, a waiting backlog, failures and stuck work", async () => {
    const now = new Date();
    const hourAgo = new Date(now.getTime() - 3600 * 1000);
    Object.assign(fakeQueue, { workers: [], waiting: [{ timestamp: now.getTime() - 10 * 60 * 1000 }], failed: 51 });
    const user = await makeUser();
    const stuck = await makeImageUpload(user, { status: "PROCESSING" });
    await prisma.media.update({ where: { id: stuck.id }, data: { uploadedAt: hourAgo } });
    const hidden = await makeImageUpload(user);
    await prisma.media.update({ where: { id: hidden.id }, data: { access: "ADMINS" } });
    await prisma.mediaDeletion.create({ data: { bucket: "MEDIA", key: "posts/x/sm.webp", createdAt: hourAgo } });

    const health = await getMediaHealth(now);
    expect(health.healthy).toBe(false);
    expect(health.problems).toEqual([
      "No media worker is connected.",
      "A job has waited 10 minutes.",
      "51 jobs failed recently.",
      "1 uploads are stuck processing.",
      "1 objects are overdue for deletion.",
      "1 hidden media items are still in the public bucket.",
    ]);
  });
});

/**
 * A stand-in clamd (#102): answers PING with PONG, and INSTREAM with
 * `reply` once the stream's zero-length end chunk arrives.
 */
async function fakeClamd(reply: string): Promise<{ port: number; close: () => Promise<void> }> {
  const server = net.createServer((socket) => {
    let got = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      got = Buffer.concat([got, chunk]);
      if (got.toString("latin1").startsWith("zPING\0")) socket.end("PONG\0");
      else if (got.length > 13 && got.subarray(-4).equals(Buffer.alloc(4))) socket.end(`stream: ${reply}\0`);
    });
    socket.on("error", () => {});
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as net.AddressInfo;
  return { port, close: () => new Promise((resolve) => server.close(() => resolve())) };
}

describe("antivirus (#102)", () => {
  let clamd: Awaited<ReturnType<typeof fakeClamd>> | null = null;
  beforeEach(() => Object.assign(fakeQueue, { workers: [{}], waiting: [], failed: 0, exports: { workers: [{}], waiting: 0, failed: 0 }, pushes: { workers: [{}], waiting: [], failed: 0 }, emails: { workers: [{}], waiting: [], delayed: 0, failed: [] } }));
  afterEach(async () => {
    delete process.env.CLAMAV_HOST;
    delete process.env.CLAMAV_PORT;
    await clamd?.close();
    clamd = null;
  });
  const useClamd = async (reply: string) => {
    clamd = await fakeClamd(reply);
    Object.assign(process.env, { CLAMAV_HOST: "127.0.0.1", CLAMAV_PORT: String(clamd.port) });
  };

  it("rejects an infected upload and alerts each global moderator once per uploader", async () => {
    await useClamd("Eicar-Test-Signature FOUND");
    const [mod, otherMod, uploader] = [await makeUser(), await makeUser(), await makeUser()];
    await makeGlobalModerator(mod);
    await makeGlobalModerator(otherMod);

    const first = await uploadThrough(uploader.id, await jpeg(400, 300));
    expect(await processMedia(first.ticket.id)).toBe("rejected");
    expect(await prisma.media.findUniqueOrThrow({ where: { id: first.ticket.id } })).toMatchObject({
      status: "FAILED",
      failureReason: "This file was blocked by our security checks.",
    });
    const second = await uploadThrough(uploader.id, await jpeg(500, 300));
    expect(await processMedia(second.ticket.id)).toBe("rejected");

    const alerts = await prisma.notification.findMany({ where: { type: "MALWARE_BLOCKED" } });
    expect(alerts.map((a) => a.userId).sort()).toEqual([mod.id, otherMod.id].sort());
    expect(alerts.every((a) => a.actorId === uploader.id && a.note === "Eicar-Test-Signature")).toBe(true);

    const [shown] = await listNotifications(mod.id);
    expect(shown).toMatchObject({ type: "MALWARE_BLOCKED", note: "Eicar-Test-Signature", href: `/u/${uploader.username}` });
    expect(await prisma.notification.count({ where: { userId: uploader.id } })).toBe(0);
  });

  it("lets a clean file through", async () => {
    await useClamd("OK");
    const user = await makeUser();
    const { ticket } = await uploadThrough(user.id, await jpeg(400, 300));
    expect(await processMedia(ticket.id)).toBe("ready");
    expect(await prisma.notification.count({ where: { type: "MALWARE_BLOCKED" } })).toBe(0);
  });

  it("is reported by the health check when the scanner doesn't answer", async () => {
    await useClamd("OK");
    expect(await getMediaHealth()).toMatchObject({ healthy: true, antivirus: { reachable: true } });

    await clamd!.close();
    clamd = null;
    const health = await getMediaHealth();
    expect(health).toMatchObject({ healthy: false, antivirus: { reachable: false } });
    expect(health.problems).toContain("The antivirus scanner (ClamAV) isn't answering.");
  });

  it("is left out of the health check without CLAMAV_HOST", async () => {
    expect(await getMediaHealth()).toMatchObject({ antivirus: null });
  });
});
