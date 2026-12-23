import { describe, expect, it } from "vitest";
import { NotificationType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { deleteComment } from "@/lib/services/comments";
import { sendInvite } from "@/lib/services/communities";
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  pruneOldNotifications,
} from "@/lib/services/notifications";
import { postPath } from "@/lib/utils";
import { expectOk, makeComment, makeCommunity, makePost, makeUser } from "./factories";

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
