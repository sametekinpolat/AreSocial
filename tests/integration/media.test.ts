import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { applyProfileImages, cleanupMedia, completeUpload, createUpload, getUploadStatuses } from "@/lib/services/media";
import { processMedia } from "@/lib/media/processor";
import { MAX_IN_FLIGHT_UPLOADS } from "@/lib/media/config";
import { expectFail, expectOk, makeImageUpload, makeUser } from "./factories";

/**
 * The upload pipeline against a real database, with object storage and the
 * queue replaced by in-memory fakes. Image processing is real (sharp).
 */

const store = vi.hoisted(() => ({
  uploads: new Map<string, Buffer>(),
  renditions: new Map<string, { body: Buffer; type: string }>(),
}));

vi.mock("@/lib/media/storage", () => ({
  SourceTooLargeError: class extends Error {},
  presignUpload: vi.fn(async (key: string, contentType: string) => ({
    url: `https://s3.test/uploads/${key}?signed`,
    headers: { "Content-Type": contentType },
    expiresIn: 300,
  })),
  headUpload: vi.fn(async (key: string) => (store.uploads.has(key) ? { size: store.uploads.get(key)!.byteLength } : null)),
  readUpload: vi.fn(async (key: string) => store.uploads.get(key) ?? null),
  putRendition: vi.fn(async (key: string, body: Buffer, type: string) => void store.renditions.set(key, { body, type })),
  deleteUploads: vi.fn(async (keys: string[]) => keys.forEach((k) => store.uploads.delete(k))),
  deleteRenditions: vi.fn(async (keys: string[]) => keys.forEach((k) => store.renditions.delete(k))),
}));

const enqueue = vi.hoisted(() => vi.fn(async (mediaId: string) => void mediaId));
vi.mock("@/lib/media/queue", () => ({ enqueueProcessMedia: enqueue }));

beforeEach(() => {
  store.uploads.clear();
  store.renditions.clear();
  Object.assign(process.env, {
    S3_ACCESS_KEY_ID: "test",
    S3_SECRET_ACCESS_KEY: "test",
    S3_UPLOAD_BUCKET: "uploads",
    S3_MEDIA_BUCKET: "media",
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

  it("refuses unsupported types, oversized files and video for now", async () => {
    const user = await makeUser();
    expectFail(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/svg+xml", size: 10 }), "INVALID");
    expectFail(await createUpload(user.id, { purpose: "AVATAR", mimeType: "image/gif", size: 10 }), "INVALID");
    expectFail(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/png", size: 16 * 1024 * 1024 }), "INVALID");
    expectFail(await createUpload(user.id, { purpose: "POST_VIDEO", mimeType: "video/mp4", size: 10 }), "INVALID");
    expectFail(await createUpload(user.id, { purpose: "EVERYTHING", mimeType: "image/png", size: 10 }), "INVALID");
    expect(await prisma.media.count()).toBe(0);
  });

  it("caps how many uploads a user can have in flight", async () => {
    const user = await makeUser();
    for (let i = 0; i < MAX_IN_FLIGHT_UPLOADS; i++) await makeImageUpload(user, { status: "PENDING" });
    expectFail(await createUpload(user.id, { purpose: "POST_IMAGE", mimeType: "image/png", size: 10 }), "CONFLICT");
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
