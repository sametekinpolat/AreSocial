import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { fetchLinkPreview } from "@/lib/media/link-preview-fetcher";
import { pruneUnusedLinkPreviews } from "@/lib/media/link-preview-store";
import { archiveEvidence } from "@/lib/services/media";
import { removeLinkPreviewImage, setPostLinkPreviewHidden } from "@/lib/services/moderation";
import { createPost, getPost, updatePost } from "@/lib/services/posts";
import { expectFail, expectOk, join, makeCommunity, makeGlobalModerator, makeModerator, makeUser, NO_PERMISSIONS } from "./factories";

/** Link preview moderation (#104): hiding one post's preview, and removing an image from every post. */

process.env.MEDIA_PUBLIC_BASE_URL = "https://media.test";

const moved = vi.hoisted(() => [] as { keys: string[]; from: string; to: string }[]);
vi.mock("@/lib/media/storage", () => ({
  putRendition: vi.fn(async () => {}),
  deleteRenditions: vi.fn(async () => {}),
  moveObjects: vi.fn(async (keys: string[], from: string, to: string) => {
    moved.push({ keys, from, to });
    return [];
  }),
}));
vi.mock("@/lib/media/queue", () => ({
  enqueueLinkPreview: vi.fn(async () => {}),
  enqueueProcessMedia: vi.fn(async () => {}),
  enqueueRelocateMedia: vi.fn(async () => {}),
}));
vi.mock("@/lib/media/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/config")>()),
  isMediaConfigured: () => true,
}));

const image = (id: string) => ({
  sm: { key: `links/${id}/v1/sm.webp`, width: 320, height: 180, bytes: 1, mime: "image/webp" },
  md: { key: `links/${id}/v1/md.webp`, width: 640, height: 360, bytes: 1, mime: "image/webp" },
});

let n = 0;
async function setup() {
  const owner = await makeUser();
  const author = await makeUser();
  const community = await makeCommunity(owner);
  const url = `https://example.org/article-${++n}`;
  await join(author, community);
  const post = async (inCommunity = community) =>
    expectOk(await createPost(author.id, { title: "Link", body: "", communityId: inCommunity.id, media: { kind: "link", url } })).postId;
  const first = await post();
  const preview = await prisma.linkPreview.findUniqueOrThrow({ where: { url } });
  await prisma.linkPreview.update({ where: { id: preview.id }, data: { status: "READY", title: "Article", imageVariants: image(preview.id) } });
  return { owner, author, community, url, post, first, preview };
}

describe("hiding one post's link preview (#104)", () => {
  it("lets a community moderator hide it, keeps it hidden through the author's edits, and shows it again", async () => {
    const { author, community, url, post, first } = await setup();
    const mod = await makeUser();
    await makeModerator(mod, community, { canManagePosts: true, canRestrictUsers: false, canManageSettings: false });
    const second = await post();

    expectOk(await setPostLinkPreviewHidden(mod.id, first, community.id, true));
    expect((await getPost(first, author.id))?.media).toEqual({ kind: "link", url, preview: null, previewHiddenByModerator: true });
    // Other posts with the same link keep theirs.
    expect((await getPost(second, author.id))?.media).toMatchObject({ preview: { title: "Article" } });

    // The author can't turn it back on.
    expectOk(await updatePost(author.id, first, { title: "Link", body: "", media: { kind: "link", url, preview: true } }));
    const row = await prisma.post.findUniqueOrThrow({ where: { id: first } });
    expect(row).toMatchObject({ linkPreviewId: null, linkPreviewHiddenByMod: true });

    expectFail(await setPostLinkPreviewHidden(mod.id, first, community.id, true), "CONFLICT");
    expectOk(await setPostLinkPreviewHidden(mod.id, first, community.id, false));
    expect((await getPost(first, author.id))?.media).toMatchObject({ preview: { title: "Article" } });

    const log = await prisma.modLog.findMany({ where: { targetPostId: first }, orderBy: { createdAt: "asc" }, select: { action: true } });
    expect(log.map((l) => l.action)).toEqual(["HIDE_LINK_PREVIEW", "SHOW_LINK_PREVIEW"]);
  });

  it("needs post permissions, and a post with a link in this community", async () => {
    const { owner, author, community, first } = await setup();
    const helper = await makeUser();
    await makeModerator(helper, community, NO_PERMISSIONS);
    expectFail(await setPostLinkPreviewHidden(helper.id, first, community.id, true), "FORBIDDEN");
    expectFail(await setPostLinkPreviewHidden(author.id, first, community.id, true), "FORBIDDEN");

    const plain = expectOk(await createPost(author.id, { title: "Text", body: "Hello", communityId: community.id })).postId;
    expectFail(await setPostLinkPreviewHidden(owner.id, plain, community.id, true), "INVALID");
    const other = await makeCommunity(owner);
    expectFail(await setPostLinkPreviewHidden(owner.id, first, other.id, true), "INVALID");
  });
});

describe("removing a link preview's image everywhere (#104)", () => {
  it("lets only global moderators remove it from every post, keeps it as evidence, and never brings it back", async () => {
    const { owner, author, community, url, post, first, preview } = await setup();
    const elsewhere = await makeCommunity(owner);
    await join(author, elsewhere);
    const second = await post(elsewhere);
    const admin = await makeUser();
    await makeGlobalModerator(admin);

    expectFail(await removeLinkPreviewImage(owner.id, first), "FORBIDDEN");
    expectOk(await removeLinkPreviewImage(admin.id, first));
    expectFail(await removeLinkPreviewImage(admin.id, first), "CONFLICT");

    // Every post with the link keeps its title, without the image.
    for (const id of [first, second]) {
      expect((await getPost(id, author.id))?.media).toEqual({ kind: "link", url, preview: { imageUrl: null, title: "Article", siteName: null } });
    }
    const evidence = await prisma.mediaEvidence.findFirstOrThrow({ where: { postId: first } });
    expect(evidence).toMatchObject({ userId: author.id, purpose: "LINK_PREVIEW", access: "ADMINS", location: "MEDIA", caption: url });
    expect(evidence.variants).toEqual(image(preview.id));
    expect(await prisma.modLog.findFirst({ where: { targetPostId: first, action: "REMOVE_LINK_PREVIEW_IMAGE" } })).toMatchObject({
      communityId: null,
      moderatorId: admin.id,
    });

    // The worker moves it into the vault.
    moved.length = 0;
    await archiveEvidence();
    expect(moved).toContainEqual({ keys: expect.arrayContaining(Object.values(image(preview.id)).map((v) => v.key)), from: "MEDIA", to: "VAULT" });

    // A refresh fetches the page but never the image again.
    const server: Server = createServer((_req, res) =>
      res.writeHead(200, { "content-type": "text/html" }).end(`<head><title>Article v2</title><meta property="og:image" content="/i.png"></head>`)
    );
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      await prisma.linkPreview.update({ where: { id: preview.id }, data: { url: `http://127.0.0.1:${port}/a` } });
      const fetched = await fetchLinkPreview(preview.id, { fetchOptions: { isAllowedAddress: () => true, allowedPorts: [port] } });
      expect(fetched).toBe("ready");
    } finally {
      server.close();
    }
    expect(await prisma.linkPreview.findUniqueOrThrow({ where: { id: preview.id } })).toMatchObject({
      title: "Article v2",
      imageVariants: null,
    });

    // Pruning keeps the row, so a new post with the link can't fetch the image again.
    await prisma.post.updateMany({ where: { linkPreviewId: preview.id }, data: { isDeleted: true } });
    await prisma.$executeRaw`UPDATE "LinkPreview" SET "updatedAt" = now() - interval '60 days' WHERE id = ${preview.id}::uuid`;
    await pruneUnusedLinkPreviews();
    expect(await prisma.linkPreview.count({ where: { id: preview.id } })).toBe(1);
    void community;
  });
});
