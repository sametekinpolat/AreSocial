import { describe, expect, it } from "vitest";
import type { StreamEvent } from "@aresocial/shared/api";
import { MESSAGE_LIMITS } from "@aresocial/shared/validations/messages";
import { prisma } from "@/lib/prisma";
import { listen, type BusMessage } from "@/lib/realtime/bus";
import { blockUser, unblockUser } from "@/lib/services/blocks";
import { finalizeAccountDeletion } from "@/lib/services/account-deletion-final";
import {
  canMessage,
  countUnreadConversations,
  deleteMessage,
  eraseExpiredMessages,
  getConversation,
  getMessagingSettings,
  getReportedMessageContext,
  listConversations,
  markConversationRead,
  replyInConversation,
  sendMessage,
  setWhoCanMessage,
} from "@/lib/services/messages";
import { countUnreadNotifications, listNotifications } from "@/lib/services/notifications";
import { getPlatformReports, getReportOptions, reportMessage, reviewPlatformReport } from "@/lib/services/reports";
import { expectFail, expectOk, join, makeCommunity, makeGlobalModerator, makeModerator, makeUser } from "./factories";

/** Direct messages (#59). */

const DAY_MS = 24 * 60 * 60 * 1000;

async function send(from: { id: string }, to: { id: string }, body = "Hello") {
  return expectOk(await sendMessage(from.id, to.id, body)).message;
}

async function setting(user: { id: string }, whoCanMessage: string) {
  expectOk(await setWhoCanMessage(user.id, { whoCanMessage }));
}

/** An account old enough for the regular new-conversation limit. */
async function makeOldUser() {
  const user = await makeUser();
  return prisma.user.update({ where: { id: user.id }, data: { createdAt: new Date(Date.now() - 30 * DAY_MS) } });
}

async function makeStaff(user: { id: string }) {
  const badge = await prisma.badge.create({
    data: { slug: `staff-${user.id}`, name: "Lecturer", description: "Staff", icon: "graduation-cap", color: "blue", category: "UNIVERSITY_STAFF" },
  });
  await prisma.userBadge.create({ data: { userId: user.id, badgeId: badge.id, source: "MANUAL" } });
}

/** Events for a user's streams, collected until `until` holds or a second passes. */
async function eventsFor(userId: string, act: () => Promise<unknown>, until: (events: BusMessage[]) => boolean) {
  const seen: BusMessage[] = [];
  const stop = listen(userId, (m) => seen.push(m));
  // Give the subscriber a moment to subscribe when Redis is up.
  await new Promise((r) => setTimeout(r, 100));
  try {
    await act();
    const deadline = Date.now() + 1000;
    while (!until(seen) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 20));
  } finally {
    stop();
  }
  return seen;
}

describe("sending and reading", () => {
  it("starts one conversation per pair, and only the two people can read it", async () => {
    const [ada, ben, eve] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const first = await send(ada, ben, "Hi Ben");
    const reply = expectOk(await sendMessage(ben.id, ada.id, "Hi Ada")).message;
    expect(reply.conversationId).toBe(first.conversationId);
    expect(await prisma.conversation.count()).toBe(1);

    const page = expectOk(await getConversation(ben.id, first.conversationId));
    expect(page.messages.map((m) => m.body)).toEqual(["Hi Ben", "Hi Ada"]);
    expect(page.other.id).toBe(ada.id);
    expect(page.canSend.allowed).toBe(true);

    expectFail(await getConversation(eve.id, first.conversationId), "NOT_FOUND");
    expectFail(await replyInConversation(eve.id, first.conversationId, "Let me in"), "NOT_FOUND");
    expectFail(await markConversationRead(eve.id, first.conversationId), "NOT_FOUND");
  });

  it("refuses empty, too long and self messages", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    expectFail(await sendMessage(ada.id, ben.id, "   "), "INVALID");
    expectFail(await sendMessage(ada.id, ben.id, "x".repeat(MESSAGE_LIMITS.bodyMax + 1)), "INVALID");
    expectFail(await sendMessage(ada.id, ada.id, "Me"), "INVALID");
  });

  it("lists the inbox newest first with unread counts, and pages older messages", async () => {
    const [ada, ben, cy] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    await send(ben, ada, "From Ben");
    await send(cy, ada, "From Cy 1");
    await send(cy, ada, "From Cy 2");

    const inbox = expectOk(await listConversations(ada.id));
    expect(inbox.conversations.map((c) => [c.other.id, c.unread, c.lastMessage?.body])).toEqual([
      [cy.id, 2, "From Cy 2"],
      [ben.id, 1, "From Ben"],
    ]);
    expect(await countUnreadConversations(ada.id)).toBe(2);
    // The sender's own messages are read.
    expect(await countUnreadConversations(cy.id)).toBe(0);

    expectOk(await markConversationRead(ada.id, inbox.conversations[0]!.id));
    expect(await countUnreadConversations(ada.id)).toBe(1);
  });

  it("pages a long conversation from the newest back", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    const first = await send(ada, ben, "m0");
    await send(ben, ada, "reply");
    const base = Date.now();
    await prisma.message.createMany({
      data: Array.from({ length: MESSAGE_LIMITS.pageSize + 5 }, (_, i) => ({
        conversationId: first.conversationId,
        senderId: ada.id,
        body: `bulk ${i}`,
        createdAt: new Date(base + 1000 + i),
      })),
    });
    const newest = expectOk(await getConversation(ada.id, first.conversationId));
    expect(newest.messages).toHaveLength(MESSAGE_LIMITS.pageSize);
    expect(newest.messages.at(-1)?.body).toBe(`bulk ${MESSAGE_LIMITS.pageSize + 4}`);
    const older = expectOk(await getConversation(ada.id, first.conversationId, newest.nextCursor));
    expect(older.messages.map((m) => m.body)).toEqual(["m0", "reply", "bulk 0", "bulk 1", "bulk 2", "bulk 3", "bulk 4"]);
    expect(older.nextCursor).toBeNull();
    expectFail(await getConversation(ada.id, first.conversationId, "not-a-cursor"), "INVALID");
  });
});

describe("notifications", () => {
  it("notifies once per conversation until it's read", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    const m = await send(ada, ben, "One");
    await send(ada, ben, "Two");
    await send(ada, ben, "Three");
    expect(await prisma.notification.count({ where: { userId: ben.id, type: "DIRECT_MESSAGE" } })).toBe(1);
    expect(await countUnreadNotifications(ben.id)).toBe(1);
    const [n] = await listNotifications(ben.id);
    expect(n).toMatchObject({ type: "DIRECT_MESSAGE", conversationId: m.conversationId, href: `/messages/${m.conversationId}` });

    expectOk(await markConversationRead(ben.id, m.conversationId));
    expect(await countUnreadNotifications(ben.id)).toBe(0);

    // The first message after reading raises the same notification again.
    await send(ben, ada, "Reply");
    await send(ada, ben, "Four");
    expect(await prisma.notification.count({ where: { userId: ben.id, type: "DIRECT_MESSAGE" } })).toBe(1);
    expect(await countUnreadNotifications(ben.id)).toBe(1);
  });
});

describe("reading up to a message (#377)", () => {
  const unread = async (userId: string) => [await countUnreadConversations(userId), await countUnreadNotifications(userId)];
  /** Messages a second apart, so their order never depends on the clock. */
  async function thread() {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    const messages = [await send(ada, ben, "One"), await send(ada, ben, "Two"), await send(ada, ben, "Three")];
    const base = Date.now() - 60_000;
    await Promise.all(
      messages.map((m, i) => prisma.message.update({ where: { id: m.id }, data: { createdAt: new Date(base + i * 1000) } }))
    );
    const [one, two, three] = messages.map((m) => m.id) as [string, string, string];
    return { ada, ben, id: messages[0]!.conversationId, one, two, three };
  }

  it("leaves newer messages and their notification unread, and doesn't tell other tabs it's read", async () => {
    const { ben, id, two, three } = await thread();
    const seen = await eventsFor(ben.id, () => markConversationRead(ben.id, id, two), (s) => s.some((m) => !("event" in m)));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter((m) => "event" in m)).toEqual([]);
    expect(expectOk(await listConversations(ben.id)).conversations[0]!.unread).toBe(1);
    expect(await unread(ben.id)).toEqual([1, 1]);

    expectOk(await markConversationRead(ben.id, id, three));
    expect(await unread(ben.id)).toEqual([0, 0]);
  });

  it("never moves back", async () => {
    const { ben, id, one, three } = await thread();
    expectOk(await markConversationRead(ben.id, id, three));
    expectOk(await markConversationRead(ben.id, id, one));
    expect(await unread(ben.id)).toEqual([0, 0]);
  });

  it("refuses a message of another conversation, and people who aren't in this one", async () => {
    const { ada, ben, id, three } = await thread();
    const cy = await makeUser();
    const elsewhere = await send(cy, ben, "Elsewhere");
    expectFail(await markConversationRead(ben.id, id, elsewhere.id), "INVALID");
    expectFail(await markConversationRead(cy.id, id, three), "NOT_FOUND");
    expectFail(await markConversationRead(cy.id, id), "NOT_FOUND");
    expect(await countUnreadConversations(ben.id)).toBe(2);
    expect(await countUnreadConversations(ada.id)).toBe(0);
  });

  it("keeps unseen messages unread when the reader replies", async () => {
    const { ada, ben, id } = await thread();
    await send(ben, ada, "See you there!");
    expect(await unread(ben.id)).toEqual([1, 1]);
    // Without a message, as older app builds do: everything is read.
    expectOk(await markConversationRead(ben.id, id));
    expect(await unread(ben.id)).toEqual([0, 0]);
  });
});

describe("blocks", () => {
  it("stops messages both ways and hides the conversation from the blocker only", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    const m = await send(ada, ben, "Hi");
    await send(ben, ada, "Hey");
    expectOk(await blockUser(ben.id, { userId: ada.id }));

    expectFail(await sendMessage(ada.id, ben.id, "Still there?"), "FORBIDDEN");
    expectFail(await sendMessage(ben.id, ada.id, "Bye"), "FORBIDDEN");
    // Neither learns who blocked whom.
    expect(await canMessage(ada.id, ben.id)).toEqual({ allowed: false, reason: "You can't message this person.", conversationId: m.conversationId });

    expect(expectOk(await listConversations(ben.id)).conversations).toEqual([]);
    expect(expectOk(await listConversations(ada.id)).conversations).toHaveLength(1);

    expectOk(await unblockUser(ben.id, { userId: ada.id }));
    expect(expectOk(await listConversations(ben.id)).conversations).toHaveLength(1);
    expectOk(await sendMessage(ada.id, ben.id, "Friends again"));
  });

  it("doesn't count unread messages from someone you blocked", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    await send(ada, ben, "Hi");
    expect(await countUnreadConversations(ben.id)).toBe(1);
    expectOk(await blockUser(ben.id, { userId: ada.id }));
    expect(await countUnreadConversations(ben.id)).toBe(0);
  });
});

describe("who can message me", () => {
  it("defaults to everyone and saves the choice", async () => {
    const ada = await makeUser();
    expect(await getMessagingSettings(ada.id)).toEqual({ whoCanMessage: "EVERYONE" });
    await setting(ada, "MESSAGED_ONLY");
    expect(await getMessagingSettings(ada.id)).toEqual({ whoCanMessage: "MESSAGED_ONLY" });
    expectFail(await setWhoCanMessage(ada.id, { whoCanMessage: "FRIENDS" }), "INVALID");
  });

  it("people in my communities: shared communities only, not profile communities", async () => {
    const [ada, ben, owner] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    await setting(ada, "COMMUNITIES");
    const reason = await canMessage(ben.id, ada.id);
    expect(reason.allowed).toBe(false);
    expect(reason.reason).toBe(`${ada.username} only accepts messages from people in their communities.`);
    expectFail(await sendMessage(ben.id, ada.id, "Hi"), "FORBIDDEN");

    const club = await makeCommunity(owner);
    await join(ada, club);
    await join(ben, club);
    expect((await canMessage(ben.id, ada.id)).allowed).toBe(true);
  });

  it("university staff and moderators: staff, global moderators, and moderators of my communities", async () => {
    const [ada, student, lecturer, globalMod, clubMod, otherMod, owner] = await Promise.all(
      Array.from({ length: 7 }, () => makeUser())
    );
    await setting(ada, "STAFF_AND_MODERATORS");
    const club = await makeCommunity(owner);
    await makeCommunity(otherMod);
    await join(ada, club);
    await makeStaff(lecturer);
    await makeGlobalModerator(globalMod);
    await makeModerator(clubMod, club);

    expect((await canMessage(student.id, ada.id)).reason).toBe(
      `${ada.username} only accepts messages from university staff and moderators.`
    );
    expect((await canMessage(lecturer.id, ada.id)).allowed).toBe(true);
    expect((await canMessage(globalMod.id, ada.id)).allowed).toBe(true);
    expect((await canMessage(clubMod.id, ada.id)).allowed).toBe(true);
    // The owner of the community Ada is in.
    expect((await canMessage(owner.id, ada.id)).allowed).toBe(true);
    // A moderator of a community Ada isn't in.
    expect((await canMessage(otherMod.id, ada.id)).allowed).toBe(false);

    // Roles as they are now: a moderator who steps down drops out.
    await prisma.communityModerator.delete({ where: { userId_communityId: { userId: clubMod.id, communityId: club.id } } });
    expect((await canMessage(clubMod.id, ada.id)).allowed).toBe(false);
  });

  it("only people I've messaged: nobody new, but conversations carry on", async () => {
    const [ada, ben, cy] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    await send(ada, ben, "Hi Ben");
    await setting(ada, "MESSAGED_ONLY");

    expectOk(await sendMessage(ben.id, ada.id, "Hi Ada"));
    const refusal = await canMessage(cy.id, ada.id);
    expect(refusal).toEqual({
      allowed: false,
      reason: `${ada.username} only accepts messages from people they've messaged.`,
      conversationId: null,
    });
    // A global moderator gets no override either.
    await makeGlobalModerator(cy);
    expectFail(await sendMessage(cy.id, ada.id, "Moderator here"), "FORBIDDEN");
  });

  it("refuses accounts being deleted", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    await prisma.user.update({ where: { id: ben.id }, data: { deletionScheduledAt: new Date(Date.now() + DAY_MS) } });
    expect(await canMessage(ada.id, ben.id)).toMatchObject({ allowed: false, reason: "This account is being deleted." });
  });
});

describe("spam limits", () => {
  it(`allows ${MESSAGE_LIMITS.unansweredMax} messages until the other person replies`, async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    for (let i = 0; i < MESSAGE_LIMITS.unansweredMax; i++) await send(ada, ben, `Message ${i}`);
    expectFail(await sendMessage(ada.id, ben.id, "One more"), "RATE_LIMITED");
    await send(ben, ada, "Hi!");
    expectOk(await sendMessage(ada.id, ben.id, "Great"));
  });

  it("lifts the limit for good once the other person replied, even if they delete the reply", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    for (let i = 0; i < MESSAGE_LIMITS.unansweredMax; i++) await send(ada, ben, `Message ${i}`);
    const reply = await send(ben, ada, "Hi!");
    expectOk(await deleteMessage(ben.id, reply.id));
    expectOk(await sendMessage(ada.id, ben.id, "Great"));
  });

  it("still counts the sender's own deleted messages", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    for (let i = 0; i < MESSAGE_LIMITS.unansweredMax; i++) {
      const message = await send(ada, ben, `Message ${i}`);
      expectOk(await deleteMessage(ada.id, message.id));
    }
    expectFail(await sendMessage(ada.id, ben.id, "One more"), "RATE_LIMITED");
  });

  it(`lets the person who was written to answer more than ${MESSAGE_LIMITS.unansweredMax} times`, async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    await send(ada, ben);
    for (let i = 0; i <= MESSAGE_LIMITS.unansweredMax; i++) await send(ben, ada, `Answer ${i}`);
  });

  it("limits new conversations a day, more tightly for new accounts", async () => {
    const veteran = await makeOldUser();
    const newcomer = await makeUser();
    const people = await Promise.all(Array.from({ length: MESSAGE_LIMITS.newConversationsPerDay + 1 }, () => makeUser()));

    for (const p of people.slice(0, MESSAGE_LIMITS.newConversationsPerDayNewAccount)) await send(newcomer, p);
    expectFail(await sendMessage(newcomer.id, people.at(-1)!.id, "Hi"), "RATE_LIMITED");

    for (const p of people.slice(0, MESSAGE_LIMITS.newConversationsPerDay)) await send(veteran, p);
    expectFail(await sendMessage(veteran.id, people.at(-1)!.id, "Hi"), "RATE_LIMITED");
    // Conversations that already exist aren't new.
    await send(people[0]!, veteran, "Hi back");
    expectOk(await sendMessage(veteran.id, people[0]!.id, "Hello again"));

    // A day later the limit starts over.
    await prisma.conversation.updateMany({ where: { startedById: veteran.id }, data: { createdAt: new Date(Date.now() - 2 * DAY_MS) } });
    expectOk(await sendMessage(veteran.id, people.at(-1)!.id, "Hi"));
  });
});

describe("deleting", () => {
  it("shows a deleted message as deleted to both people and keeps the text as evidence", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    const m = await send(ada, ben, "Oops");
    expectFail(await deleteMessage(ben.id, m.id), "FORBIDDEN");
    expectOk(await deleteMessage(ada.id, m.id));

    for (const viewer of [ada, ben]) {
      const [shown] = expectOk(await getConversation(viewer.id, m.conversationId)).messages;
      expect(shown).toMatchObject({ id: m.id, state: "deleted", body: null });
    }
    expect((await prisma.message.findUniqueOrThrow({ where: { id: m.id } })).body).toBe("Oops");
    // Deleted messages don't count as unread.
    expect(await countUnreadConversations(ben.id)).toBe(0);
  });

  it("erases the text after the retention period, unless reported and waiting", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    const old = await send(ada, ben, "Old");
    const reported = await send(ada, ben, "Reported");
    await send(ben, ada, "Reply");
    expectOk(await reportMessage(ben.id, reported.id, { category: "SPAM" }));
    await prisma.message.updateMany({
      where: { id: { in: [old.id, reported.id] } },
      data: { deletedAt: new Date(Date.now() - 4000 * DAY_MS) },
    });

    expect(await eraseExpiredMessages()).toEqual({ erased: 1 });
    expect((await prisma.message.findUniqueOrThrow({ where: { id: old.id } })).body).toBeNull();
    expect((await prisma.message.findUniqueOrThrow({ where: { id: reported.id } })).body).toBe("Reported");
  });

  it("keeps messages under Deleted account, or hides them when the content goes too", async () => {
    const [ada, ben, cy] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const kept = await send(ada, ben, "Kept");
    const removed = await send(cy, ben, "Removed");
    const past = new Date(Date.now() - 1000);
    await prisma.user.update({ where: { id: ada.id }, data: { deletionScheduledAt: past } });
    await prisma.user.update({ where: { id: cy.id }, data: { deletionScheduledAt: past, deletionRemovesContent: true } });

    // While waiting for deletion: reads hide them already.
    const inbox = expectOk(await listConversations(ben.id)).conversations;
    const byId = new Map(inbox.map((c) => [c.other.id, c]));
    expect(byId.get(ada.id)).toMatchObject({ other: { handle: "Deleted account", deleted: true }, lastMessage: { body: "Kept" } });
    expect(byId.get(cy.id)).toMatchObject({ lastMessage: { state: "deleted", body: null }, unread: 0 });

    expect(await finalizeAccountDeletion(ada.id)).toBe(true);
    expect(await finalizeAccountDeletion(cy.id)).toBe(true);
    expect((await prisma.message.findUniqueOrThrow({ where: { id: kept.id } })).deletedAt).toBeNull();
    expect((await prisma.message.findUniqueOrThrow({ where: { id: removed.id } })).deletedAt).not.toBeNull();
  });
});

describe("reports", () => {
  it("only the people in the conversation can report a message, and not their own", async () => {
    const [ada, ben, eve] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const m = await send(ada, ben, "Rude");
    expectFail(await reportMessage(eve.id, m.id, { category: "SPAM" }), "NOT_FOUND");
    expectFail(await reportMessage(ada.id, m.id, { category: "SPAM" }), "INVALID");
    expectOk(await reportMessage(ben.id, m.id, { category: "SPAM" }));

    const report = await prisma.report.findFirstOrThrow({ where: { messageId: m.id } });
    expect(report).toMatchObject({ communityId: null, reportedUserId: ada.id, platformStatus: "PENDING" });
  });

  it("shows global moderators the message with its context, logged, and lets them remove it", async () => {
    const [ada, ben, mod, notMod] = await Promise.all([makeUser(), makeUser(), makeUser(), makeUser()]);
    await makeGlobalModerator(mod);
    const base = Date.now();
    const first = await send(ada, ben, "Before 0");
    await send(ben, ada, "Reply");
    const all = Array.from({ length: 25 }, (_, i) => ({
      conversationId: first.conversationId,
      senderId: i % 2 ? ben.id : ada.id,
      body: `bulk ${i}`,
      createdAt: new Date(base + 1000 + i * 10),
    }));
    await prisma.message.createMany({ data: all });
    const target = await prisma.message.findFirstOrThrow({ where: { body: "bulk 12" } });
    expectOk(await reportMessage(ben.id, target.id, { category: "SPAM" }));
    const report = await prisma.report.findFirstOrThrow({ where: { messageId: target.id } });

    // The queue never carries the text.
    const queue = expectOk(await getPlatformReports(mod.id)).items;
    expect(JSON.stringify(queue)).not.toContain("bulk 12");

    expectFail(await getReportedMessageContext(notMod.id, report.id), "FORBIDDEN");
    const context = expectOk(await getReportedMessageContext(mod.id, report.id));
    expect(context.messages).toHaveLength(2 * MESSAGE_LIMITS.reportContext + 1);
    expect(context.messages[MESSAGE_LIMITS.reportContext]).toMatchObject({ id: target.id, text: "bulk 12" });
    expect(await prisma.evidenceAccessLog.count({ where: { actorId: mod.id, action: "VIEW_MESSAGES" } })).toBe(1);

    expectOk(await reviewPlatformReport(mod.id, report.id, "remove", "Breaks the rules"));
    const shown = expectOk(await getConversation(ada.id, target.conversationId)).messages.find((m) => m.id === target.id);
    expect(shown).toMatchObject({ state: "removed", body: null });
    expect(await prisma.modLog.count({ where: { moderatorId: mod.id, action: "REMOVE_MESSAGE" } })).toBe(1);
    expect((await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).platformStatus).toBe("RESOLVED");
  });
});

describe("reporting a message you can't read any more (#461)", () => {
  const SPAM = { category: "SPAM" } as const;
  const options = (userId: string, messageId: string) => getReportOptions(userId, { kind: "message", messageId });
  const pair = async () => {
    const [ada, ben, eve, mod] = await Promise.all([makeUser(), makeUser(), makeUser(), makeUser()]);
    await makeGlobalModerator(mod);
    return { ada, ben, eve, mod };
  };

  it("lets only the recipient report a deleted message, and never sends them its text", async () => {
    const { ada, ben, eve, mod } = await pair();
    const m = await send(ada, ben, "Hidden words");
    // The form was already open.
    expectOk(await options(ben.id, m.id));
    expectOk(await deleteMessage(ada.id, m.id));

    expectFail(await options(eve.id, m.id), "NOT_FOUND");
    expectFail(await reportMessage(eve.id, m.id, SPAM), "NOT_FOUND");
    expectFail(await reportMessage(ada.id, m.id, SPAM), "INVALID");

    const seen = [
      await options(ben.id, m.id),
      await reportMessage(ben.id, m.id, SPAM),
      await reportMessage(ben.id, m.id, SPAM),
      await getConversation(ben.id, m.conversationId),
      await listConversations(ben.id),
    ];
    seen.forEach((result) => expect(result.ok).toBe(true));
    expect(JSON.stringify(seen)).not.toContain("Hidden words");

    const report = await prisma.report.findFirstOrThrow({ where: { messageId: m.id } });
    expect(report).toMatchObject({ reporterId: ben.id, reportedUserId: ada.id, platformStatus: "PENDING" });
    const context = expectOk(await getReportedMessageContext(mod.id, report.id));
    expect(context.messages).toEqual([expect.objectContaining({ id: m.id, state: "deleted", body: null, text: "Hidden words" })]);
    expect(await prisma.evidenceAccessLog.count({ where: { actorId: mod.id, action: "VIEW_MESSAGES" } })).toBe(1);
  });

  it("covers messages hidden with their sender's account, before and after it's gone", async () => {
    const { ada, ben, mod } = await pair();
    const waiting = await send(ada, ben, "While waiting");
    const after = await send(ada, ben, "After it's gone");
    await prisma.user.update({
      where: { id: ada.id },
      data: { deletionScheduledAt: new Date(Date.now() - 1000), deletionRemovesContent: true },
    });
    expectOk(await reportMessage(ben.id, waiting.id, SPAM));
    expect(await finalizeAccountDeletion(ada.id)).toBe(true);
    expectOk(await reportMessage(ben.id, after.id, SPAM));
    const report = await prisma.report.findFirstOrThrow({ where: { messageId: after.id } });
    const context = expectOk(await getReportedMessageContext(mod.id, report.id));
    expect(context.messages.map((x) => x.text)).toEqual(["While waiting", "After it's gone"]);
  });

  it("refuses a message a moderator removed, or whose text is erased, and says why", async () => {
    const { ada, ben, eve } = await pair();
    const removed = await send(ada, ben, "Removed");
    const erased = await send(ada, ben, "Erased");
    await prisma.message.update({ where: { id: removed.id }, data: { removedAt: new Date() } });
    await prisma.message.update({ where: { id: erased.id }, data: { deletedAt: new Date(), body: null } });

    for (const [id, reason] of [
      [removed.id, "A moderator already removed this message."],
      [erased.id, "This message is no longer kept, so it can't be reported."],
    ] as const) {
      const refused = { ok: false, code: "CONFLICT", error: reason };
      expect(await options(ben.id, id)).toMatchObject(refused);
      expect(await reportMessage(ben.id, id, SPAM)).toMatchObject(refused);
      // Neither the sender nor anyone else learns the message's state.
      expectFail(await options(ada.id, id), "INVALID");
      expectFail(await options(eve.id, id), "NOT_FOUND");
    }
    expect(await prisma.report.count({ where: { messageId: { in: [removed.id, erased.id] } } })).toBe(0);
  });

  it("keeps the text while the report waits, and erases it after the decision", async () => {
    const { ada, ben, mod } = await pair();
    const m = await send(ada, ben, "Kept for review");
    await prisma.message.update({ where: { id: m.id }, data: { deletedAt: new Date(Date.now() - 4000 * DAY_MS) } });
    expectOk(await reportMessage(ben.id, m.id, SPAM));
    const body = async () => (await prisma.message.findUniqueOrThrow({ where: { id: m.id } })).body;

    await eraseExpiredMessages();
    expect(await body()).toBe("Kept for review");
    const report = await prisma.report.findFirstOrThrow({ where: { messageId: m.id } });
    expectOk(await reviewPlatformReport(mod.id, report.id, "dismiss"));
    await eraseExpiredMessages();
    expect(await body()).toBeNull();
  });

  it("changes nothing for the two people when a moderator removes a message its sender had deleted", async () => {
    const { ada, ben, mod } = await pair();
    const m = await send(ada, ben, "Deleted first");
    expectOk(await deleteMessage(ada.id, m.id));
    expectOk(await reportMessage(ben.id, m.id, SPAM));
    const report = await prisma.report.findFirstOrThrow({ where: { messageId: m.id } });
    const adaSaw = await eventsFor(
      ada.id,
      async () => expectOk(await reviewPlatformReport(mod.id, report.id, "remove", "Breaks the rules")),
      () => false
    );
    expect(adaSaw).toEqual([]);
    expect((await prisma.message.findUniqueOrThrow({ where: { id: m.id } })).removedAt).not.toBeNull();
    for (const viewer of [ada, ben]) {
      expect(expectOk(await getConversation(viewer.id, m.conversationId)).messages[0]).toMatchObject({ state: "deleted", body: null });
    }
    // Moderators see the decision.
    const context = expectOk(await getReportedMessageContext(mod.id, report.id));
    expect(context.messages[0]).toMatchObject({ state: "removed", text: "Deleted first" });
  });
});

describe("live events", () => {
  const types = (seen: BusMessage[]) =>
    seen.flatMap((m) => ("event" in m ? [m.event.type] : ["unreadChanged"]));

  it("sends a new message to both people's streams, and an unread change to the recipient only", async () => {
    const [ada, ben, eve] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const done = (seen: BusMessage[]) => types(seen).includes("message") && types(seen).includes("unreadChanged");
    const benSaw = await eventsFor(ben.id, () => send(ada, ben, "Live"), done);
    const event = benSaw.find((m): m is { event: StreamEvent } => "event" in m)?.event;
    expect(event).toMatchObject({ type: "message", message: { body: "Live", senderId: ada.id } });
    expect(types(benSaw)).toContain("unreadChanged");

    const adaSaw = await eventsFor(ada.id, () => send(ada, ben, "Again"), (s) => types(s).includes("message"));
    expect(types(adaSaw)).toEqual(["message"]);

    const eveSaw = await eventsFor(eve.id, () => send(ada, ben, "Not for Eve"), () => false);
    expect(eveSaw).toEqual([]);
  });

  it("tells both people when a message is deleted, and the reader's tabs when it's read", async () => {
    const [ada, ben] = await Promise.all([makeUser(), makeUser()]);
    const m = await send(ada, ben, "Soon gone");
    const benSaw = await eventsFor(ben.id, () => deleteMessage(ada.id, m.id), (s) => types(s).includes("message-deleted"));
    expect(benSaw.find((x) => "event" in x)).toEqual({
      event: { type: "message-deleted", conversationId: m.conversationId, messageId: m.id, state: "deleted" },
    });
    const read = await eventsFor(ben.id, () => markConversationRead(ben.id, m.conversationId), (s) => types(s).includes("read"));
    expect(types(read)).toContain("read");
  });
});
