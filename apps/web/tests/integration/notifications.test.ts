import { describe, expect, it } from "vitest";
import { NotificationType, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { blockUser } from "@/lib/services/blocks";
import { deleteComment } from "@/lib/services/comments";
import { sendInvite } from "@/lib/services/communities";
import { removePost } from "@/lib/services/moderation";
import { deletePost } from "@/lib/services/posts";
import { NOTIFICATION_TYPE_FILTER } from "@aresocial/shared/notifications";
import type { NotificationFilter, NotificationsQuery } from "@aresocial/shared/validations/api";
import { isPostVisible, postVisibilitySelect, visiblePostSql, visiblePostWhere } from "@/lib/queries/post-card";
import {
  countUnreadNotifications,
  getNotificationPage,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  pruneOldNotifications,
} from "@/lib/services/notifications";
import { reportPost } from "@/lib/services/reports";
import { postPath } from "@/lib/utils";
import { ALL_PERMISSIONS, expectOk, join, makeComment, makeCommunity, makeModerator, makePost, makeUser } from "./factories";

const PHOTO = "https://cdn.example.test/avatars/maya.webp";

describe("notifications", () => {
  it("links replies to the comment on its post, with an excerpt", async () => {
    const author = await makeUser();
    const replier = await makeUser({ username: "replier" });
    const community = await makeCommunity(author);
    const post = await makePost(author, community, "Exam tips");
    // Longer than the 280-character excerpt, within the comment limit.
    const comment = await makeComment(replier, post, "x".repeat(300));

    const [n] = await listNotifications(author.id);
    expect(n).toMatchObject({
      type: "REPLY",
      isRead: false,
      actorHandle: "replier",
      postTitle: "Exam tips",
      communityName: community.name,
      href: `${postPath(community.name, post.id, "Exam tips")}?comment=${comment.id}`,
    });
    expect(n.excerpt).toHaveLength(280);

    await deleteComment(replier.id, comment.id);
    expect((await listNotifications(author.id))[0].excerpt).toBeNull();
  });

  it("has the person's photo, unless they have none or are waiting for deletion (#563)", async () => {
    const author = await makeUser();
    const replier = await makeUser();
    const post = await makePost(author, await makeCommunity(author));
    await makeComment(replier, post);
    const actorImage = async () => (await listNotifications(author.id))[0].actorImage;
    const update = (data: { image?: string; deletionScheduledAt?: Date | null }) => prisma.user.update({ where: { id: replier.id }, data });
    expect(await actorImage()).toBeNull();

    await update({ image: PHOTO });
    expect(await actorImage()).toBe(PHOTO);

    await update({ deletionScheduledAt: new Date() });
    expect(await actorImage()).toBeNull();

    // Cancelling the deletion brings it back.
    await update({ deletionScheduledAt: null });
    expect(await actorImage()).toBe(PHOTO);
  });

  it("never sends the photo of a reporter or moderator (#563)", async () => {
    const [owner, mod, author, reporter] = [await makeUser(), await makeUser(), await makeUser(), await makeUser()];
    const community = await makeCommunity(owner);
    await makeModerator(mod, community, ALL_PERMISSIONS);
    await join(author, community);
    const post = await makePost(author, community);
    await prisma.user.updateMany({ data: { image: PHOTO } });
    await prisma.notification.deleteMany();

    expectOk(await reportPost(reporter.id, post.id, { category: "VIOLENCE", detail: "SOMEONE_ELSE" }));
    expectOk(await removePost(mod.id, post.id, community.id, "Rule 2"));

    const alerts = await listNotifications(owner.id);
    const notices = await listNotifications(author.id);
    expect(alerts.map((n) => n.type)).toContain("URGENT_REPORT");
    expect(notices.map((n) => n.type)).toEqual(["MODERATION"]);
    expect(JSON.stringify([...alerts, ...notices])).not.toContain(PHOTO);
  });

  it("has a summary for every type, for apps that don't know it (#444)", async () => {
    const user = await makeUser();
    const types = Object.values(NotificationType);
    await prisma.notification.createMany({ data: types.map((type) => ({ userId: user.id, type })) });
    const list = await listNotifications(user.id);
    expect(list.map((n) => n.type).sort()).toEqual([...types].sort());
    for (const n of list) expect(n.summary, n.type).toMatch(/\w.*\.$/);
  });

  it("links invites to the community", async () => {
    const owner = await makeUser();
    const invitee = await makeUser();
    const community = await makeCommunity(owner);
    expectOk(
      await sendInvite(owner.id, {
        communityId: community.id,
        communityName: community.name,
        inviteeUsername: invitee.username!,
      })
    );

    expect((await listNotifications(invitee.id))[0]).toMatchObject({
      type: "COMMUNITY_INVITE",
      inviteStatus: "PENDING",
      inviteCommunityName: community.name,
      href: `/communities/${community.name}`,
    });
  });

  it("marks one or all as read, and only the owner's", async () => {
    const author = await makeUser();
    const replier = await makeUser();
    const post = await makePost(author, await makeCommunity(author));
    await makeComment(replier, post, "one");
    await makeComment(replier, post, "two");
    const [first] = await listNotifications(author.id);

    expect(await countUnreadNotifications(author.id)).toBe(2);

    await markNotificationRead(replier.id, first.id); // not theirs: ignored
    expect(await countUnreadNotifications(author.id)).toBe(2);

    await markNotificationRead(author.id, first.id);
    expect(await countUnreadNotifications(author.id)).toBe(1);

    await markAllNotificationsRead(author.id);
    expect(await countUnreadNotifications(author.id)).toBe(0);
    expect(await prisma.notification.count({ where: { isRead: true } })).toBe(2);
  });

  it("marks all read only up to the newest one shown, older ones beyond the list too (#380)", async () => {
    const me = await makeUser();
    const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 12, minute));
    await prisma.notification.createMany({
      data: Array.from({ length: 55 }, (_, minute) => ({ userId: me.id, type: "REPLY" as const, createdAt: at(minute) })),
    });
    const [newest] = await listNotifications(me.id);
    // Both arrive after the list was loaded: a new one, and an alert in the list that moves up.
    await prisma.notification.create({ data: { userId: me.id, type: "COMMUNITY_EVENT", createdAt: at(56) } });
    await prisma.notification.updateMany({ where: { userId: me.id, createdAt: at(3) }, data: { createdAt: at(57) } });

    await markAllNotificationsRead(me.id, newest.createdAt);
    const unread = await prisma.notification.findMany({ where: { userId: me.id, isRead: false }, orderBy: { createdAt: "asc" } });
    expect(unread.map((n) => n.createdAt)).toEqual([at(56), at(57)]);

    await markAllNotificationsRead(me.id);
    expect(await countUnreadNotifications(me.id)).toBe(0);
  });

  it("leaves hidden notifications unread when marking all, for when a block is undone (#380)", async () => {
    const me = await makeUser();
    const blocked = await makeUser();
    const post = await makePost(me, await makeCommunity(me));
    await makeComment(await makeUser(), post);
    await makeComment(blocked, post);
    const block = await prisma.userBlock.create({ data: { blockerId: me.id, blockedId: blocked.id } });

    await markAllNotificationsRead(me.id);
    expect(await countUnreadNotifications(me.id)).toBe(0);
    await prisma.userBlock.delete({ where: { blockerId_blockedId: { blockerId: block.blockerId, blockedId: block.blockedId } } });
    expect((await listNotifications(me.id)).map((n) => [n.actorHandle === blocked.username, n.isRead])).toEqual([[true, false], [false, true]]);
  });

  it("prunes notifications past the retention period, but keeps unread report alerts (#62)", async () => {
    const user = await makeUser();
    const community = await makeCommunity(user);
    const DAY = 86_400_000;
    const at = (days: number) => new Date(Date.now() - days * DAY);
    const make = (type: "REPLY" | "REPORTS" | "URGENT_REPORT", days: number, isRead = false) =>
      prisma.notification.create({
        data: { userId: user.id, type, isRead, createdAt: at(days), ...(type === "REPLY" ? {} : { communityId: community.id }) },
      });

    const recent = await make("REPLY", 89);
    await make("REPLY", 91);
    await make("REPLY", 400, true);
    const waiting = await make("REPORTS", 200);
    const urgent = await make("URGENT_REPORT", 200);
    await make("REPORTS", 200, true);

    expect(await pruneOldNotifications()).toBe(3);
    const left = await prisma.notification.findMany({ where: { userId: user.id }, select: { id: true } });
    expect(left.map((n) => n.id).sort()).toEqual([recent.id, waiting.id, urgent.id].sort());

    // The period comes from NOTIFICATION_RETENTION_DAYS.
    process.env.NOTIFICATION_RETENTION_DAYS = "30";
    try {
      expect(await pruneOldNotifications()).toBe(1);
    } finally {
      delete process.env.NOTIFICATION_RETENTION_DAYS;
    }
  });
});

describe("notifications about a post that's gone (#472)", () => {
  const TITLE = "A secret title";
  const REPLY = "Private words";

  /** A reply to `reader`'s comment and an event, both about a post by `author`. */
  async function setup() {
    const [owner, author, reader] = [await makeUser(), await makeUser(), await makeUser()];
    const community = await makeCommunity(owner);
    await join(author, community);
    const post = await makePost(author, community, TITLE);
    const comment = await makeComment(reader, post);
    await makeComment(await makeUser({ username: "replier" }), post, REPLY, comment.id);
    await prisma.notification.create({ data: { userId: reader.id, type: "COMMUNITY_EVENT", postId: post.id } });
    return { owner, author, reader, community, post };
  }
  type Setup = Awaited<ReturnType<typeof setup>>;
  const setDeletion = (userId: string, on: boolean, removesContent = true) =>
    prisma.user.update({ where: { id: userId }, data: { deletionScheduledAt: on ? new Date() : null, deletionRemovesContent: on && removesContent } });

  it.each<[string, (s: Setup) => Promise<unknown>]>([
    ["a moderator removed it", async ({ owner, post, community }) => expectOk(await removePost(owner.id, post.id, community.id, "Rule 2"))],
    ["its author deleted it", async ({ author, post }) => expectOk(await deletePost(author.id, post.id))],
    ["its author's account is being deleted with its content", ({ author }) => setDeletion(author.id, true)],
  ])("say nothing from it and open the community when %s", async (_, remove) => {
    const s = await setup();
    await remove(s);

    const list = await listNotifications(s.reader.id);
    expect(list.map((n) => n.type).sort()).toEqual(["COMMUNITY_EVENT", "REPLY"]);
    for (const n of list) {
      expect(n).toMatchObject({
        postUnavailable: true, postId: null, postTitle: null, commentId: null, excerpt: null,
        communityName: s.community.name, href: `/communities/${s.community.name}`,
      });
    }
    expect(list.find((n) => n.type === "REPLY")!.actorHandle).toBe("replier");
    const sent = JSON.stringify(list);
    for (const secret of [TITLE, "secret", REPLY, s.post.id]) expect(sent).not.toContain(secret);

    expect(await countUnreadNotifications(s.reader.id)).toBe(2);
    await markNotificationRead(s.reader.id, list[0].id);
    expect(await countUnreadNotifications(s.reader.id)).toBe(1);
  });

  it("are back as they were when the post is", async () => {
    const { author, reader } = await setup();
    const before = await listNotifications(reader.id);
    expect(before.map((n) => [n.postUnavailable, n.postTitle])).toEqual([[false, TITLE], [false, TITLE]]);
    await setDeletion(author.id, true);
    await setDeletion(author.id, false);
    expect(await listNotifications(reader.id)).toEqual(before);
  });

  it("hide the title from the post's author too, but its removal notice keeps it (#537)", async () => {
    const { owner, author, post, community } = await setup();
    await makeComment(await makeUser(), post);
    expectOk(await removePost(owner.id, post.id, community.id, "Rule 2"));
    const list = await listNotifications(author.id);
    expect(list.filter((n) => n.type === "MODERATION").map((n) => [n.postUnavailable, n.postTitle])).toEqual([[false, TITLE]]);
    const replies = list.filter((n) => n.type === "REPLY");
    expect(replies.length).toBeGreaterThan(0);
    expect(replies.every((n) => n.postUnavailable && n.postTitle === null)).toBe(true);
  });

  it("link to nothing when it was on a profile", async () => {
    const { reader, post, community } = await setup();
    await prisma.community.update({ where: { id: community.id }, data: { isUserProfile: true } });
    await prisma.post.update({ where: { id: post.id }, data: { isDeleted: true } });
    expect((await listNotifications(reader.id)).map((n) => n.href)).toEqual([null, null]);
  });

  it("go by one rule, the same in all its forms", async () => {
    const { author, post, community } = await setup();
    const visible = async () => {
      const row = await prisma.post.findUniqueOrThrow({ where: { id: post.id }, select: postVisibilitySelect });
      const [sql] = await prisma.$queryRaw<{ visible: boolean }[]>`SELECT ${visiblePostSql(Prisma.sql`${post.id}::uuid`)} AS visible`;
      return [(await prisma.post.count({ where: { id: post.id, ...visiblePostWhere } })) === 1, isPostVisible(row), sql.visible];
    };
    const setPost = (data: Prisma.PostUpdateInput) => prisma.post.update({ where: { id: post.id }, data });
    const setCommunity = (deletedAt: Date | null) => prisma.community.update({ where: { id: community.id }, data: { deletedAt } });
    const [yes, no] = [[true, true, true], [false, false, false]];

    expect(await visible()).toEqual(yes);
    for (const status of ["DRAFT", "REMOVED"] as const) {
      await setPost({ status });
      expect(await visible(), status).toEqual(no);
    }
    await setPost({ status: "PUBLISHED", isDeleted: true });
    expect(await visible(), "deleted").toEqual(no);
    await setPost({ isDeleted: false });
    await setDeletion(author.id, true);
    expect(await visible(), "account and content").toEqual(no);
    await setDeletion(author.id, true, false);
    expect(await visible(), "account only").toEqual(yes);
    await setDeletion(author.id, false);
    await setCommunity(new Date());
    expect(await visible(), "community").toEqual(no);
    await setCommunity(null);
    expect(await visible()).toEqual(yes);
  });
});

describe("older notifications and filters (#475)", () => {
  const MINUTE = 60_000;
  const start = Date.UTC(2026, 11, 1);
  /** `count` rows, a minute apart; the higher the index, the newer. */
  const fill = (userId: string, count: number, of: (i: number) => Partial<Prisma.NotificationCreateManyInput> = () => ({})) =>
    prisma.notification.createMany({
      data: Array.from({ length: count }, (_, i) => ({ userId, type: NotificationType.REPLY, createdAt: new Date(start + i * MINUTE), ...of(i) })),
    });
  const load = async (userId: string, query: NotificationsQuery = {}) => expectOk(await getNotificationPage(userId, query));
  /** Every batch until the end. */
  async function loadAll(userId: string, filter?: NotificationFilter) {
    const items = [];
    let cursor: string | undefined;
    do {
      const page = await load(userId, { filter, cursor });
      items.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    return items;
  }

  it("reaches every one in order, without gaps or repeats, also those made at the same moment", async () => {
    const me = await makeUser();
    await fill(me.id, 120, (i) => ({ createdAt: new Date(start + Math.floor(i / 40) * MINUTE) }));
    const items = await loadAll(me.id);
    expect(new Set(items.map((n) => n.id)).size).toBe(120);
    expect(items).toHaveLength(120);
    const times = items.map((n) => n.createdAt);
    expect(times).toEqual([...times].sort().reverse());
  });

  it("isn't shifted by a new one, or one that moves to the top, between batches", async () => {
    const me = await makeUser();
    await fill(me.id, 60);
    const first = await load(me.id);
    const moved = first.items[10].id;
    await prisma.notification.update({ where: { id: moved }, data: { createdAt: new Date() } });
    await prisma.notification.create({ data: { userId: me.id, type: "REPLY" } });
    const second = await load(me.id, { cursor: first.nextCursor! });
    expect(second.items).toHaveLength(10);
    expect(second.nextCursor).toBeNull();
    const shown = new Set(first.items.map((n) => n.id));
    expect(second.items.some((n) => shown.has(n.id))).toBe(false);
  });

  it("finds matches of a filter older than the first batch", async () => {
    const me = await makeUser();
    const old: NotificationType[] = ["MENTION", "COMMUNITY_INVITE", "COMMUNITY_EVENT", "BADGE_REVOKED"];
    await fill(me.id, 64, (i) => (i < 4 ? { type: old[i], isRead: false } : { isRead: true, type: "DIRECT_MESSAGE" }));
    const types = async (filter: NotificationFilter) => (await load(me.id, { filter })).items.map((n) => n.type);
    expect(await types("replies")).toEqual(["MENTION"]);
    expect(await types("invites")).toEqual(["COMMUNITY_INVITE"]);
    expect(await types("events")).toEqual(["COMMUNITY_EVENT"]);
    expect(await types("unread")).toEqual([...old].reverse());
    // The total and the newest don't depend on the filter.
    expect(await load(me.id, { filter: "events" })).toMatchObject({ unread: 4, newest: new Date(start + 63 * MINUTE).toISOString() });
  });

  it("knows a filter for every type", () => {
    expect(Object.keys(NOTIFICATION_TYPE_FILTER).sort()).toEqual(Object.values(NotificationType).sort());
  });

  it("pages through Unread as many as it counts, without blocked people on any batch", async () => {
    const me = await makeUser();
    const blocked = await makeUser();
    await fill(me.id, 130, (i) => ({ isRead: i % 5 === 0, actorId: i % 2 ? blocked.id : null }));
    expectOk(await blockUser(me.id, { userId: blocked.id }));
    const items = await loadAll(me.id, "unread");
    expect(items.every((n) => !n.isRead && n.actorHandle === null)).toBe(true);
    expect(items).toHaveLength(await countUnreadNotifications(me.id));
    expect(await loadAll(me.id)).toHaveLength(65);
  });

  it("loads again as far back as it was shown, with what is new", async () => {
    const me = await makeUser();
    await fill(me.id, 130);
    const first = await load(me.id);
    const second = await load(me.id, { cursor: first.nextCursor! });
    const shown = [...first.items, ...second.items];
    const { id } = await prisma.notification.create({ data: { userId: me.id, type: "REPLY" } });

    const again = await load(me.id, { since: shown.at(-1)!.createdAt });
    expect(again.items.map((n) => n.id)).toEqual([id, ...shown.map((n) => n.id)]);
    expect((await load(me.id, { cursor: again.nextCursor! })).items).toHaveLength(30);
    // At least a batch, however little was shown.
    expect((await load(me.id, { since: new Date().toISOString() })).items).toHaveLength(50);
  });

  it("loads at most 500 again, and goes on from there", async () => {
    const me = await makeUser();
    await fill(me.id, 510);
    const page = await load(me.id, { since: new Date(start).toISOString() });
    expect(page.items).toHaveLength(500);
    expect((await load(me.id, { cursor: page.nextCursor! })).items).toHaveLength(10);
  });

  it("refuses a cursor of another filter or person", async () => {
    const [me, other] = [await makeUser(), await makeUser()];
    await fill(me.id, 60);
    const { nextCursor } = await load(me.id);
    expect(await getNotificationPage(me.id, { filter: "replies", cursor: nextCursor! })).toMatchObject({ ok: false, code: "INVALID" });
    expect(await getNotificationPage(other.id, { cursor: nextCursor! })).toMatchObject({ ok: false, code: "INVALID" });
  });
});
