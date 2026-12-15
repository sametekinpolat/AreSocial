import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { blockUser } from "@/lib/services/blocks";
import { getCommentReplies, getPostComments } from "@/lib/services/comments";
import { GET as listRoute } from "@/app/api/v1/posts/[id]/comments/route";
import { GET as repliesRoute } from "@/app/api/v1/comments/[id]/replies/route";
import {
  COMMENT_PAGE_SIZE,
  REPLY_PAGE_SIZE,
  addReplies,
  addSentComment,
  buildCommentTree,
  commentList,
  repliesAfter,
  type CommentData,
  type CommentReplies,
  type CommentSort,
  type CommentsPage,
} from "@aresocial/shared/comments";
import { expectFail, expectOk, makeComment, makeCommunity, makePost, makeUser } from "./factories";
import { ctx, errorCode, json, request } from "./api-helpers";

/** Comment pages (#205): top-level comments a page at a time, replies on demand. */

const BASE = Date.UTC(2026, 0, 1);

async function setup() {
  const author = await makeUser();
  const community = await makeCommunity(author);
  const post = await makePost(author, community);
  return { author, community, post };
}

/** `n` comments under `parentId` (or top-level), one minute apart from `start` minutes. */
async function seed(
  post: { id: string },
  user: { id: string },
  n: number,
  { parentId = null, start = 0, score = () => 0 }: { parentId?: string | null; start?: number; score?: (i: number) => number } = {}
) {
  const rows = Array.from({ length: n }, (_, i) => ({
    id: randomUUID(),
    postId: post.id,
    userId: user.id,
    parentCommentId: parentId,
    body: `c${start + i}`,
    upvotes: Math.max(0, score(i)),
    downvotes: Math.max(0, -score(i)),
    createdAt: new Date(BASE + (start + i) * 60_000),
  }));
  await prisma.comment.createMany({ data: rows });
  return rows;
}

async function allPages(postId: string, sort: CommentSort, viewerId: string | null = null) {
  const pages: CommentsPage[] = [];
  let cursor: string | null | undefined;
  do {
    const page = expectOk(await getPostComments(postId, viewerId, { sort, cursor }));
    pages.push(page);
    cursor = page.nextCursor;
  } while (cursor && pages.length < 10);
  return pages;
}

const topLevel = (items: CommentData[]) => items.filter((c) => !c.parentCommentId);

describe("getPostComments pages", () => {
  it("pages top-level comments oldest first with no gaps or repeats", async () => {
    const { author, post } = await setup();
    const rows = await seed(post, author, COMMENT_PAGE_SIZE * 2 + 3);

    const pages = await allPages(post.id, "old");
    expect(pages.map((p) => p.items.length)).toEqual([COMMENT_PAGE_SIZE, COMMENT_PAGE_SIZE, 3]);
    expect(pages.at(-1)!.nextCursor).toBeNull();
    expect(pages.flatMap((p) => p.items.map((c) => c.id))).toEqual(rows.map((r) => r.id));
  });

  it("pages newest first for 'new'", async () => {
    const { author, post } = await setup();
    const rows = await seed(post, author, COMMENT_PAGE_SIZE + 5);
    const ids = (await allPages(post.id, "new")).flatMap((p) => p.items.map((c) => c.id));
    expect(ids).toEqual(rows.map((r) => r.id).reverse());
  });

  it("pages by score for 'best', oldest first among equal scores, deleted comments scoring 0", async () => {
    const { author, post } = await setup();
    // Scores cycle 3, 2, 1, 0, -1, so every score has many ties across pages.
    const rows = await seed(post, author, COMMENT_PAGE_SIZE + 20, { score: (i) => 3 - (i % 5) });
    await prisma.comment.update({ where: { id: rows[0].id }, data: { isDeleted: true } });

    const items = (await allPages(post.id, "best")).flatMap((p) => p.items);
    expect(new Set(items.map((c) => c.id)).size).toBe(rows.length);
    const score = (c: CommentData) => c.upvotes - c.downvotes;
    for (let i = 1; i < items.length; i++) {
      const [a, b] = [items[i - 1], items[i]];
      expect(score(a) > score(b) || (score(a) === score(b) && a.createdAt <= b.createdAt)).toBe(true);
    }
  });

  it("puts pinned comments on the first page only", async () => {
    const { author, post } = await setup();
    const rows = await seed(post, author, COMMENT_PAGE_SIZE + 1);
    const pinned = rows.at(-1)!;
    await prisma.comment.update({ where: { id: pinned.id }, data: { isPinned: true } });

    const pages = await allPages(post.id, "old");
    expect(pages[0].items[0].id).toBe(pinned.id);
    expect(pages.flatMap((p) => p.items).filter((c) => c.id === pinned.id)).toHaveLength(1);
    expect(pages.flatMap((p) => p.items)).toHaveLength(rows.length);
  });

  it("sends the first replies of each thread, with reply counts", async () => {
    const { author, post } = await setup();
    const [root] = await seed(post, author, 1);
    const replies = await seed(post, author, 8, { parentId: root.id, start: 10 });
    const [deep] = await seed(post, author, 1, { parentId: replies[0].id, start: 30 });

    const { items } = expectOk(await getPostComments(post.id, null));
    const byId = new Map(items.map((c) => [c.id, c]));
    expect(byId.get(root.id)!.replyCount).toBe(8);
    expect(items.filter((c) => c.parentCommentId === root.id).map((c) => c.id)).toEqual(replies.slice(0, 5).map((r) => r.id));
    expect(byId.get(replies[0].id)!.replyCount).toBe(1);
    expect(byId.get(deep.id)!.replyCount).toBe(0);

    const [node] = buildCommentTree(items, "old");
    expect(node.moreReplies).toBe(3);
    expect(node.replies[0].moreReplies).toBe(0);
  });

  it("stops loading replies at the depth limit, still counting them", async () => {
    const { author, post } = await setup();
    let parent: string | null = null;
    const chain: string[] = [];
    for (let i = 0; i < 7; i++) {
      const [row] = await seed(post, author, 1, { parentId: parent, start: i });
      chain.push(row.id);
      parent = row.id;
    }
    const { items } = expectOk(await getPostComments(post.id, null));
    // The top-level comment and four levels of replies.
    expect(items.map((c) => c.id)).toEqual(chain.slice(0, 5));
    expect(items.at(-1)!.replyCount).toBe(1);
  });

  it("rejects a cursor from another post or sort", async () => {
    const { author, post } = await setup();
    await seed(post, author, COMMENT_PAGE_SIZE + 1);
    const { nextCursor } = expectOk(await getPostComments(post.id, null, { sort: "old" }));
    expectFail(await getPostComments(post.id, null, { sort: "new", cursor: nextCursor }), "INVALID");
    const other = await makePost(author, await makeCommunity(author));
    expectFail(await getPostComments(other.id, null, { sort: "old", cursor: nextCursor }), "INVALID");
  });
});

describe("getCommentReplies", () => {
  it("carries on after the last reply loaded, and the client merges them in", async () => {
    const { author, post } = await setup();
    const [root] = await seed(post, author, 1);
    const replies = await seed(post, author, REPLY_PAGE_SIZE + 10, { parentId: root.id, start: 10 });

    let list = commentList(expectOk(await getPostComments(post.id, author.id)));
    // A reply the viewer writes meanwhile is newer than the missing ones, and is skipped as a cursor.
    const mine = await makeComment(author, post, "Mine", root.id);
    list = addSentComment(list, { ...list.items[0], id: mine.id, parentCommentId: root.id, createdAt: new Date().toISOString(), replyCount: 0 });
    expect(repliesAfter(list, root.id)).toBe(replies[4].id);

    const more = expectOk(await getCommentReplies(root.id, author.id, repliesAfter(list, root.id)));
    expect(more.items.map((c) => c.id)).toEqual(replies.slice(5, 5 + REPLY_PAGE_SIZE).map((r) => r.id));
    list = addReplies(list, more.items);
    expect(buildCommentTree(list.items, "old")[0].moreReplies).toBe(5);

    const rest = expectOk(await getCommentReplies(root.id, author.id, repliesAfter(list, root.id)));
    expect(rest.items.map((c) => c.id)).toEqual([...replies.slice(5 + REPLY_PAGE_SIZE).map((r) => r.id), mine.id]);
    list = addReplies(list, rest.items);
    const [tree] = buildCommentTree(list.items, "old");
    expect(tree.replies).toHaveLength(replies.length + 1);
    expect(tree.moreReplies).toBe(0);
  });

  it("refuses a cursor that isn't a reply to that comment", async () => {
    const { author, post } = await setup();
    const [a, b] = await seed(post, author, 2);
    expectFail(await getCommentReplies(a.id, null, b.id), "INVALID");
  });

  it("has the post's visibility", async () => {
    const { author, post } = await setup();
    const [root] = await seed(post, author, 1);
    const viewer = await makeUser();
    expectOk(await blockUser(viewer.id, { userId: author.id }));
    expectFail(await getCommentReplies(root.id, viewer.id), "FORBIDDEN");
    expectFail(await getCommentReplies(randomUUID(), null), "NOT_FOUND");
    await prisma.post.update({ where: { id: post.id }, data: { isDeleted: true } });
    expectFail(await getCommentReplies(root.id, null), "NOT_FOUND");
  });
});

describe("comment pages over the API", () => {
  it("GET /posts/{id}/comments takes sort and cursor", async () => {
    const { author, post } = await setup();
    const rows = await seed(post, author, COMMENT_PAGE_SIZE + 2);
    const url = (q: string) => request(`/api/v1/posts/${post.id}/comments${q}`);

    const first = await json<CommentsPage>(await listRoute(url("?sort=new"), ctx({ id: post.id })), 200);
    expect(first.items[0].id).toBe(rows.at(-1)!.id);
    const second = await json<CommentsPage>(
      await listRoute(url(`?sort=new&cursor=${first.nextCursor}`), ctx({ id: post.id })),
      200
    );
    expect(topLevel(second.items).map((c) => c.id)).toEqual([rows[1].id, rows[0].id]);
    expect(second.nextCursor).toBeNull();

    expect(await errorCode(await listRoute(url("?sort=hot"), ctx({ id: post.id })), 400)).toBe("INVALID");
    expect(await errorCode(await listRoute(url("?sort=old&cursor=bm9wZQ"), ctx({ id: post.id })), 400)).toBe("INVALID");
  });

  it("GET /comments/{id}/replies loads more replies", async () => {
    const { author, post } = await setup();
    const root = await makeComment(author, post, "Root");
    const replies = await seed(post, author, 7, { parentId: root.id, start: 10 });
    const url = (q = "") => request(`/api/v1/comments/${root.id}/replies${q}`);

    const page = await json<CommentReplies>(await repliesRoute(url(`?after=${replies[4].id}`), ctx({ id: root.id })), 200);
    expect(page.items.map((c) => c.id)).toEqual([replies[5].id, replies[6].id]);
    expect(await errorCode(await repliesRoute(url("?after=nope"), ctx({ id: root.id })), 400)).toBe("INVALID");
    expect(await errorCode(await repliesRoute(request(`/api/v1/comments/${randomUUID()}/replies`), ctx({ id: randomUUID() })), 404)).toBe(
      "NOT_FOUND"
    );
  });
});
