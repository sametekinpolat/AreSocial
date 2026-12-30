import { buildCommentTree, type CommentData } from "@aresocial/shared/comments";
import { commentRows, rowKey, sameRow, type CommentRow } from "@/lib/comment-rows";
import { makeComment } from "./fixtures";

/** a → b → c → d (each replying to the last), plus a top-level e. */
const chain: CommentData[] = [
  makeComment({ id: "a", authorHandle: "ada" }),
  makeComment({ id: "b", parentCommentId: "a", authorHandle: "bo" }),
  makeComment({ id: "c", parentCommentId: "b", authorHandle: "cy" }),
  makeComment({ id: "d", parentCommentId: "c", authorHandle: "di" }),
  makeComment({ id: "e", authorHandle: "ed", createdAt: "2026-12-01T12:00:00.000Z" }),
];

describe("commentRows", () => {
  it("indents two levels, then keeps replies in their parent's column with replying to", () => {
    const rows = commentRows(buildCommentTree(chain, "old"), new Set());
    expect(rows.map((r) => [r.node.id, r.depth, r.lines, r.replyingTo ?? null, r.collapsible])).toEqual([
      ["a", 0, [], null, true],
      ["b", 1, ["a"], null, true],
      ["c", 2, ["a", "b"], null, false],
      ["d", 2, ["a", "b"], "u/cy", false],
      ["e", 0, [], null, false],
    ]);
  });

  it("leaves out a collapsed comment's replies", () => {
    const rows = commentRows(buildCommentTree(chain, "old"), new Set(["b"]));
    expect(rows.map((r) => r.node.id)).toEqual(["a", "b", "e"]);
    expect(rows[1].node.descendantCount).toBe(2);
  });

  it("puts pinned comments first and sorts each level", () => {
    const list = [
      makeComment({ id: "low", upvotes: 1 }),
      makeComment({ id: "high", upvotes: 9 }),
      makeComment({ id: "pinned", upvotes: 0, isPinned: true }),
    ];
    expect(commentRows(buildCommentTree(list, "best"), new Set()).map((r) => r.node.id)).toEqual(["pinned", "high", "low"]);
  });
});

describe("replying to someone without a username (#183)", () => {
  it("names them without u/", () => {
    const list = [
      makeComment({ id: "a" }),
      makeComment({ id: "b", parentCommentId: "a" }),
      makeComment({ id: "c", parentCommentId: "b", authorHandle: "user_3f9a2c", authorUsername: null }),
      makeComment({ id: "d", parentCommentId: "c" }),
    ];
    expect(commentRows(buildCommentTree(list, "old"), new Set()).at(-1)?.replyingTo).toBe("user_3f9a2c");
  });
});

describe("replies not loaded yet (#205)", () => {
  it("adds a 'more' row after the loaded replies, indented like them", () => {
    const list = [makeComment({ id: "a", replyCount: 3 }), makeComment({ id: "b", parentCommentId: "a" })];
    const rows = commentRows(buildCommentTree(list, "old"), new Set());
    expect(rows.map((r) => [rowKey(r), r.depth, r.lines, r.node.moreReplies])).toEqual([
      ["a", 0, [], 2],
      ["b", 1, ["a"], 0],
      ["more:a", 1, ["a"], 2],
    ]);
    expect(commentRows(buildCommentTree(list, "old"), new Set(["a"])).map(rowKey)).toEqual(["a"]);
  });

  it("lets a comment whose replies aren't loaded collapse", () => {
    const rows = commentRows(buildCommentTree([makeComment({ id: "a", replyCount: 1 })], "old"), new Set());
    expect(rows.map((r) => [rowKey(r), r.collapsible])).toEqual([
      ["a", true],
      ["more:a", false],
    ]);
  });
});

describe("sameRow (#492)", () => {
  const list = [makeComment({ id: "a", replyCount: 2 }), makeComment({ id: "b", parentCommentId: "a" })];
  const rows = (comments = list) => commentRows(buildCommentTree(comments, "old"), new Set());
  /** Whether the reply's row is the same after this change to it. */
  const sameWith = (change: Partial<CommentData>) => sameRow(rows()[1], rows([list[0], { ...list[1], ...change }])[1]);

  it("is true for rows built again from the same comments", () => {
    const again = rows();
    expect(rows().map((row, i) => row !== again[i] && sameRow(row, again[i]))).toEqual([true, true, true]);
  });

  it.each<[string, Partial<CommentData>]>([
    ["votes", { upvotes: 2, myVote: 1 }],
    ["saved state", { isSaved: true }],
    ["text", { body: "Edited" }],
    ["document", { content: { type: "doc", content: [] } }],
    ["reply count", { replyCount: 1 }],
    ["pin", { isPinned: true }],
    ["blocked author", { isHidden: true }],
    ["badge, which older comments don't have", { authorBadge: null }],
  ])("is false for another %s", (_, change) => {
    expect(sameWith({})).toBe(true);
    expect(sameWith(change)).toBe(false);
  });

  it("looks at every field of the comment except its replies", () => {
    const [row] = rows();
    for (const key of Object.keys(row.node)) {
      const other = { ...row, node: { ...row.node, [key]: "changed" } } as unknown as CommentRow;
      expect([key, sameRow(row, other)]).toEqual([key, key === "replies"]);
    }
  });

  it.each<[string, Partial<CommentRow>]>([
    ["indent", { depth: 2 }],
    ["thread lines", { lines: ["x"] }],
    ["number of thread lines", { lines: ["a", "x"] }],
    ["replying to", { replyingTo: "u/bo" }],
    ["collapsible", { collapsible: true }],
    ["kind of row", { more: true }],
  ])("is false for another %s", (_, change) => {
    const row = rows()[1];
    expect(sameRow(row, { ...row, ...change })).toBe(false);
  });
});
