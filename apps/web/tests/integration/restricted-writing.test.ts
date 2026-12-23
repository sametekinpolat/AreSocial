import { describe, expect, it } from "vitest";
import { formatDateTime } from "@aresocial/shared/event-time";
import { prisma } from "@/lib/prisma";
import { createComment, deleteComment, editComment, setCommentVote } from "@/lib/services/comments";
import { getUserCommunities, sendInvite } from "@/lib/services/communities";
import { createEvent, setRsvp } from "@/lib/services/events";
import { restrictUser, revokeRestriction } from "@/lib/services/moderation";
import { createPost, deletePost, setPostVote, updatePost } from "@/lib/services/posts";
import { COMMUNITY_CLOSED_MESSAGE } from "@/lib/services/community-access";
import { POST as createPostRoute } from "@/app/api/v1/posts/route";
import { PATCH as editPostRoute } from "@/app/api/v1/posts/[id]/route";
import { POST as createCommentRoute } from "@/app/api/v1/posts/[id]/comments/route";
import { PATCH as editCommentRoute } from "@/app/api/v1/comments/[id]/route";
import { ctx, json, makeAppUser, patchJson, postJson, tokenFor } from "./api-helpers";
import { expectOk, hoursFromNow, makeComment, makeCommunity, makeImageUpload, makeModerator, makePost, makeUser } from "./factories";

/** What a ban or a mute stops (#400): everything that adds or changes content, and nothing else. */

const MESSAGE = {
  BAN: "You are banned from this community.",
  MUTE: "You are muted in this community and can't post or comment.",
} as const;
type Kind = keyof typeof MESSAGE;

const refusedWith = (error: string) => ({ ok: false, code: "FORBIDDEN", error });
const refused = (type: Kind) => refusedWith(MESSAGE[type]);

it("says until when and why, for the restriction that lasts longest (#537)", async () => {
  const w = await setup();
  const comment = () => createComment(w.writer.id, { postId: w.post.id, body: "One more" });
  const row = { communityId: w.community.id, userId: w.writer.id, moderatorId: w.owner.id };
  const expiresAt = new Date(Date.now() + 86_400_000);
  await prisma.communityRestriction.create({ data: { ...row, type: "MUTE", expiresAt, reason: "Spam" } });
  expect(await comment()).toMatchObject(refusedWith(`${MESSAGE.MUTE} This ends on ${formatDateTime(expiresAt)}. Reason: Spam`));
  await prisma.communityRestriction.create({ data: { ...row, type: "MUTE", reason: "More spam" } });
  expect(await comment()).toMatchObject(refusedWith(`${MESSAGE.MUTE} Reason: More spam`));
  await prisma.communityRestriction.create({ data: { ...row, type: "BAN", reason: "Threats" } });
  expect(await comment()).toMatchObject(refusedWith(`${MESSAGE.BAN} Reason: Threats`));
  // Refusals that aren't about writing use the same words.
  expect(await setPostVote(w.writer.id, w.post.id, 1)).toMatchObject(refusedWith(`${MESSAGE.BAN} Reason: Threats`));
});

/** `writer` moderates posts, so they could also announce events. */
async function setup() {
  const owner = await makeAppUser();
  const writer = await makeAppUser();
  const community = await makeCommunity(owner);
  await makeModerator(writer, community, { canManagePosts: true });
  const post = await makePost(writer, community);
  const comment = await makeComment(writer, post);
  return { owner, writer, community, post, comment };
}
type World = Awaited<ReturnType<typeof setup>>;

const restrict = ({ owner, writer, community }: World, type: Kind, expiresAt: Date | null = null) =>
  prisma.communityRestriction.create({
    data: { communityId: community.id, userId: writer.id, moderatorId: owner.id, type, expiresAt },
  });

const eventIn = (community: { id: string; name: string }) => ({
  communityId: community.id,
  communityName: community.name,
  title: "Study night",
  description: "",
  startTime: hoursFromNow(24),
  endTime: hoursFromNow(26),
});

const WRITES = {
  "new post": (w: World) => createPost(w.writer.id, { title: "One more", body: "", communityId: w.community.id }),
  "new comment": (w: World) => createComment(w.writer.id, { postId: w.post.id, body: "One more" }),
  "new event": (w: World) => createEvent(w.writer.id, eventIn(w.community)),
  "post edit": (w: World) => updatePost(w.writer.id, w.post.id, { title: "Edited title", body: "Edited" }),
  "comment edit": (w: World) => editComment(w.writer.id, w.comment.id, { body: "Edited" }),
};
const writes = Object.entries(WRITES);

describe.each(["BAN", "MUTE"] as const)("an active %s", (type) => {
  it.each(writes)("refuses a %s", async (_, write) => {
    const w = await setup();
    await restrict(w, type);

    expect(await write(w)).toMatchObject(refused(type));

    expect(await prisma.post.count()).toBe(1);
    expect(await prisma.comment.count()).toBe(1);
    expect(await prisma.event.count()).toBe(0);
  });

  it("leaves the text, media and edit history alone when it refuses an edit", async () => {
    const w = await setup();
    const [kept, added] = [await makeImageUpload(w.writer), await makeImageUpload(w.writer)];
    const { postId } = expectOk(
      await createPost(w.writer.id, { title: "With a photo", body: "", communityId: w.community.id, media: { kind: "photos", uploadIds: [kept.id] } })
    );
    const read = async () => ({
      post: await prisma.post.findUniqueOrThrow({ where: { id: postId }, include: { media: { select: { id: true } } } }),
      comment: await prisma.comment.findUniqueOrThrow({ where: { id: w.comment.id } }),
      history: [await prisma.postEditHistory.count(), await prisma.commentEditHistory.count()],
    });
    const before = await read();
    expect(before.post.media).toEqual([{ id: kept.id }]);
    await restrict(w, type);

    for (const media of [{ kind: "photos", uploadIds: [added.id] }, { kind: "link", url: "https://example.com" }, null]) {
      expect(await updatePost(w.writer.id, postId, { title: "Swapped", body: "Swapped", media })).toMatchObject(refused(type));
    }
    expect(await editComment(w.writer.id, w.comment.id, { body: "Swapped" })).toMatchObject(refused(type));

    expect(await read()).toEqual(before);
  });

  it("still lets people delete their own posts and comments", async () => {
    const w = await setup();
    await restrict(w, type);
    expectOk(await deleteComment(w.writer.id, w.comment.id));
    expectOk(await deletePost(w.writer.id, w.post.id));
  });

  it("has no effect in another community", async () => {
    const w = await setup();
    await restrict(w, type);
    const community = await makeCommunity(w.owner);
    await makeModerator(w.writer, community, { canManagePosts: true });
    const post = await makePost(w.writer, community);
    const comment = await makeComment(w.writer, post);
    for (const [, write] of writes) expectOk<unknown>(await write({ ...w, community, post, comment }));
  });

  it("keeps the community in the composer's list, which the app's sidebar shares", async () => {
    const w = await setup();
    await restrict(w, type);
    expect(await getUserCommunities(w.writer.id, undefined, { postable: true })).toEqual([{ id: w.community.id, name: w.community.name }]);
  });

  it("answers FORBIDDEN with the same message over the API", async () => {
    const w = await setup();
    await restrict(w, type);
    const token = await tokenFor(w.writer);
    const responses = [
      await createPostRoute(postJson("/api/v1/posts", { title: "One more", body: "", communityId: w.community.id }, { token }), ctx()),
      await editPostRoute(patchJson(`/api/v1/posts/${w.post.id}`, { title: "Edited title", body: "" }, { token }), ctx({ id: w.post.id })),
      await createCommentRoute(postJson(`/api/v1/posts/${w.post.id}/comments`, { body: "Hi" }, { token }), ctx({ id: w.post.id })),
      await editCommentRoute(patchJson(`/api/v1/comments/${w.comment.id}`, { body: "Edited" }, { token }), ctx({ id: w.comment.id })),
    ];
    for (const response of responses) {
      const { error } = await json<{ error: { code: string; message: string } }>(response, 403);
      expect(error).toMatchObject({ code: "FORBIDDEN", message: MESSAGE[type] });
    }
  });
});

describe("a mute", () => {
  it.each(writes)("allows a %s again once it expires", async (_, write) => {
    const w = await setup();
    await restrict(w, "MUTE", new Date(Date.now() - 1000));
    expectOk<unknown>(await write(w));
  });

  it("allows writing again once a moderator lifts it", async () => {
    const w = await setup();
    expectOk(await restrictUser(w.owner.id, { targetUsername: w.writer.username!, communityId: w.community.id, type: "MUTE" }));
    for (const [, write] of writes) expect(await write(w)).toMatchObject(refused("MUTE"));

    const { id } = await prisma.communityRestriction.findFirstOrThrow({ where: { userId: w.writer.id } });
    expectOk(await revokeRestriction(w.owner.id, id, w.community.id));
    for (const [, write] of writes) expectOk<unknown>(await write(w));
  });

  it("doesn't stop votes, RSVPs or invites", async () => {
    const w = await setup();
    const post = await makePost(w.owner, w.community);
    const comment = await makeComment(w.owner, post);
    const { eventId } = expectOk(await createEvent(w.owner.id, eventIn(w.community)));
    const friend = await makeUser();
    await restrict(w, "MUTE");

    expectOk(await setPostVote(w.writer.id, post.id, 1));
    expectOk(await setCommentVote(w.writer.id, comment.id, 1));
    expectOk(await setRsvp(w.writer.id, eventId, true));
    expectOk(await sendInvite(w.writer.id, { communityId: w.community.id, communityName: w.community.name, inviteeUsername: friend.username }));
  });
});

describe("which message wins", () => {
  it.each([["BAN", "MUTE"], ["MUTE", "BAN"]] as const)("the ban's, with a %s and then a %s", async (first, second) => {
    const w = await setup();
    await restrict(w, first);
    await restrict(w, second);
    for (const [, write] of writes) expect(await write(w)).toMatchObject(refused("BAN"));
  });

  it("the closed community's, over a ban", async () => {
    const w = await setup();
    await restrict(w, "BAN");
    await prisma.community.update({ where: { id: w.community.id }, data: { status: "CLOSED" } });
    for (const [, write] of writes) expect(await write(w)).toMatchObject({ code: "FORBIDDEN", error: COMMUNITY_CLOSED_MESSAGE });
  });
});
