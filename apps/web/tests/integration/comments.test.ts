import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { reportComment } from "@/lib/services/reports";
import {
  createComment,
  deleteComment,
  editComment,
  getPostComments,
  setCommentSaved,
  setCommentVote,
} from "@/lib/services/comments";
import { COMMENT_LIMITS } from "@aresocial/shared/validations/post";
import { expectFail, expectOk, join, makeComment, makeCommunity, makePost, makeUser } from "./factories";

async function setup() {
  const author = await makeUser();
  const commenter = await makeUser();
  const community = await makeCommunity(author);
  const post = await makePost(author, community);
  return { author, commenter, community, post };
}

describe("createComment", () => {
  it("adds a self-voted comment and notifies the post's author", async () => {
    const { author, commenter, post } = await setup();

    const { commentId } = expectOk(await createComment(commenter.id, { postId: post.id, body: "  Nice post  " }));

    expect(await prisma.comment.findUniqueOrThrow({ where: { id: commentId } })).toMatchObject({
      body: "Nice post",
      // Markdown from older clients is stored as a document too (#156).
      content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Nice post" }] }] },
      upvotes: 1,
      parentCommentId: null,
    });
    expect(await prisma.notification.findMany()).toEqual([
      expect.objectContaining({ userId: author.id, actorId: commenter.id, type: "REPLY", commentId }),
    ]);
  });

  it("notifies the parent comment's author for replies, never the replier", async () => {
    const { author, commenter, post } = await setup();
    const parent = await makeComment(commenter, post);
    await prisma.notification.deleteMany();

    await makeComment(author, post, "Reply", parent.id);
    await makeComment(commenter, post, "Replying to myself", parent.id);

    expect(await prisma.notification.findMany()).toEqual([
      expect.objectContaining({ userId: commenter.id, actorId: author.id }),
    ]);
  });

  it("does not notify authors about their own comments", async () => {
    const { author, post } = await setup();
    await makeComment(author, post);
    expect(await prisma.notification.count()).toBe(0);
  });

  it("rejects replies to a comment on another post", async () => {
    const { author, commenter, community, post } = await setup();
    const otherPost = await makePost(author, community, "Other post");
    const foreign = await makeComment(author, otherPost);

    expectFail(
      await createComment(commenter.id, { postId: post.id, body: "Hi", parentCommentId: foreign.id }),
      "NOT_FOUND"
    );
  });

  it.each(["BAN", "MUTE"] as const)("blocks users with an active %s", async (type) => {
    const { author, commenter, community, post } = await setup();
    await join(commenter, community);
    await prisma.communityRestriction.create({
      data: { communityId: community.id, userId: commenter.id, moderatorId: author.id, type },
    });

    expectFail(await createComment(commenter.id, { postId: post.id, body: "Hi" }), "FORBIDDEN");
  });

  it("allows commenting again once a mute has expired", async () => {
    const { author, commenter, community, post } = await setup();
    await prisma.communityRestriction.create({
      data: {
        communityId: community.id,
        userId: commenter.id,
        moderatorId: author.id,
        type: "MUTE",
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    expectOk(await createComment(commenter.id, { postId: post.id, body: "I'm back" }));
  });

  it("validates the body against COMMENT_LIMITS", async () => {
    const { commenter, post } = await setup();
    expectFail(await createComment(commenter.id, { postId: post.id, body: "   " }), "INVALID");
    expectFail(
      await createComment(commenter.id, { postId: post.id, body: "x".repeat(COMMENT_LIMITS.bodyMax + 1) }),
      "INVALID"
    );
  });
});

describe("editComment / deleteComment", () => {
  it("keeps edit history and only lets the author edit", async () => {
    const { author, commenter, post } = await setup();
    const comment = await makeComment(commenter, post, "First draft");

    expectFail(await editComment(author.id, comment.id, { body: "Not mine" }), "FORBIDDEN");
    expectOk(await editComment(commenter.id, comment.id, { body: "Second draft" }));

    expect((await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).body).toBe("Second draft");
    expect(await prisma.commentEditHistory.findMany({ where: { commentId: comment.id } })).toEqual([
      expect.objectContaining({ previousBody: "First draft" }),
    ]);
  });

  it("stores the editor's document in the comment subset, with plain text in body, and keeps the old one in history (#156)", async () => {
    const { commenter, post } = await setup();
    const content = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Heads up" }] },
        { type: "paragraph", content: [{ type: "text", text: "bold", marks: [{ type: "bold" }] }] },
      ],
    };
    const { commentId } = expectOk(await createComment(commenter.id, { postId: post.id, content }));
    const created = await prisma.comment.findUniqueOrThrow({ where: { id: commentId } });
    expect(created.body).toBe("Heads up\n\nbold");
    // Headings aren't part of comments: kept as a paragraph.
    expect(created.content).toEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Heads up" }] },
        { type: "paragraph", content: [{ type: "text", text: "bold", marks: [{ type: "bold" }] }] },
      ],
    });

    const next = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Edited" }] }] };
    expectOk(await editComment(commenter.id, commentId, { content: next }));
    expect(await prisma.comment.findUniqueOrThrow({ where: { id: commentId } })).toMatchObject({ body: "Edited", content: next });
    expect(await prisma.commentEditHistory.findMany({ where: { commentId } })).toEqual([
      expect.objectContaining({ previousBody: "Heads up\n\nbold", previousContent: created.content }),
    ]);

    const [shown] = expectOk(await getPostComments(post.id, null)).items;
    expect(shown).toMatchObject({ body: "Edited", content: next });
  });

  it("hides the body of deleted comments but keeps them in the thread", async () => {
    const { author, commenter, post } = await setup();
    const comment = await makeComment(commenter, post, "Regrettable");

    expectFail(await deleteComment(author.id, comment.id), "FORBIDDEN");
    expectOk(await deleteComment(commenter.id, comment.id));

    const [shown] = expectOk(await getPostComments(post.id, null)).items;
    expect(shown).toMatchObject({ id: comment.id, isDeleted: true, body: null });
    expectFail(await editComment(commenter.id, comment.id, { body: "Undo" }), "NOT_FOUND");
  });
});

describe("setCommentVote (web and API, #201)", () => {
  it("moves the author's comment karma, but not for self-votes", async () => {
    const { author, commenter, post } = await setup();
    const comment = await makeComment(commenter, post);
    const karma = async () => (await prisma.user.findUniqueOrThrow({ where: { id: commenter.id } })).commentKarma;

    expectOk(await setCommentVote(author.id, comment.id, 1));
    expect(await karma()).toBe(1);
    expectOk(await setCommentVote(author.id, comment.id, -1));
    expect(await karma()).toBe(-1);
    expectOk(await setCommentVote(commenter.id, comment.id, 0)); // clears the self-vote
    expect(await karma()).toBe(-1);

    expect(await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).toMatchObject({
      upvotes: 0,
      downvotes: 1,
    });
  });
});

describe("saving, reporting and blocking", () => {
  it("sets the saved state, and the same value twice changes nothing (#370)", async () => {
    const { author, commenter, post } = await setup();
    const comment = await makeComment(commenter, post);

    for (const saved of [true, true, false, false]) {
      expect(expectOk(await setCommentSaved(author.id, comment.id, saved))).toEqual({ saved });
      expect(expectOk(await getPostComments(post.id, author.id)).items[0].isSaved).toBe(saved);
    }
  });

  it("files a report against the comment's author in its community", async () => {
    const { author, commenter, community, post } = await setup();
    const comment = await makeComment(commenter, post);

    expectOk(await reportComment(author.id, comment.id, { category: "SPAM", note: "  spam  " }));

    expect(await prisma.report.findMany()).toEqual([
      expect.objectContaining({
        reporterId: author.id,
        reportedUserId: commenter.id,
        communityId: community.id,
        commentId: comment.id,
        category: "SPAM",
        customReason: "spam",
        status: "PENDING",
        platformStatus: "PENDING",
      }),
    ]);
  });

  it("marks comments from blocked users as hidden for the blocker only", async () => {
    const { author, commenter, post } = await setup();
    await makeComment(commenter, post);
    await prisma.userBlock.create({ data: { blockerId: author.id, blockedId: commenter.id } });

    expect(expectOk(await getPostComments(post.id, author.id)).items[0].isHidden).toBe(true);
    expect(expectOk(await getPostComments(post.id, null)).items[0].isHidden).toBe(false);
  });
});
