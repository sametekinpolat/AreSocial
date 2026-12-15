import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { cancelAccountDeletion, requestAccountDeletion } from "@/lib/services/account-deletion";
import { deletePost, getCommunityPostsPage, getHomeFeedPage, getPost } from "@/lib/services/posts";
import { getProfileCommentsPage, getProfileForApi, getProfilePostsPage } from "@/lib/services/users";
import { getCommunityOverview, sendInvite } from "@/lib/services/communities";
import { listNotifications } from "@/lib/services/notifications";
import { getSavedCommentsPage, setPostSaved } from "@/lib/services/saved";
import { getPostComments, setCommentSaved } from "@/lib/services/comments";
import { search, searchSuggestions } from "@/lib/services/search";
import { parseSearchParams } from "@aresocial/shared/validations/search";
import { ACCOUNT_BEING_DELETED } from "@aresocial/shared/validations/account-deletion";
import { expectFail, expectOk, join, makeComment, makeCommunity, makeModerator, makePost, makeUser } from "./factories";
import { PASSWORD, makeAppUser } from "./api-helpers";

/** Deleting your account, part two (#144): how a pending account's content and profile show. */

/** Marks the account as waiting for deletion, as a request would. */
async function pend(user: { id: string }, removesContent: boolean) {
  await prisma.user.update({
    where: { id: user.id },
    data: { deletionScheduledAt: new Date(Date.now() + 30 * 86_400_000), deletionRemovesContent: removesContent },
  });
}

let ipSeq = 0;
const viewer = (u: { id: string } | null) => ({ viewerId: u?.id ?? null, ip: `10.9.0.${(ipSeq++ % 250) + 1}` });

/** An author with a post and a comment, a community, a reader who replied to both. */
async function scene() {
  const owner = await makeUser();
  const community = await makeCommunity(owner);
  const author = await makeUser();
  const reader = await makeUser();
  await join(author, community);
  await join(reader, community);
  const post = await makePost(author, community, "Zebracrossing meetup");
  const comment = await makeComment(author, post, "Zebracrossing comment");
  const replyToPost = await makeComment(reader, post, "Reply to the post");
  const replyToComment = await makeComment(reader, post, "Reply to the comment", comment.id);
  return { owner, community, author, reader, post, comment, replyToPost, replyToComment };
}

const ids = (items: { id: string }[]) => items.map((i) => i.id);

describe("content kept (author shown as [deleted])", () => {
  it("shows posts with no author name, link or id", async () => {
    const { author, reader, post, community } = await scene();
    await pend(author, false);

    const card = await getPost(post.id, reader.id);
    expect(card).toMatchObject({ authorHandle: "[deleted]", authorName: "[deleted]", authorUsername: null, authorId: "" });
    expect(ids(expectOk(await getHomeFeedPage(reader.id)).items)).toContain(post.id);
    expect(ids(expectOk(await getCommunityPostsPage(community.id, "new", reader.id)).items)).toContain(post.id);
  });

  it("shows comments with their text but no author", async () => {
    const { author, reader, post, comment, replyToComment } = await scene();
    await pend(author, false);

    const { items } = expectOk(await getPostComments(post.id, reader.id, { sort: "old" }));
    const shown = items.find((c) => c.id === comment.id)!;
    expect(shown).toMatchObject({
      body: "Zebracrossing comment",
      isDeleted: false,
      authorHandle: "[deleted]",
      authorUsername: null,
      authorId: "",
      authorKarma: 0,
    });
    expect(ids(items)).toContain(replyToComment.id);
  });

  it("finds posts in search without the author", async () => {
    const { author, reader, post } = await scene();
    const before = await prisma.user.findUniqueOrThrow({ where: { id: author.id } });
    await pend(author, false);

    const posts = expectOk(await search(parseSearchParams({ q: "zebracrossing" }), viewer(reader)));
    if (posts.type !== "posts") throw new Error(posts.type);
    expect(posts.items.find((p) => p.id === post.id)).toMatchObject({ authorHandle: "[deleted]", authorUsername: null });

    const comments = expectOk(await search(parseSearchParams({ q: "zebracrossing", type: "comments" }), viewer(reader)));
    if (comments.type !== "comments") throw new Error(comments.type);
    expect(comments.items).toHaveLength(1);
    expect(comments.items[0].author).toEqual({ username: null, image: null, badge: null });

    // "by:" no longer finds them: it would list a [deleted] account's content.
    const byAuthor = expectOk(await search(parseSearchParams({ q: `by:${before.username}` }), viewer(reader)));
    expect(byAuthor.operators.some((o) => o.kind === "author")).toBe(false);
  });
});

describe("content removed", () => {
  it("hides posts everywhere, and a direct link finds nothing", async () => {
    const { author, reader, post, community } = await scene();
    await pend(author, true);

    expect(await getPost(post.id, reader.id)).toBeNull();
    expect(ids(expectOk(await getHomeFeedPage(reader.id)).items)).not.toContain(post.id);
    expect(ids(expectOk(await getCommunityPostsPage(community.id, "new", reader.id)).items)).not.toContain(post.id);
    const found = expectOk(await search(parseSearchParams({ q: "zebracrossing" }), viewer(reader)));
    expect(found.items).toHaveLength(0);
    const suggested = expectOk(await searchSuggestions({ q: "zebracrossing", nsfw: false }, viewer(reader)));
    expect(suggested.posts).toHaveLength(0);
    expectFail(await setPostSaved(reader.id, post.id, true), "NOT_FOUND");
  });

  it("shows comments as [removed] and keeps the replies under them", async () => {
    const { owner, author, reader, community, comment } = await scene();
    // A comment by the leaving user on someone else's post, with a reply.
    const other = await makePost(owner, community, "Another post");
    const theirs = await makeComment(author, other, "Leaving soon");
    const reply = await makeComment(reader, other, "Reply stays", theirs.id);
    await pend(author, true);

    const { items } = expectOk(await getPostComments(other.id, reader.id, { sort: "old" }));
    expect(items.find((c) => c.id === theirs.id)).toMatchObject({
      isDeleted: true,
      body: null,
      authorId: "",
      authorUsername: null,
    });
    expect(items.find((c) => c.id === reply.id)).toMatchObject({ body: "Reply stays", isDeleted: false });
    expect(await getPost(other.id, reader.id)).toMatchObject({ commentCount: 1 });

    const comments = expectOk(await search(parseSearchParams({ q: "leaving", type: "comments" }), viewer(reader)));
    expect(comments.items).toHaveLength(0);
    expectFail(await setCommentSaved(reader.id, comment.id, true), "NOT_FOUND");
  });

  it("drops saved items and notification excerpts", async () => {
    const { author, reader, community } = await scene();
    const readersPost = await makePost(reader, community, "Reader's post");
    const reply = await makeComment(author, readersPost, "A reply to the reader");
    expectOk(await setCommentSaved(reader.id, reply.id, true));
    await pend(author, true);

    expect(expectOk(await getSavedCommentsPage(reader.id)).items).toHaveLength(0);
    const [note] = (await listNotifications(reader.id)).filter((n) => n.type === "REPLY");
    expect(note).toMatchObject({ actorHandle: "[deleted]", actorUsername: null, excerpt: null });
  });
});

describe("the account itself", () => {
  it("has a 'being deleted' profile on the API", async () => {
    const { author, reader } = await scene();
    const { username } = await prisma.user.findUniqueOrThrow({ where: { id: author.id } });
    await pend(author, false);

    for (const result of [
      await getProfileForApi(username!, reader.id),
      await getProfilePostsPage(username!, reader.id),
      await getProfileCommentsPage(username!, reader.id),
    ]) {
      expect(result).toMatchObject({ ok: false, code: "NOT_FOUND", error: ACCOUNT_BEING_DELETED });
    }
  });

  it("is left out of people search, quick search, moderator lists and invites", async () => {
    const { owner, community } = await scene();
    const leaving = await makeUser({ username: `quokka_${Date.now().toString(36)}` });
    await makeModerator(leaving, community);
    const other = await makeCommunity(owner);
    const people = async () => {
      const r = expectOk(await search(parseSearchParams({ q: "quokka", type: "users" }), viewer(owner)));
      return r.items.length;
    };
    expect(await people()).toBe(1);
    await pend(leaving, false);

    expect(await people()).toBe(0);
    const suggested = expectOk(await searchSuggestions({ q: "quokka", nsfw: false }, viewer(owner)));
    expect(suggested.users).toHaveLength(0);
    const overview = await getCommunityOverview(community.name, owner.id);
    expect(overview!.moderators.map((m) => m.userId)).not.toContain(leaving.id);
    expectFail(
      await sendInvite(owner.id, { communityId: other.id, communityName: other.name, inviteeUsername: leaving.username }),
      "NOT_FOUND"
    );
  });
});

describe("cancelling", () => {
  it("puts everything back, and posts deleted before stay deleted", async () => {
    const author = await makeAppUser();
    const reader = await makeUser();
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    await join(author, community);
    const kept = await makePost(author, community, "Kept post");
    const gone = await makePost(author, community, "Deleted earlier");
    const comment = await makeComment(author, kept, "Back again");
    expectOk(await deletePost(author.id, gone.id));

    expectOk(await requestAccountDeletion(author.id, { confirmUsername: author.username, password: PASSWORD, removeContent: true }));
    expect(await getPost(kept.id, reader.id)).toBeNull();

    expectOk(await cancelAccountDeletion(author.id));
    expect(await getPost(kept.id, reader.id)).toMatchObject({ authorUsername: author.username, authorId: author.id });
    expect(await getPost(gone.id, reader.id)).toBeNull();
    const { items } = expectOk(await getPostComments(kept.id, reader.id));
    expect(items.find((c) => c.id === comment.id)).toMatchObject({ body: "Back again", authorUsername: author.username });
    expect(expectOk(await getProfileForApi(author.username!, reader.id)).user.username).toBe(author.username);
  });
});
