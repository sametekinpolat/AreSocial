import { describe, expect, it } from "vitest";
import {
  addCommentsPage,
  addReplies,
  addSentComment,
  addThread,
  buildCommentTree,
  commentList,
  mergeComments,
  patchComment,
  refreshComments,
  repliesAfter,
  replacePage,
  sortLoaded,
  type CommentData,
} from "@/lib/comments";

let seq = 0;
function comment(overrides: Partial<CommentData> = {}): CommentData {
  seq += 1;
  return {
    id: `c${seq}`,
    body: "text",
    content: null,
    isPinned: false,
    isDeleted: false,
    removedByMod: false,
    upvotes: 0,
    downvotes: 0,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, seq)).toISOString(),
    parentCommentId: null,
    authorId: "u1",
    authorHandle: "ada",
    authorUsername: "ada",
    authorImage: null,
    authorKarma: 0,
    myVote: null,
    isSaved: false,
    isHidden: false,
    isUnavailable: false,
    replyCount: 0,
    ...overrides,
  };
}

const ids = (nodes: { id: string }[]) => nodes.map((n) => n.id);

describe("buildCommentTree", () => {
  it("nests replies under their parent and counts descendants", () => {
    const root = comment({ id: "root" });
    const child = comment({ id: "child", parentCommentId: "root" });
    const grandchild = comment({ id: "grandchild", parentCommentId: "child" });

    const tree = buildCommentTree([grandchild, child, root], "old");

    expect(ids(tree)).toEqual(["root"]);
    expect(ids(tree[0].replies)).toEqual(["child"]);
    expect(ids(tree[0].replies[0].replies)).toEqual(["grandchild"]);
    expect(tree[0].descendantCount).toBe(2);
    expect(tree[0].replies[0].descendantCount).toBe(1);
  });

  it("promotes replies whose parent is missing to the top level", () => {
    const orphan = comment({ id: "orphan", parentCommentId: "gone" });
    expect(ids(buildCommentTree([orphan], "new"))).toEqual(["orphan"]);
  });

  it("sorts by score for best, oldest first on ties", () => {
    const low = comment({ id: "low", upvotes: 1 });
    const tieOld = comment({ id: "tieOld", upvotes: 5, downvotes: 1 });
    const tieNew = comment({ id: "tieNew", upvotes: 4 });
    const high = comment({ id: "high", upvotes: 10 });

    expect(ids(buildCommentTree([low, tieNew, high, tieOld], "best"))).toEqual(["high", "tieOld", "tieNew", "low"]);
  });

  it("sorts by time for new and old", () => {
    const a = comment({ id: "a" });
    const b = comment({ id: "b" });
    const c = comment({ id: "c" });

    expect(ids(buildCommentTree([b, a, c], "new"))).toEqual(["c", "b", "a"]);
    expect(ids(buildCommentTree([b, c, a], "old"))).toEqual(["a", "b", "c"]);
  });

  it("keeps pinned comments on top of the first level only", () => {
    const top = comment({ id: "top", upvotes: 100 });
    const pinned = comment({ id: "pinned", isPinned: true });
    const replyPinned = comment({ id: "replyPinned", parentCommentId: "top", isPinned: true });
    const replyBest = comment({ id: "replyBest", parentCommentId: "top", upvotes: 3 });

    const tree = buildCommentTree([top, pinned, replyPinned, replyBest], "best");

    expect(ids(tree)).toEqual(["pinned", "top"]);
    expect(ids(tree[1].replies)).toEqual(["replyBest", "replyPinned"]);
  });

  it("does not mutate the input list", () => {
    const input = [comment(), comment()];
    const copy = structuredClone(input);
    buildCommentTree(input, "new");
    expect(input).toEqual(copy);
  });
});

describe("loaded comment lists (#205)", () => {
  it("counts the replies not loaded yet", () => {
    const root = comment({ replyCount: 4 });
    const reply = comment({ parentCommentId: root.id });
    const [node] = buildCommentTree([root, reply], "old");
    expect(node.moreReplies).toBe(3);
    expect(node.replies[0].moreReplies).toBe(0);
  });

  it("merges newer copies in, keeping the larger reply count", () => {
    const a = comment({ upvotes: 1, replyCount: 3 });
    const merged = mergeComments([a], [{ ...a, upvotes: 5, replyCount: 2 }, comment()]);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ upvotes: 5, replyCount: 3 });
  });

  it("counts a sent reply on its parent and never carries on from it", () => {
    const root = comment({ replyCount: 3 });
    const loaded = comment({ parentCommentId: root.id });
    let list = commentList({ items: [root, loaded], nextCursor: null });
    list = addSentComment(list, comment({ parentCommentId: root.id }));
    expect(list.items[0].replyCount).toBe(4);
    expect(repliesAfter(list, root.id)).toBe(loaded.id);
    expect(buildCommentTree(list.items, "old")[0].moreReplies).toBe(2);
  });
});

describe("a linked comment (#419)", () => {
  const top = comment({ id: "top", upvotes: 100 });
  const pinned = comment({ id: "pinned", isPinned: true });
  const root = comment({ id: "root", replyCount: 9 });
  const early = comment({ id: "early", parentCommentId: "root", upvotes: 50 });
  const linked = comment({ id: "linked", parentCommentId: "root" });
  const list = () => addThread(commentList({ items: [top, pinned], nextCursor: "n" }), { path: ["root", "linked"], items: [root, early, linked] });

  it("comes first on every level, above pinned and better ones, in every sort", () => {
    for (const sort of ["best", "new", "old"] as const) {
      const { items, linked: path } = list();
      const tree = buildCommentTree(items, sort, path);
      expect(tree[0].id).toBe("root");
      expect(tree[1].id).toBe("pinned");
      expect(ids(tree[0].replies)).toEqual(["linked", "early"]);
    }
  });

  it("isn't where the missing replies carry on from", () => {
    expect(repliesAfter(list(), "root")).toBe("early");
  });

  it("stays, with its conversation, when another sort replaces the page", () => {
    const next = replacePage(list(), { items: [comment({ id: "other" }), { ...root, upvotes: 7 }], nextCursor: null }, "new");
    expect(next.items.map((c) => c.id).sort()).toEqual(["early", "linked", "other", "root"]);
    expect(next.items.find((c) => c.id === "root")!.upvotes).toBe(7);
    expect(next).toMatchObject({ linked: ["root", "linked"], nextCursor: null });
  });

  it("changes nothing for a list without one", () => {
    expect(replacePage(commentList({ items: [top], nextCursor: "n" }), { items: [pinned], nextCursor: null }, "new").items).toEqual([pinned]);
  });
});

describe("a list and its sort (#483)", () => {
  const [a, b, c] = [comment({ id: "a" }), comment({ id: "b" }), comment({ id: "c" })];

  it("keeps its sort through every change but another sort's page", () => {
    const list = commentList({ items: [a, b], nextCursor: "n" }, "new");
    const reply = comment({ parentCommentId: "a" });
    for (const next of [
      addCommentsPage(list, { items: [c], nextCursor: null }, "n"),
      addReplies(list, [reply]),
      addSentComment(list, reply),
      addThread(list, { items: [c], path: ["c"] }),
      patchComment(list, "a", (x) => x),
      refreshComments(list, [c]),
    ]) {
      expect(next.sort).toBe("new");
    }
    expect(replacePage(list, { items: [c], nextCursor: null }, "old").sort).toBe("old");
  });

  it("takes only newer copies from a fresh page of Best, unless it is sorted by Best", () => {
    const fresh = [{ ...a, upvotes: 9 }, c];
    for (const sort of ["new", "old"] as const) {
      const list = refreshComments(commentList({ items: [a, b], nextCursor: "n" }, sort), fresh);
      expect(ids(list.items)).toEqual(["a", "b"]);
      expect(list.items[0].upvotes).toBe(9);
    }
    expect(ids(refreshComments(commentList({ items: [a, b], nextCursor: "n" }), fresh).items)).toEqual(["a", "b", "c"]);
  });

  it("leaves out a page asked for before the list changed", () => {
    const list = commentList({ items: [a], nextCursor: "new-2" }, "new");
    expect(addCommentsPage(list, { items: [b], nextCursor: "best-3" }, "best-2")).toBe(list);
  });

  it("leaves out replies whose parent isn't in the list, with the replies to them", () => {
    const list = commentList({ items: [a], nextCursor: null });
    const reply = comment({ id: "reply", parentCommentId: "a" });
    const nested = comment({ id: "nested", parentCommentId: "reply" });
    const lost = comment({ id: "lost", parentCommentId: "gone" });
    const lostToo = comment({ id: "lostToo", parentCommentId: "lost" });
    expect(ids(addReplies(list, [lostToo, nested, lost, reply]).items)).toEqual(["a", "nested", "reply"]);
    expect(addSentComment(list, lost)).toBe(list);
  });

  it("can be sorted without the server only when everything is loaded", () => {
    expect(sortLoaded(commentList({ items: [a, b], nextCursor: null }), "new")).toMatchObject({ sort: "new", items: [a, b] });
    expect(sortLoaded(commentList({ items: [a, b], nextCursor: "n" }), "new")).toBeNull();
  });
});
