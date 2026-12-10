import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { deleteComment } from "@/lib/services/comments";
import { sendInvite } from "@/lib/services/communities";
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/services/notifications";
import { postPath } from "@/lib/utils";
import { expectOk, makeComment, makeCommunity, makePost, makeUser } from "./factories";

describe("notifications", () => {
  it("links replies to the comment on its post, with an excerpt", async () => {
    const author = await makeUser();
    const replier = await makeUser({ username: "replier" });
    const community = await makeCommunity(author);
    const post = await makePost(author, community, "Exam tips");
    const comment = await makeComment(replier, post, "x".repeat(400));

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
});
