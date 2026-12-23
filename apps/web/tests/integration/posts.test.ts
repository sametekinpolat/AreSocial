import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  createPost,
  deletePost,
  getCommunityPosts,
  getHomeFeed,
  getOwnPostBody,
  getPost,
  updatePost,
  setPostVote,
} from "@/lib/services/posts";
import { POST_LIMITS } from "@aresocial/shared/validations/post";
import { POST_EXCERPT_LENGTH } from "@aresocial/shared/posts";
import { expectFail, expectOk, join, makeCommunity, makeImageUpload, makePost, makeUser } from "./factories";

process.env.MEDIA_PUBLIC_BASE_URL = "https://media.test";

// Link posts queue a preview fetch (#104); no worker runs in these tests.
vi.mock("@/lib/media/queue", () => ({
  enqueueLinkPreview: vi.fn(async () => {}),
  enqueueProcessMedia: vi.fn(async () => {}),
  enqueueRelocateMedia: vi.fn(async () => {}),
}));

describe("createPost", () => {
  it("publishes a post with the author's self-vote, which earns no karma", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);

    const { postId } = expectOk(await createPost(owner.id, { title: "Hello", body: "World", communityId: community.id }));

    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId } });
    expect(post).toMatchObject({ title: "Hello", body: "World", status: "PUBLISHED", upvotes: 1, downvotes: 0 });
    expect(await prisma.postVote.findMany({ where: { postId } })).toEqual([
      expect.objectContaining({ userId: owner.id, voteValue: 1 }),
    ]);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: owner.id } })).postKarma).toBe(0);
  });

  it("only lets members post into a community", async () => {
    const community = await makeCommunity(await makeUser());
    const outsider = await makeUser();

    expectFail(await createPost(outsider.id, { title: "Hello", body: "", communityId: community.id }), "FORBIDDEN");
    expect(await prisma.post.count()).toBe(0);
  });

  it("blocks banned members until the ban expires", async () => {
    const owner = await makeUser();
    const member = await makeUser();
    const community = await makeCommunity(owner);
    await join(member, community);

    const ban = await prisma.communityRestriction.create({
      data: { communityId: community.id, userId: member.id, moderatorId: owner.id, type: "BAN" },
    });
    expectFail(await createPost(member.id, { title: "Hello", body: "", communityId: community.id }), "FORBIDDEN");

    await prisma.communityRestriction.update({ where: { id: ban.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expectOk(await createPost(member.id, { title: "Hello", body: "", communityId: community.id }));
  });

  it("validates the title against POST_LIMITS", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const title = "x".repeat(POST_LIMITS.titleMin - 1);

    expectFail(await createPost(owner.id, { title, body: "", communityId: community.id }), "INVALID");
  });

  it("needs a community: there is no fallback and no silent join (#195)", async () => {
    const owner = await makeUser();
    await makeCommunity(owner);
    const author = await makeUser();

    for (const communityId of [undefined, "", "  "]) {
      expectFail(await createPost(author.id, { title: "No community picked", body: "", communityId }), "INVALID");
    }
    expect(await prisma.post.count()).toBe(0);
    expect(await prisma.communityMember.count({ where: { userId: author.id } })).toBe(0);
  });

  it("refuses communities the author hasn't joined, without joining them", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const author = await makeUser();

    expectFail(await createPost(author.id, { title: "Not a member", body: "", communityId: community.id }), "FORBIDDEN");
    expect(await prisma.communityMember.count({ where: { userId: author.id } })).toBe(0);
  });
});

describe("updatePost / deletePost", () => {
  it("lets only the author edit", async () => {
    const owner = await makeUser();
    const post = await makePost(owner, await makeCommunity(owner));
    const other = await makeUser();

    expectFail(await updatePost(other.id, post.id, { title: "Hijacked", body: "" }), "FORBIDDEN");
    expectOk(await updatePost(owner.id, post.id, { title: "Edited", body: "" }));

    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({ title: "Edited", body: null });
  });

  it("soft-deletes the post and hides it from feeds", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const post = await makePost(owner, community);

    expectFail(await deletePost((await makeUser()).id, post.id), "FORBIDDEN");
    expectOk(await deletePost(owner.id, post.id));

    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({
      isDeleted: true,
      status: "REMOVED",
    });
    expect(await getPost(post.id, owner.id)).toBeNull();
    expect(await getHomeFeed(owner.id)).toEqual([]);
    expectFail(await updatePost(owner.id, post.id, { title: "Back again", body: "" }), "NOT_FOUND");
    expectFail(await deletePost(owner.id, post.id), "NOT_FOUND");
  });
});

describe("rich text and media", () => {
  const doc = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Route" }] },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Meet at the " },
          { type: "text", text: "pier", marks: [{ type: "bold" }, { type: "link", attrs: { href: "javascript:alert(1)" } }] },
        ],
      },
    ],
  };

  it("stores the sanitized document and derives the plain-text body", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);

    const { postId } = expectOk(
      await createPost(owner.id, { title: "Run", content: JSON.stringify(doc), communityId: community.id })
    );

    const row = await prisma.post.findUniqueOrThrow({ where: { id: postId } });
    expect(row.body).toBe("Route\n\nMeet at the pier");
    // The unsafe link is gone; the bold text stays.
    expect(JSON.stringify(row.content)).not.toContain("javascript");
    expect((await getPost(postId, owner.id))?.content?.content[1]).toEqual({
      type: "paragraph",
      content: [
        { type: "text", text: "Meet at the " },
        { type: "text", text: "pier", marks: [{ type: "bold" }] },
      ],
    });
  });

  it("saves a link embed and shows it on the card without a preview", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);

    const { postId } = expectOk(
      await createPost(owner.id, {
        title: "Marathon route",
        media: JSON.stringify({ kind: "link", url: "example.org/route" }),
        communityId: community.id,
      })
    );

    expect((await prisma.post.findUniqueOrThrow({ where: { id: postId } })).linkUrl).toBe("https://example.org/route");
    expect((await getPost(postId, owner.id))?.media).toEqual({ kind: "link", url: "https://example.org/route", preview: null });
  });

  it("refuses video posts (#31 follow-up) and photos that aren't processed uploads", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const uploadId = "00000000-0000-4000-8000-000000000001";
    const pending = await makeImageUpload(owner, { status: "PROCESSING" });

    const missing = await createPost(owner.id, { title: "Pics", media: { kind: "photos", uploadIds: [uploadId] }, communityId: community.id });
    const notReady = await createPost(owner.id, { title: "Pics", media: { kind: "photos", uploadIds: [pending.id] }, communityId: community.id });
    const video = await createPost(owner.id, { title: "Clip", media: { kind: "video", uploadId }, communityId: community.id });

    expectFail(missing, "INVALID");
    expect(notReady).toMatchObject({ ok: false, error: expect.stringMatching(/still uploading/) });
    expectFail(video, "INVALID");
    expect(await prisma.post.count()).toBe(0);
  });

  it("attaches processed photos in the order given and maps them onto the card", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const first = await makeImageUpload(owner);
    const second = await makeImageUpload(owner);

    const { postId } = expectOk(
      await createPost(owner.id, { title: "Pics", media: { kind: "photos", uploadIds: [second.id, first.id] }, communityId: community.id })
    );

    const card = await getPost(postId, owner.id);
    expect(card?.media).toMatchObject({
      kind: "photos",
      photos: [
        { id: second.id, url: `https://media.test/posts/${second.id}/lg.webp`, width: 2048, height: 1536 },
        { id: first.id, url: `https://media.test/posts/${first.id}/lg.webp` },
      ],
    });
    expect((card?.media as { photos: { srcSet: string }[] }).photos[0].srcSet).toContain("640w");
  });

  it("saves each photo's caption with its position and shows it on the card", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const first = await makeImageUpload(owner);
    const second = await makeImageUpload(owner);

    const { postId } = expectOk(
      await createPost(owner.id, {
        title: "Pics",
        media: { kind: "photos", uploadIds: [first.id, second.id], captions: ["A red kite over the hill", "  "] },
        communityId: community.id,
      })
    );

    const rows = await prisma.media.findMany({ where: { postId }, orderBy: { position: "asc" }, select: { id: true, position: true, caption: true } });
    expect(rows).toEqual([
      { id: first.id, position: 0, caption: "A red kite over the hill" },
      { id: second.id, position: 1, caption: null },
    ]);
    const card = await getPost(postId, owner.id);
    expect(card?.media).toMatchObject({ photos: [{ caption: "A red kite over the hill" }, { caption: null }] });
  });

  it("never lets another user's upload, or one already used, into a post", async () => {
    const owner = await makeUser();
    const other = await makeUser();
    const community = await makeCommunity(owner);
    const mine = await makeImageUpload(owner);
    const theirs = await makeImageUpload(other);

    const stolen = await createPost(owner.id, { title: "Pics", media: { kind: "photos", uploadIds: [theirs.id] }, communityId: community.id });
    expectFail(stolen, "INVALID");

    expectOk(await createPost(owner.id, { title: "Once", media: { kind: "photos", uploadIds: [mine.id] }, communityId: community.id }));
    const again = await createPost(owner.id, { title: "Twice", media: { kind: "photos", uploadIds: [mine.id] }, communityId: community.id });
    expectFail(again, "INVALID");
    expect(await prisma.post.count()).toBe(1);
  });

  it("edits the document, keeps the media when none is sent, and records the edit", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const { postId } = expectOk(
      await createPost(owner.id, {
        title: "Run",
        content: doc,
        media: { kind: "link", url: "https://example.org" },
        communityId: community.id,
      })
    );

    const { content } = await prisma.post.findUniqueOrThrow({ where: { id: postId } });
    expect(content).not.toBeNull();

    expectOk(await updatePost(owner.id, postId, { title: "Run (edited)", content: "" }));

    expect(await prisma.post.findUniqueOrThrow({ where: { id: postId } })).toMatchObject({
      title: "Run (edited)",
      body: null,
      content: null,
      linkUrl: "https://example.org",
    });
    // The history keeps the formatting too (#434); a version without a body has none.
    expectOk(await updatePost(owner.id, postId, { title: "Run (again)", content: "" }));
    expect(await prisma.postEditHistory.findMany({ where: { postId }, orderBy: { changedAt: "asc" } })).toEqual([
      expect.objectContaining({ previousTitle: "Run", previousContent: content, previousLinkUrl: "https://example.org" }),
      expect.objectContaining({ previousTitle: "Run (edited)", previousBody: null, previousContent: null }),
    ]);
  });
});

describe("editing a post's media", () => {
  async function photoPost() {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const [a, b, c] = [await makeImageUpload(owner), await makeImageUpload(owner), await makeImageUpload(owner)];
    const { postId } = expectOk(
      await createPost(owner.id, {
        title: "Pics",
        media: { kind: "photos", uploadIds: [a.id, b.id, c.id], captions: ["Kite", "Hill", "Street sign with my address"] },
        communityId: community.id,
      })
    );
    return { owner, community, postId, a, b, c };
  }
  const photosOf = (postId: string) =>
    prisma.media.findMany({ where: { postId }, orderBy: { position: "asc" }, select: { id: true, position: true, caption: true } });

  it("reorders, recaptions, adds and removes photos; removed ones are kept as evidence", async () => {
    const { owner, postId, a, b, c } = await photoPost();
    const added = await makeImageUpload(owner);

    expectOk(
      await updatePost(owner.id, postId, {
        title: "Pics",
        media: { kind: "photos", uploadIds: [b.id, added.id, a.id], captions: ["Hill at dusk", "New one", ""] },
      })
    );

    expect(await photosOf(postId)).toEqual([
      { id: b.id, position: 0, caption: "Hill at dusk" },
      { id: added.id, position: 1, caption: "New one" },
      { id: a.id, position: 2, caption: null },
    ]);
    expect(await prisma.media.findUnique({ where: { id: c.id } })).toBeNull();
    expect(await prisma.mediaEvidence.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({
      postId,
      caption: "Street sign with my address",
    });
  });

  it("switches between photos, a link and no media", async () => {
    const { owner, postId, a, b, c } = await photoPost();

    expectOk(await updatePost(owner.id, postId, { title: "Pics", media: { kind: "link", url: "example.org/route", preview: false } }));
    expect(await prisma.post.findUniqueOrThrow({ where: { id: postId } })).toMatchObject({
      linkUrl: "https://example.org/route",
      linkPreviewId: null,
    });
    expect(await photosOf(postId)).toEqual([]);
    expect(await prisma.mediaEvidence.count({ where: { id: { in: [a.id, b.id, c.id] } } })).toBe(3);

    expectOk(await updatePost(owner.id, postId, { title: "Pics", media: { kind: "link", url: "https://example.org/fixed" } }));
    const fixed = await prisma.post.findUniqueOrThrow({ where: { id: postId }, include: { linkPreview: true } });
    expect(fixed.linkPreview?.url).toBe("https://example.org/fixed");

    expectOk(await updatePost(owner.id, postId, { title: "Pics", media: "null" }));
    expect(await prisma.post.findUniqueOrThrow({ where: { id: postId } })).toMatchObject({ linkUrl: null, linkPreviewId: null });
    expect((await prisma.postEditHistory.findMany({ where: { postId }, orderBy: { changedAt: "asc" } })).map((h) => h.previousLinkUrl)).toEqual([
      null,
      "https://example.org/route",
      "https://example.org/fixed",
    ]);
  });

  it("refuses uploads that aren't the author's or are in use, and media changes on removed posts", async () => {
    const { owner, community, postId, a } = await photoPost();
    const stranger = await makeUser();
    const theirs = await makeImageUpload(stranger);
    expectFail(await updatePost(owner.id, postId, { title: "Pics", media: { kind: "photos", uploadIds: [a.id, theirs.id] } }), "INVALID");

    const other = expectOk(
      await createPost(owner.id, { title: "Other", media: { kind: "photos", uploadIds: [(await makeImageUpload(owner)).id] }, communityId: community.id })
    );
    const usedElsewhere = (await photosOf(other.postId))[0].id;
    expectFail(await updatePost(owner.id, postId, { title: "Pics", media: { kind: "photos", uploadIds: [usedElsewhere] } }), "INVALID");
    expect((await photosOf(postId)).length).toBe(3); // nothing changed

    await prisma.post.update({ where: { id: postId }, data: { status: "REMOVED" } });
    expectFail(await updatePost(owner.id, postId, { title: "Pics", media: "null" }), "FORBIDDEN");
    expect((await photosOf(postId)).length).toBe(3);
  });
});

describe("setPostVote (web and API, #201)", () => {
  async function setup() {
    const author = await makeUser();
    const voter = await makeUser();
    const post = await makePost(author, await makeCommunity(author));
    const state = async () => {
      const [p, a, vote] = await Promise.all([
        prisma.post.findUniqueOrThrow({ where: { id: post.id } }),
        prisma.user.findUniqueOrThrow({ where: { id: author.id } }),
        prisma.postVote.findUnique({ where: { userId_postId: { userId: voter.id, postId: post.id } } }),
      ]);
      return { up: p.upvotes, down: p.downvotes, karma: a.postKarma, vote: vote?.voteValue ?? null };
    };
    return { author, voter, post, state };
  }

  it("sets, clears and flips votes, keeping counters and karma in step", async () => {
    const { voter, post, state } = await setup();

    expect(expectOk(await setPostVote(voter.id, post.id, 1))).toEqual({ upvotes: 2, downvotes: 0, myVote: 1 });
    expect(await state()).toEqual({ up: 2, down: 0, karma: 1, vote: 1 });

    // The same target again changes nothing (no toggle).
    expectOk(await setPostVote(voter.id, post.id, 1));
    expect(await state()).toEqual({ up: 2, down: 0, karma: 1, vote: 1 });

    expectOk(await setPostVote(voter.id, post.id, 0));
    expect(await state()).toEqual({ up: 1, down: 0, karma: 0, vote: null });

    expectOk(await setPostVote(voter.id, post.id, -1));
    expect(await state()).toEqual({ up: 1, down: 1, karma: -1, vote: -1 });

    expectOk(await setPostVote(voter.id, post.id, 1));
    expect(await state()).toEqual({ up: 2, down: 0, karma: 1, vote: 1 });
  });

  it("counts a double click once, however the requests interleave", async () => {
    const { voter, post, state } = await setup();
    const results = await Promise.all(Array.from({ length: 6 }, () => setPostVote(voter.id, post.id, 1)));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(await state()).toEqual({ up: 2, down: 0, karma: 1, vote: 1 });
  });

  it("refuses votes across a block, either way", async () => {
    const { author, voter, post } = await setup();
    await prisma.userBlock.create({ data: { blockerId: author.id, blockedId: voter.id } });
    expectFail(await setPostVote(voter.id, post.id, 1), "NOT_FOUND");
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).upvotes).toBe(1);
  });

  it("never changes karma for the author's own votes", async () => {
    const { author, post } = await setup();

    expectOk(await setPostVote(author.id, post.id, -1));
    expectOk(await setPostVote(author.id, post.id, 1));

    expect((await prisma.user.findUniqueOrThrow({ where: { id: author.id } })).postKarma).toBe(0);
  });

  it("shows the viewer's own vote on post cards", async () => {
    const { voter, post } = await setup();
    await setPostVote(voter.id, post.id, -1);

    expect((await getPost(post.id, voter.id))?.myVote).toBe(-1);
    expect((await getPost(post.id, null))?.myVote).toBeNull();
  });

  it("refuses votes on removed posts", async () => {
    const { author, voter, post } = await setup();
    await deletePost(author.id, post.id);

    expectFail(await setPostVote(voter.id, post.id, 1), "NOT_FOUND");
  });
});

describe("feeds", () => {
  it("sorts community posts with pinned posts first (community pages only)", async () => {
    const owner = await makeUser();
    const voter = await makeUser();
    const community = await makeCommunity(owner);
    const first = await makePost(owner, community, "First");
    const popular = await makePost(owner, community, "Popular");
    const pinned = await makePost(owner, community, "Pinned");
    await setPostVote(voter.id, popular.id, 1);
    await setPostVote(voter.id, first.id, -1);
    await prisma.post.update({ where: { id: pinned.id }, data: { isPinned: true } });

    const titles = async (sort: "new" | "top" | "controversial") =>
      (await getCommunityPosts(community.id, sort, null)).map((p) => p.title);

    expect(await titles("new")).toEqual(["Pinned", "Popular", "First"]);
    expect((await titles("top")).slice(0, 2)).toEqual(["Pinned", "Popular"]);
    expect((await titles("controversial")).slice(0, 2)).toEqual(["Pinned", "First"]);
  });

  it("sends lists an excerpt, not the whole body; one post gets all of it (#206)", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const long = Array.from({ length: 120 }, (_, i) => `word${i}`).join(" ");
    const { postId } = expectOk(await createPost(owner.id, { title: "Long read", body: long, communityId: community.id }));

    const [card] = await getHomeFeed(null);
    expect(card).toMatchObject({ id: postId, content: null, body: null });
    expect(card.excerpt.length).toBeLessThanOrEqual(POST_EXCERPT_LENGTH + 1);
    expect(card.excerpt).toMatch(/^word0 word1 .* word\d+…$/);

    const full = await getPost(postId, null);
    expect(full?.body).toBe(long);
    expect(full?.content).toMatchObject({ type: "doc" });
    expect(full?.excerpt).toBe(card.excerpt);
  });

  it("gives authors their full body back for editing from a card, and nobody else", async () => {
    const owner = await makeUser();
    const post = await makePost(owner, await makeCommunity(owner));
    expect(expectOk(await getOwnPostBody(owner.id, post.id))).toMatchObject({ body: "Body", content: { type: "doc" } });
    expectFail(await getOwnPostBody((await makeUser()).id, post.id), "NOT_FOUND");
  });

  it("counts only live comments on post cards", async () => {
    const owner = await makeUser();
    const post = await makePost(owner, await makeCommunity(owner));
    await prisma.comment.createMany({
      data: [
        { postId: post.id, userId: owner.id, body: "live" },
        { postId: post.id, userId: owner.id, body: "gone", isDeleted: true },
      ],
    });

    expect((await getPost(post.id, null))?.commentCount).toBe(1);
  });

  it("gives every post on a page its own comment number (#387)", async () => {
    const owner = await makeUser();
    const leaving = await makeUser();
    const community = await makeCommunity(owner);
    const none = await makePost(owner, community, "None");
    const several = await makePost(owner, community, "Several");
    const onlyDeleted = await makePost(owner, community, "Only deleted");
    const mixed = await makePost(owner, community, "Mixed");
    await prisma.comment.createMany({
      data: [
        ...["a", "b", "c"].map((body) => ({ postId: several.id, userId: owner.id, body })),
        { postId: onlyDeleted.id, userId: owner.id, body: "gone", isDeleted: true },
        { postId: mixed.id, userId: owner.id, body: "live" },
        { postId: mixed.id, userId: owner.id, body: "gone", isDeleted: true },
        { postId: mixed.id, userId: leaving.id, body: "by an account that is leaving" },
      ],
    });
    const numbers = async () =>
      Object.fromEntries((await getHomeFeed(null)).map((p) => [p.id, p.commentCount]));

    const expected = { [none.id]: 0, [several.id]: 3, [onlyDeleted.id]: 0, [mixed.id]: 2 };
    expect(await numbers()).toEqual(expected);

    // Waiting for deletion, but keeping its content: still counted (#144).
    const leave = (deletionRemovesContent: boolean) =>
      prisma.user.update({
        where: { id: leaving.id },
        data: { deletionScheduledAt: new Date(Date.now() + 86_400_000), deletionRemovesContent },
      });
    await leave(false);
    expect(await numbers()).toEqual(expected);
    await leave(true);
    expect(await numbers()).toEqual({ ...expected, [mixed.id]: 1 });
  });
});
