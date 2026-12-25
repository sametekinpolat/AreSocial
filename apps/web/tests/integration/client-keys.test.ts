import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import type { CreateEventResponse, StreamEvent } from "@aresocial/shared/api";
import type { CommentData } from "@aresocial/shared/comments";
import type { DraftChanged } from "@aresocial/shared/client-key";
import type { FeedPostData } from "@aresocial/shared/posts";
import { POST as createEventRoute } from "@/app/api/v1/communities/[name]/events/route";
import { POST as createCommentRoute } from "@/app/api/v1/posts/[id]/comments/route";
import { POST as createPostRoute } from "@/app/api/v1/posts/route";
import { enqueueEventNotifications } from "@/lib/media/queue";
import { prisma } from "@/lib/prisma";
import { listen } from "@/lib/realtime/bus";
import { createComment, deleteComment } from "@/lib/services/comments";
import { createEvent, notifyEventMembers } from "@/lib/services/events";
import { deleteMessage, getConversation, replyInConversation, sendMessage } from "@/lib/services/messages";
import { createPost, deletePost, updatePost } from "@/lib/services/posts";
import { ctx, json, makeAppUser, postJson, tokenFor } from "./api-helpers";
import { expectFail, expectOk, hoursFromNow, join, makeCommunity, makeImageUpload, makePost, makeUser } from "./factories";

/** Safe retries (#369): the same key never creates a second post, comment, message or event. */

// The fan-out runs on the worker (#204); tests run it by calling notifyEventMembers.
vi.mock("@/lib/media/queue", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/queue")>()),
  enqueueEventNotifications: vi.fn(async () => {}),
}));

async function setup() {
  const owner = await makeUser();
  const member = await makeUser();
  const community = await makeCommunity(owner);
  await join(member, community);
  return { owner, member, community, clientKey: randomUUID() as string };
}
const origins = (action: "POST_CREATE" | "COMMENT_CREATE" | "MESSAGE_SEND") => prisma.contentOrigin.count({ where: { action } });

describe("posts", () => {
  it("answers a repeat with the first post, with one self-vote and one origin record", async () => {
    const { member, community, clientKey } = await setup();
    const input = { title: "Exam tips", body: "Bring coffee", communityId: community.id, clientKey };
    const first = expectOk(await createPost(member.id, input));
    expect(expectOk(await createPost(member.id, input))).toEqual({ postId: first.postId });

    expect(await prisma.post.count()).toBe(1);
    expect(await prisma.postVote.count()).toBe(1);
    expect(await origins("POST_CREATE")).toBe(1);
  });

  it("creates one post for several requests at once", async () => {
    const { member, community, clientKey } = await setup();
    const photo = await makeImageUpload(member);
    const input = { title: "Exam tips", communityId: community.id, clientKey, media: { kind: "photos", uploadIds: [photo.id] } };
    const results = await Promise.all([1, 2, 3, 4].map(() => createPost(member.id, input)));
    expect(new Set(results.map((r) => expectOk(r).postId)).size).toBe(1);
    expect(results.some((r) => r.ok && r.data.draftChanged)).toBe(false);
    expect(await prisma.post.count()).toBe(1);
  });

  it("answers a repeat with photos, a link or a flair, and after the author was banned", async () => {
    const { owner, member, community } = await setup();
    const [a, b] = [await makeImageUpload(member), await makeImageUpload(member)];
    const flair = await prisma.postFlair.create({ data: { communityId: community.id, name: "Exam" } });
    const content = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hi", marks: [{ type: "bold" }] }] }] };
    const drafts = [
      { media: { kind: "photos", uploadIds: [b.id, a.id], captions: ["Kite", " "] }, flairId: flair.id },
      { media: { kind: "link", url: "example.com", preview: false }, content, bodyLength: 2 },
      { media: { kind: "link", url: "https://example.com/a" } },
    ].map((draft) => ({ title: "A post", communityId: community.id, clientKey: randomUUID(), ...draft }));
    const ids: string[] = [];
    for (const draft of drafts) ids.push(expectOk(await createPost(member.id, draft)).postId);

    await prisma.communityRestriction.create({ data: { communityId: community.id, userId: member.id, moderatorId: owner.id, type: "BAN" } });
    for (const [i, draft] of drafts.entries()) expect(expectOk(await createPost(member.id, draft))).toEqual({ postId: ids[i] });
    expect(await prisma.post.count()).toBe(3);
  });

  it("says when the draft changed since, and leaves the saved post alone", async () => {
    const { owner, member, community, clientKey } = await setup();
    const other = await makeCommunity(owner);
    const photo = await makeImageUpload(member);
    const bold = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello", marks: [{ type: "bold" }] }] }] };
    const input = { title: "Exam tips", body: "Hello", communityId: community.id, clientKey };
    const { postId } = expectOk(await createPost(member.id, input));
    const before = await prisma.post.findUniqueOrThrow({ where: { id: postId } });

    for (const change of [
      { title: "Exam tips!" },
      { body: "Hello all" },
      { content: bold, body: undefined, bodyLength: 5 },
      { media: { kind: "link", url: "https://example.com" } },
      { media: { kind: "photos", uploadIds: [photo.id] } },
      { communityId: other.id },
    ]) {
      expect(expectOk(await createPost(member.id, { ...input, ...change }))).toEqual({ postId, draftChanged: true });
    }
    expect(await prisma.post.findUniqueOrThrow({ where: { id: postId } })).toEqual(before);
    // Saving the changed draft over it: photos the first try never had can be added.
    expectOk(await updatePost(member.id, postId, { title: "Exam tips!", body: "Hello", media: { kind: "photos", uploadIds: [photo.id] }, flairId: "" }));
    expect(await prisma.post.count()).toBe(1);
  });

  it("doesn't bring back a post that was removed", async () => {
    const { member, community, clientKey } = await setup();
    const input = { title: "Exam tips", communityId: community.id, clientKey };
    const { postId } = expectOk(await createPost(member.id, input));
    expectOk(await deletePost(member.id, postId));
    const again = await createPost(member.id, input);
    expect(again).toMatchObject({ ok: false, code: "CONFLICT", error: "Your first try was already posted, but the post was removed since." });
    expect(await prisma.post.count()).toBe(1);
  });

  it("keeps keys apart between people, and posts the same text again with another key or none", async () => {
    const { owner, member, community, clientKey } = await setup();
    const input = { title: "Exam tips", communityId: community.id };
    for (const [author, key] of [
      [member, clientKey],
      [owner, clientKey],
      [member, randomUUID()],
      [member, undefined],
      [member, undefined],
    ] as const) {
      expectOk(await createPost(author.id, { ...input, clientKey: key }));
    }
    expect(await prisma.post.count()).toBe(5);
    expectFail(await createPost(member.id, { ...input, clientKey: "not-a-key" }), "INVALID");
  });
});

describe("comments", () => {
  it("posts once and notifies once, also for requests at the same moment", async () => {
    const { owner, member, community, clientKey } = await setup();
    const post = await makePost(owner, community);
    const input = { postId: post.id, body: "Good luck!", clientKey };
    const results = await Promise.all([1, 2, 3].map(() => createComment(member.id, input)));
    results.push(await createComment(member.id, input));
    expect(new Set(results.map((r) => expectOk(r).commentId)).size).toBe(1);

    expect(await prisma.comment.count()).toBe(1);
    expect(await prisma.commentVote.count()).toBe(1);
    expect(await prisma.notification.count({ where: { type: "REPLY", userId: owner.id } })).toBe(1);
    expect(await origins("COMMENT_CREATE")).toBe(1);
  });

  it("says when the text changed, refuses another place, and doesn't bring back a deleted one", async () => {
    const { owner, member, community, clientKey } = await setup();
    const post = await makePost(owner, community);
    const other = await makePost(owner, community);
    const input = { postId: post.id, body: "Good luck!", clientKey };
    const { commentId } = expectOk(await createComment(member.id, input));

    expect(expectOk(await createComment(member.id, { ...input, body: "Good luck, all!" }))).toMatchObject({ commentId, draftChanged: true });
    expect(expectOk(await createComment(member.id, { ...input, body: "**Good** luck!" }))).toMatchObject({ commentId, draftChanged: true });
    expectFail(await createComment(member.id, { ...input, postId: other.id }), "CONFLICT");
    expectFail(await createComment(member.id, { ...input, parentCommentId: commentId }), "CONFLICT");
    expectFail(await createComment(member.id, { ...input, clientKey: 5 }), "INVALID");

    expectOk(await deleteComment(member.id, commentId));
    expectFail(await createComment(member.id, input), "CONFLICT");
    expect(await prisma.comment.count()).toBe(1);
  });
});

describe("messages", () => {
  it("stores the first message of a conversation once, for requests at the same moment", async () => {
    const [ece, can] = [await makeUser(), await makeUser()];
    const clientKey = randomUUID();
    const results = await Promise.all([1, 2, 3].map(() => sendMessage(ece.id, can.id, "Hello", clientKey)));
    expect(new Set(results.map((r) => expectOk(r).message.id)).size).toBe(1);
    expect(await prisma.message.count()).toBe(1);
    expect(await prisma.conversation.count()).toBe(1);
    expect(await prisma.notification.count({ where: { userId: can.id } })).toBe(1);
    expect(await origins("MESSAGE_SEND")).toBe(1);
  });

  it("answers a repeat of the third unanswered message, and still refuses a fourth", async () => {
    const [ece, can] = [await makeUser(), await makeUser()];
    expectOk(await sendMessage(ece.id, can.id, "One"));
    const { conversationId } = expectOk(await sendMessage(ece.id, can.id, "Two")).message;
    const clientKey = randomUUID();
    const third = expectOk(await replyInConversation(ece.id, conversationId, "Three", clientKey)).message;
    expect(expectOk(await replyInConversation(ece.id, conversationId, "Three", clientKey)).message).toEqual(third);
    expectFail(await replyInConversation(ece.id, conversationId, "Four", randomUUID()), "RATE_LIMITED");
    expect(await prisma.message.count()).toBe(3);
  });

  it("shows a deleted message as deleted, and refuses a key used for something else", async () => {
    const [ece, can, efe] = [await makeUser(), await makeUser(), await makeUser()];
    const clientKey = randomUUID();
    const { id } = expectOk(await sendMessage(ece.id, can.id, "Hello", clientKey)).message;
    expectFail(await sendMessage(ece.id, efe.id, "Hello", clientKey), "CONFLICT");
    expectFail(await sendMessage(ece.id, can.id, "Other words", clientKey), "CONFLICT");
    expectFail(await sendMessage(ece.id, can.id, "Hello", "nope"), "INVALID");

    expectOk(await deleteMessage(ece.id, id));
    expect(expectOk(await sendMessage(ece.id, can.id, "Hello", clientKey)).message).toMatchObject({ id, state: "deleted", body: null });
    expect(await prisma.message.count()).toBe(1);
  });

  it("gives the key to the sender only, live and in the conversation", async () => {
    const [ece, can] = [await makeUser(), await makeUser()];
    const clientKey = randomUUID();
    const seen: Record<string, StreamEvent[]> = { [ece.id]: [], [can.id]: [] };
    const stops = [ece, can].map((u) => listen(u.id, (m) => void ("event" in m && m.event.type === "message" && seen[u.id]!.push(m.event))));
    await new Promise((r) => setTimeout(r, 100));
    const { conversationId } = expectOk(await sendMessage(ece.id, can.id, "Hello", clientKey)).message;
    await vi.waitFor(() => expect([seen[ece.id]!.length, seen[can.id]!.length]).toEqual([1, 1]));
    stops.forEach((stop) => stop());

    expect(seen[ece.id]![0]).toMatchObject({ message: { clientKey } });
    expect(JSON.stringify(seen[can.id])).not.toContain(clientKey);
    expect(expectOk(await getConversation(ece.id, conversationId)).messages[0]).toMatchObject({ clientKey });
    expect(JSON.stringify(expectOk(await getConversation(can.id, conversationId)))).not.toContain(clientKey);
  });
});

describe("events", () => {
  const draft = (community: { id: string; name: string }, clientKey?: string) => ({
    communityId: community.id,
    communityName: community.name,
    title: "Study night",
    description: "Bring snacks",
    startTime: hoursFromNow(24),
    endTime: hoursFromNow(26),
    clientKey,
  });

  it("creates one event and one pinned announcement, and notifies each member once", async () => {
    const { owner, member, community, clientKey } = await setup();
    const input = draft(community, clientKey);
    const results = await Promise.all([1, 2, 3].map(() => createEvent(owner.id, input)));
    const { eventId, postId } = expectOk(results[0]!);
    expect(results.map((r) => expectOk(r).eventId)).toEqual([eventId, eventId, eventId]);
    expect(await notifyEventMembers(eventId)).toEqual({ notified: 1 });

    // Queued again, in case the first try stopped before that; nobody hears of it twice.
    vi.mocked(enqueueEventNotifications).mockClear();
    expect(expectOk(await createEvent(owner.id, input))).toEqual({ eventId, postId, communityName: community.name });
    expect(enqueueEventNotifications).toHaveBeenCalledWith(eventId);
    expect(await notifyEventMembers(eventId)).toEqual({ notified: 0 });

    expect(await prisma.event.count()).toBe(1);
    expect(await prisma.post.count({ where: { isPinned: true } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: member.id } })).toBe(1);
  });

  it("answers a repeat after the event has started, or its creator stopped being a moderator", async () => {
    const { owner, community, clientKey } = await setup();
    const input = draft(community, clientKey);
    const { eventId } = expectOk(await createEvent(owner.id, input));
    const times = { startTime: hoursFromNow(-1), endTime: hoursFromNow(1) };
    await prisma.event.update({ where: { id: eventId }, data: times });
    await prisma.communityModerator.deleteMany({ where: { userId: owner.id } });

    const again = expectOk(await createEvent(owner.id, { ...input, ...times }));
    expect(again.eventId).toBe(eventId);
    expect(again.draftChanged).toBeUndefined();
    // Without a saved event the start is still checked.
    expectFail(await createEvent(owner.id, { ...input, ...times, clientKey: randomUUID() }), "INVALID");
  });

  it("says when the draft changed, that it was removed, or that the key is a post's", async () => {
    const { owner, community, clientKey } = await setup();
    const input = draft(community, clientKey);
    const { eventId, postId } = expectOk(await createEvent(owner.id, input));
    for (const change of [{ title: "Study day" }, { description: undefined }, { startTime: hoursFromNow(25) }, { endTime: hoursFromNow(30) }]) {
      expect(expectOk(await createEvent(owner.id, { ...input, ...change }))).toMatchObject({ eventId, draftChanged: true });
    }
    expectFail(await createPost(owner.id, { title: "Study night", communityId: community.id, clientKey }), "CONFLICT");
    const postKey = randomUUID();
    expectOk(await createPost(owner.id, { title: "A post", communityId: community.id, clientKey: postKey }));
    expectFail(await createEvent(owner.id, draft(community, postKey)), "CONFLICT");

    expectOk(await deletePost(owner.id, postId));
    expectFail(await createEvent(owner.id, input), "CONFLICT");
    expect(await prisma.event.count()).toBe(1);
  });
});

describe("the API", () => {
  it("passes the key on for posts, comments and events, and says when a draft changed", async () => {
    const owner = await makeAppUser();
    const community = await makeCommunity(owner);
    const token = await tokenFor(owner);
    const clientKey = randomUUID();

    const post = (title: string) => createPostRoute(postJson("/api/v1/posts", { title, communityId: community.id, clientKey }, { token }), ctx());
    const first = await json<FeedPostData & DraftChanged>(await post("Exam tips"), 201);
    expect(first).not.toHaveProperty("draftChanged");
    expect((await json<FeedPostData>(await post("Exam tips"), 201)).id).toBe(first.id);
    expect(await json<FeedPostData>(await post("Changed"), 201)).toMatchObject({ id: first.id, title: "Exam tips", draftChanged: true });

    const comment = (body: string) =>
      createCommentRoute(postJson(`/api/v1/posts/${first.id}/comments`, { body, clientKey }, { token }), ctx({ id: first.id }));
    const { id } = await json<CommentData>(await comment("Hi"), 201);
    expect(await json<CommentData>(await comment("Hello"), 201)).toMatchObject({ id, body: "Hi", draftChanged: true });

    const times = { startTime: hoursFromNow(24), endTime: hoursFromNow(26), clientKey: randomUUID() };
    const event = (title: string) =>
      createEventRoute(postJson(`/api/v1/communities/${community.name}/events`, { title, ...times }, { token }), ctx({ name: community.name }));
    const created = await json<CreateEventResponse>(await event("Study night"), 201);
    expect(await json<CreateEventResponse>(await event("Study night"), 201)).toEqual(created);
    expect(await json<CreateEventResponse>(await event("Study day"), 201)).toEqual({ ...created, draftChanged: true });
  });
});
