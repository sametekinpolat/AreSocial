import { describe, expect, it } from "vitest";
import { NotificationType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { deleteComment } from "@/lib/services/comments";
import { sendInvite } from "@/lib/services/communities";
import { removePost } from "@/lib/services/moderation";
import {
  countUnreadNotifications,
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
      href: `${postPath(community.name, post.id, "Exam tips")}#comment-${comment.id}`,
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
