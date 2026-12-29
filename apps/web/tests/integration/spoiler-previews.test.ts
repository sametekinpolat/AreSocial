import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { collectUserData } from "@/lib/data-export/collect";
import { fillPreviewTexts } from "@/lib/preview-text";
import { createComment, editComment, getComment, setCommentSaved } from "@/lib/services/comments";
import { getModerationContext } from "@/lib/moderation/permissions";
import { getPanelContent } from "@/lib/services/moderated-content";
import { listNotifications } from "@/lib/services/notifications";
import { createPost, getCommunityPosts, getPost, updatePost } from "@/lib/services/posts";
import { getSavedCommentsPage, getSavedPostsPage, setPostSaved } from "@/lib/services/saved";
import { search } from "@/lib/services/search";
import { getProfileCommentsPage } from "@/lib/services/users";
import { markdownToDoc } from "@aresocial/shared/rich-text/markdown";
import { toPlainText } from "@aresocial/shared/rich-text/plain-text";
import { parseSearchParams } from "@aresocial/shared/validations/search";
import { expectOk, join, makeCommunity, makePost, makeUser } from "./factories";

/** Text marked as a spoiler stays hidden wherever only plain text is shown (#418). */

const SECRET = "zanzibar";
const text = (t: string, hidden = false) => ({ type: "text", text: t, ...(hidden ? { marks: [{ type: "spoiler" }] } : {}) });
const doc = (...content: unknown[]) => ({ type: "doc", content: [{ type: "paragraph", content }] });
const withSpoiler = () => doc(text("Great film. "), text(`They meet in ${SECRET}`, true), text(" at last"));
const PREVIEW = "Great film. [spoiler] at last";
const FULL = `Great film. They meet in ${SECRET} at last`;

let ip = 1;
const find = async (q: string, type: "posts" | "comments") =>
  expectOk(await search(parseSearchParams({ q, type }), { viewerId: null, ip: `10.41.8.${ip++}` }));

async function setup() {
  const author = await makeUser();
  const reader = await makeUser();
  const community = await makeCommunity(author);
  await join(reader, community);
  const { postId } = expectOk(await createPost(author.id, { title: "Just saw it", content: withSpoiler(), communityId: community.id }));
  // The reader answers, so the author is notified.
  const { commentId } = expectOk(await createComment(reader.id, { postId, content: withSpoiler() }));
  return { author, reader, community, postId, commentId };
}

const storedPost = (id: string) => prisma.post.findUniqueOrThrow({ where: { id } });
const storedComment = (id: string) => prisma.comment.findUniqueOrThrow({ where: { id } });

describe("previews of text with a spoiler", () => {
  it("hides it on post cards, and not on the post page", async () => {
    const { author, community, postId } = await setup();
    expectOk(await setPostSaved(author.id, postId, true));

    const [card] = await getCommunityPosts(community.id, "new", null);
    const saved = expectOk(await getSavedPostsPage(author.id)).items[0];
    for (const c of [card, saved]) {
      expect(c).toMatchObject({ title: "Just saw it", excerpt: PREVIEW, body: null, content: null });
      expect(JSON.stringify(c)).not.toContain(SECRET);
    }

    // The page hides it in the document; the app shows the excerpt while that loads.
    const page = await getPost(postId, null);
    expect(page?.excerpt).toBe(PREVIEW);
    expect(JSON.stringify(page?.content)).toContain(SECRET);
  });

  it("hides it in profile comments, saved comments and notifications", async () => {
    const { author, reader, commentId } = await setup();
    expectOk(await setCommentSaved(author.id, commentId, true));

    const profile = expectOk(await getProfileCommentsPage(reader.username!, null));
    expect(profile.items[0].body).toBe(PREVIEW);
    expect(expectOk(await getSavedCommentsPage(author.id)).items[0].body).toBe(PREVIEW);

    const notifications = await listNotifications(author.id);
    expect(JSON.stringify([profile, notifications])).not.toContain(SECRET);
    // Clients read the excerpt as Markdown.
    expect(toPlainText(markdownToDoc(notifications[0].excerpt!))).toBe(PREVIEW);
    // The thread still has the document, to reveal it.
    expect(JSON.stringify((await getComment(commentId, null))?.content)).toContain(SECRET);
  });

  it.each([
    ["followed by a colon", [text("x", true), text(": Vader")], "[spoiler]: Vader"],
    ["followed by brackets", [text("x", true), text("(y)")], "[spoiler](y)"],
    ["the whole comment", [text("x", true)], "[spoiler]"],
    ["at the 280-character cut", [text("a".repeat(275)), text("x", true)], "a".repeat(275)],
  ])("shows the marker as typed in notifications: %s", async (_, content, shown) => {
    const { author, reader, postId } = await setup();
    const { commentId } = expectOk(await createComment(reader.id, { postId, content: doc(...content) }));
    const n = (await listNotifications(author.id)).find((item) => item.commentId === commentId);
    expect(toPlainText(markdownToDoc(n!.excerpt!))).toBe(shown);
  });

  it("is found by its hidden words, without showing them", async () => {
    const { postId, commentId } = await setup();
    const posts = await find(SECRET, "posts");
    const comments = await find(SECRET, "comments");
    if (posts.type !== "posts" || comments.type !== "comments") throw new Error("wrong result type");

    const post = posts.items.find((p) => p.id === postId)!;
    const comment = comments.items.find((c) => c.id === commentId)!;
    expect(post.highlight.snippet!.map((s) => s.text).join("")).toContain("[spoiler]");
    expect(comment.snippet.map((s) => s.text).join("")).toBe(PREVIEW);
    expect(JSON.stringify([post, comment])).not.toContain(SECRET);
  });

  it("follows edits that add, change and remove a spoiler", async () => {
    const { author, reader, postId, commentId } = await setup();
    const edit = async (content: unknown) => {
      expectOk(await updatePost(author.id, postId, { title: "Just saw it", content }));
      expectOk(await editComment(reader.id, commentId, { content }));
      const [post, comment] = [await storedPost(postId), await storedComment(commentId)];
      expect(comment.previewText).toBe(post.previewText);
      return post.previewText;
    };
    expect(await edit(doc(text("Now "), text("this", true)))).toBe("Now [spoiler]");
    expect(await edit(doc(text("Nothing hidden")))).toBeNull();
    expect((await getPost(postId, null))?.excerpt).toBe("Nothing hidden");
    expect(await edit(doc(text("again", true)))).toBe("[spoiler]");
  });

  it("keeps the full text for moderators and the data export", async () => {
    const { reader, community, commentId } = await setup();
    const panel = await getPanelContent(community.id, await getModerationContext(community.ownerId!, community.id));
    expect(JSON.stringify(panel)).toContain(FULL);
    const exported = await collectUserData(reader.id);
    expect(JSON.stringify(exported)).toContain(FULL);
    expect((await storedComment(commentId)).body).toBe(FULL);
  });
});

describe("posts and comments from before previewText", () => {
  /** The migration's own statements that hide existing spoilers. */
  const hideExisting = readFileSync("prisma/migrations/20270118090000_preview_text/migration.sql", "utf8")
    .split(";")
    .filter((statement) => statement.includes("UPDATE "));

  it("are hidden by the migration, then get their preview from the script", async () => {
    const { author, community, postId, commentId } = await setup();
    const plain = await makePost(author, community);
    await prisma.post.updateMany({ data: { previewText: null } });
    await prisma.comment.updateMany({ data: { previewText: null } });
    const before = [await storedPost(postId), await storedComment(commentId)];

    expect(hideExisting).toHaveLength(2);
    for (const statement of hideExisting) await prisma.$executeRawUnsafe(statement);
    expect((await storedPost(postId)).previewText).toBe("[spoiler]");
    expect((await storedComment(commentId)).previewText).toBe("[spoiler]");
    expect((await storedPost(plain.id)).previewText).toBeNull();

    const filled = await fillPreviewTexts();
    expect(filled.posts).toBeGreaterThanOrEqual(1);
    expect(filled.comments).toBeGreaterThanOrEqual(1);
    const after = [await storedPost(postId), await storedComment(commentId)];
    expect(after.map((row) => row.previewText)).toEqual([PREVIEW, PREVIEW]);
    expect(after.map((row) => row.updatedAt)).toEqual(before.map((row) => row.updatedAt));
    expect((await storedPost(plain.id)).previewText).toBeNull();

    expect(await fillPreviewTexts()).toEqual({ posts: 0, comments: 0 });
  });

  it("lose a preview that an older version left behind", async () => {
    const { author, community } = await setup();
    const post = await makePost(author, community);
    // An older version saved the post without knowing about the column.
    await prisma.post.update({ where: { id: post.id }, data: { previewText: "old [spoiler]" } });
    await fillPreviewTexts();
    expect((await storedPost(post.id)).previewText).toBeNull();
  });
});
