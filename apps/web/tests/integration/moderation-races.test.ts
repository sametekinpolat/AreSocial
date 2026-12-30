import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import type { ModActionType } from "@/generated/prisma/client";
import { createEvent } from "@/lib/services/events";
import { createFlair, setPostFlair } from "@/lib/services/flairs";
import { sendMessage } from "@/lib/services/messages";
import {
  resolveReportWithAction,
  restrictUser,
  reviewReport,
  revokeRestriction,
  setPostLinkPreviewHidden,
  setPostPinned,
} from "@/lib/services/moderation";
import { reportComment, reportPost, reviewPlatformReport } from "@/lib/services/reports";
import type { ServiceResult } from "@/lib/services/result";
import { makeAppUser } from "./api-helpers";
import { ALL_PERMISSIONS, expectFail, expectOk, hoursFromNow, join, makeComment, makeCommunity, makeGlobalModerator, makeModerator, makePost } from "./factories";

/** Two moderators acting at the same moment (#474): the answers, the rows and the mod log agree. */

/** Each pair starts together, several times, since one try can miss the moment. */
const ROUNDS = 6;
const DAY = 86_400_000;

async function world() {
  const [owner, mod, member, reporter, admin, admin2] = await Promise.all(Array.from({ length: 6 }, () => makeAppUser()));
  await makeGlobalModerator(admin);
  await makeGlobalModerator(admin2);
  const community = await makeCommunity(owner);
  await makeModerator(mod, community, ALL_PERMISSIONS);
  await join(member, community);
  await join(reporter, community);
  return { owner, mod, member, reporter, admin, admin2, community };
}
type World = Awaited<ReturnType<typeof world>>;

const logs = (...actions: ModActionType[]) => prisma.modLog.count({ where: { action: { in: actions } } });

/** One of the two succeeded; the other got `code`. */
function onlyOne(results: ServiceResult<unknown>[], code: string) {
  expect(results.filter((r) => r.ok)).toHaveLength(1);
  expectFail(results.find((r) => !r.ok)!, code as Parameters<typeof expectFail>[1]);
}

const restrict = (w: World, by: { id: string }, type: "BAN" | "MUTE") =>
  restrictUser(by.id, { targetUsername: w.member.username!, communityId: w.community.id, type, reason: "Threats" });

const addRow = (w: World, type: "BAN" | "MUTE", expiresAt: Date | null = null) =>
  prisma.communityRestriction.create({ data: { communityId: w.community.id, userId: w.member.id, moderatorId: w.mod.id, type, expiresAt } });

/** A report written straight to the database, past the limit on how many one person sends. */
const report = (w: World, data: { messageId?: string; communityId?: string; platformStatus?: "PENDING" }) =>
  prisma.report.create({ data: { reporterId: w.reporter.id, reportedUserId: w.member.id, category: "HATE", ...data } });

describe("reports", () => {
  it("resolving with an action and dismissing: the first decision stands", async () => {
    const w = await world();
    for (let i = 0; i < ROUNDS; i++) {
      const comment = await makeComment(w.member, await makePost(w.owner, w.community));
      expectOk(await reportComment(w.reporter.id, comment.id, { category: "HATE" }));
      const { id } = await prisma.report.findFirstOrThrow({ where: { commentId: comment.id } });
      const [resolved, dismissed] = await Promise.all([
        resolveReportWithAction(w.mod.id, id, w.community.id, "none"),
        reviewReport(w.owner.id, id, w.community.id, "dismiss"),
      ]);
      onlyOne([resolved, dismissed], "CONFLICT");
      expect((await prisma.report.findUniqueOrThrow({ where: { id } })).status).toBe(resolved.ok ? "RESOLVED" : "DISMISSED");
      expect((await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).isDeleted).toBe(resolved.ok);
      expect(await prisma.modLog.count({ where: { targetCommentId: comment.id, action: "REMOVE_COMMENT" } })).toBe(resolved.ok ? 1 : 0);
      expect(await logs("RESOLVE_REPORT", "DISMISS_REPORT")).toBe(i + 1);
    }
  });

  it("two global moderators deciding one site-wide report", async () => {
    const w = await world();
    for (let i = 0; i < ROUNDS; i++) {
      const post = await makePost(w.member, w.community);
      expectOk(await reportPost(w.reporter.id, post.id, { category: "HATE" }));
      const { id } = await prisma.report.findFirstOrThrow({ where: { postId: post.id } });
      const [removed, dismissed] = await Promise.all([
        reviewPlatformReport(w.admin.id, id, "remove", "Hate"),
        reviewPlatformReport(w.admin2.id, id, "dismiss"),
      ]);
      onlyOne([removed, dismissed], "CONFLICT");
      expect((await prisma.report.findUniqueOrThrow({ where: { id } })).platformStatus).toBe(removed.ok ? "RESOLVED" : "DISMISSED");
      expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).isDeleted).toBe(removed.ok);
      expect(await logs("RESOLVE_REPORT", "DISMISS_REPORT")).toBe(i + 1);
    }
  });

  it("two global moderators removing one message through different reports never block each other", async () => {
    const w = await world();
    const { conversationId } = expectOk(await sendMessage(w.member.id, w.reporter.id, "Hello")).message;
    for (let i = 0; i < ROUNDS; i++) {
      const message = await prisma.message.create({ data: { conversationId, senderId: w.member.id, body: `Rude ${i}` } });
      const about = { messageId: message.id, platformStatus: "PENDING" as const };
      const [first, second] = [await report(w, about), await report(w, about)];
      const results = await Promise.all([
        reviewPlatformReport(w.admin.id, first.id, "remove", "Hate"),
        reviewPlatformReport(w.admin2.id, second.id, "remove", "Hate"),
      ]);
      onlyOne(results, "CONFLICT");
      expect(await prisma.report.count({ where: { messageId: message.id, platformStatus: "PENDING" } })).toBe(0);
      expect(await logs("REMOVE_MESSAGE")).toBe(i + 1);
      expect(await logs("RESOLVE_REPORT")).toBe(i + 1);
    }
  });

  it("about a comment its author deleted: a mute still applies, and no removal is logged", async () => {
    const w = await world();
    const comment = await makeComment(w.member, await makePost(w.owner, w.community));
    expectOk(await reportComment(w.reporter.id, comment.id, { category: "HATE" }));
    await prisma.comment.update({ where: { id: comment.id }, data: { isDeleted: true } });
    const { id } = await prisma.report.findFirstOrThrow();
    expectOk(await resolveReportWithAction(w.mod.id, id, w.community.id, "mute_1d"));
    expect((await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).removedByMod).toBe(false);
    expect([await logs("REMOVE_COMMENT"), await logs("MUTE_USER"), await logs("RESOLVE_REPORT")]).toEqual([0, 1, 1]);
  });
});

describe("bans and mutes", () => {
  const byName = (type: "BAN" | "MUTE") => (w: World, by: { id: string }) => restrict(w, by, type);
  const byReport = (type: "BAN" | "MUTE") => (w: World, by: { id: string }, reportId: string) =>
    resolveReportWithAction(by.id, reportId, w.community.id, type === "BAN" ? "ban" : "mute_7d", "Threats");

  it.each(
    (["BAN", "MUTE"] as const).flatMap((type) => [
      { type, how: "by username", a: byName(type), b: byName(type) },
      { type, how: "through two reports", a: byReport(type), b: byReport(type) },
      { type, how: "one of each", a: byName(type), b: byReport(type) },
    ])
  )("$type, $how: one row and one log entry", async ({ type, a, b }) => {
    const w = await world();
    for (let i = 0; i < ROUNDS; i++) {
      await prisma.communityRestriction.deleteMany();
      await prisma.report.deleteMany();
      await prisma.modLog.deleteMany();
      const about = { communityId: w.community.id };
      const [first, second] = [await report(w, about), await report(w, about)];

      onlyOne(await Promise.all([a(w, w.mod, first.id), b(w, w.owner, second.id)]), "CONFLICT");
      expect(await prisma.communityRestriction.count({ where: { type } })).toBe(1);
      expect(await logs(type === "BAN" ? "BAN_USER" : "MUTE_USER")).toBe(1);
      // A refused restriction leaves its report waiting: only a decision that counted is logged.
      expect(await logs("RESOLVE_REPORT")).toBe(await prisma.report.count({ where: { status: "RESOLVED" } }));
    }
  });

  it("a new mute works after an old one has ended", async () => {
    const w = await world();
    await addRow(w, "MUTE", new Date(Date.now() - 1000));
    expectOk(await restrict(w, w.mod, "MUTE"));
  });
});

describe("lifting", () => {
  it.each(["BAN", "MUTE"] as const)("a %s removes its duplicates, and nothing else", async (type) => {
    const w = await world();
    const [row] = [await addRow(w, type), await addRow(w, type, new Date(Date.now() + DAY))];
    const other = await addRow(w, type === "BAN" ? "MUTE" : "BAN");
    const elsewhere = await makeCommunity(w.owner);
    const kept = await prisma.communityRestriction.create({ data: { communityId: elsewhere.id, userId: w.member.id, moderatorId: w.owner.id, type } });

    expectOk(await revokeRestriction(w.mod.id, row.id, w.community.id));
    expect((await prisma.communityRestriction.findMany()).map((r) => r.id).sort()).toEqual([other.id, kept.id].sort());
    expect(await logs("UNBAN_USER", "UNMUTE_USER")).toBe(1);
    expect(await prisma.notification.count({ where: { userId: w.member.id, type: "MODERATION" } })).toBe(1);
  });

  it("two at once, on the same row or on duplicates: one succeeds, with one log entry", async () => {
    const w = await world();
    for (let i = 0; i < ROUNDS; i++) {
      const [a, b] = [await addRow(w, "BAN"), await addRow(w, "BAN")];
      const target = i % 2 ? b : a;
      onlyOne(
        await Promise.all([revokeRestriction(w.mod.id, a.id, w.community.id), revokeRestriction(w.owner.id, target.id, w.community.id)]),
        "NOT_FOUND"
      );
      expect(await prisma.communityRestriction.count()).toBe(0);
      expect(await logs("UNBAN_USER")).toBe(i + 1);
    }
  });

  it("a mute that has already ended leaves a newer one, and tells nobody", async () => {
    const w = await world();
    const ended = await addRow(w, "MUTE", new Date(Date.now() - 1000));
    const newer = await addRow(w, "MUTE");
    expectOk(await revokeRestriction(w.mod.id, ended.id, w.community.id));
    expect((await prisma.communityRestriction.findMany()).map((r) => r.id)).toEqual([newer.id]);
    expect(await prisma.notification.count({ where: { userId: w.member.id, type: "MODERATION" } })).toBe(0);
  });

  it("one that was already lifted leaves a newer one, and logs nothing", async () => {
    const w = await world();
    const lifted = await addRow(w, "MUTE");
    expectOk(await revokeRestriction(w.mod.id, lifted.id, w.community.id));
    const newer = await addRow(w, "MUTE");
    expectFail(await revokeRestriction(w.owner.id, lifted.id, w.community.id), "NOT_FOUND");
    expect((await prisma.communityRestriction.findMany()).map((r) => r.id)).toEqual([newer.id]);
    expect(await logs("UNMUTE_USER")).toBe(1);
  });
});

describe("pins", () => {
  const pinned = (w: World) => prisma.post.count({ where: { communityId: w.community.id, isPinned: true } });
  /** A community with one pin already, so there is room for one more. */
  async function onePinned(w: World) {
    await prisma.post.updateMany({ data: { isPinned: false } });
    await prisma.modLog.deleteMany();
    expectOk(await setPostPinned(w.mod.id, (await makePost(w.owner, w.community)).id, w.community.id, true));
  }

  it("two posts at once never go over two", async () => {
    const w = await world();
    for (let i = 0; i < ROUNDS; i++) {
      await onePinned(w);
      const [a, b] = [await makePost(w.owner, w.community), await makePost(w.owner, w.community)];
      onlyOne(
        await Promise.all([setPostPinned(w.mod.id, a.id, w.community.id, true), setPostPinned(w.owner.id, b.id, w.community.id, true)]),
        "CONFLICT"
      );
      expect(await pinned(w)).toBe(2);
      expect(await logs("PIN_POST")).toBe(2);
    }
  });

  it("a pin and a new event, or two events: the events are created, and never as a third pin", async () => {
    const w = await world();
    const event = (by: { id: string }) =>
      createEvent(by.id, { communityId: w.community.id, communityName: w.community.name, title: "Study night", description: "", startTime: hoursFromNow(24), endTime: hoursFromNow(26) });
    for (let i = 0; i < ROUNDS; i++) {
      await onePinned(w);
      const post = await makePost(w.owner, w.community);
      const [pin, created] = await Promise.all([setPostPinned(w.mod.id, post.id, w.community.id, true), event(w.owner)]);
      const { postId } = expectOk(created);
      expect((await prisma.post.findUniqueOrThrow({ where: { id: postId } })).isPinned).toBe(!pin.ok);
      expect(await pinned(w)).toBe(2);
      expect(await logs("PIN_POST")).toBe(pin.ok ? 2 : 1);

      await onePinned(w);
      (await Promise.all([event(w.mod), event(w.owner)])).forEach((r) => expectOk(r));
      expect(await pinned(w)).toBe(2);
    }
  });

  it("the same pin or unpin twice succeeds and is logged once", async () => {
    const w = await world();
    for (let i = 0; i < ROUNDS; i++) {
      const post = await makePost(w.owner, w.community);
      for (const pin of [true, false]) {
        const both = await Promise.all([w.mod, w.owner].map((m) => setPostPinned(m.id, post.id, w.community.id, pin)));
        both.forEach((r) => expectOk(r));
        expectOk(await setPostPinned(w.mod.id, post.id, w.community.id, pin));
        expect(await prisma.modLog.count({ where: { targetPostId: post.id, action: pin ? "PIN_POST" : "UNPIN_POST" } })).toBe(1);
      }
    }
  });
});

describe("link previews and flairs", () => {
  it("hiding a preview twice at once: one succeeds, logged once", async () => {
    const w = await world();
    for (let i = 0; i < ROUNDS; i++) {
      const post = await makePost(w.member, w.community);
      await prisma.post.update({ where: { id: post.id }, data: { linkUrl: "https://example.test/" } });
      onlyOne(await Promise.all([w.mod, w.owner].map((m) => setPostLinkPreviewHidden(m.id, post.id, w.community.id, true))), "CONFLICT");
      expect(await logs("HIDE_LINK_PREVIEW")).toBe(i + 1);
    }
  });

  it("the log says what each flair change really replaced", async () => {
    const w = await world();
    const a = expectOk(await createFlair(w.owner.id, w.community.id, { name: "A", colorHex: null })).id;
    const b = expectOk(await createFlair(w.owner.id, w.community.id, { name: "B", colorHex: null })).id;
    const changes = async (postId: string) =>
      (await prisma.modLog.findMany({ where: { targetPostId: postId, action: "CHANGE_POST_FLAIR" }, orderBy: { createdAt: "asc" } })).map(
        (l) => l.details as { from: string | null; to: string | null }
      );
    for (let i = 0; i < ROUNDS; i++) {
      const same = await makePost(w.member, w.community);
      (await Promise.all([w.mod, w.owner].map((m) => setPostFlair(m.id, same.id, w.community.id, a)))).forEach((r) => expectOk(r));
      expect(await changes(same.id)).toEqual([{ from: null, to: a }]);

      const different = await makePost(w.member, w.community);
      const both = await Promise.all([setPostFlair(w.mod.id, different.id, w.community.id, a), setPostFlair(w.owner.id, different.id, w.community.id, b)]);
      both.forEach((r) => expectOk(r));
      const { flairId } = await prisma.post.findUniqueOrThrow({ where: { id: different.id } });
      const other = flairId === a ? b : a;
      expect(await changes(different.id)).toEqual(expect.arrayContaining([{ from: null, to: other }, { from: other, to: flairId }]));
    }
  });
});
