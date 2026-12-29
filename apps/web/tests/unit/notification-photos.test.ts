import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SerializedNotification } from "@/lib/services/notifications";

// Server actions pull in Prisma and Auth.js; nothing here calls them.
vi.mock("@/actions/notifications", () => ({ getNotificationsAction: vi.fn(), markAllReadAction: vi.fn(), markReadAction: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/notifications", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/actions/communities", () => ({ respondToInviteAction: vi.fn() }));

import { NotificationsClient } from "@/components/notifications/notifications-client";

/** A notification about a person shows their profile photo (#563). */

const PHOTO = "https://cdn.example.test/avatars/maya.webp";
const reply: SerializedNotification = {
  id: "n1", type: "REPLY", summary: "Someone replied to you.", isRead: false, createdAt: new Date().toISOString(),
  actorHandle: "maya", actorUsername: "maya", actorImage: PHOTO, postId: "p1", postTitle: "Exam tips", postUnavailable: false, communityName: "cs", commentId: null,
  inviteCommunityName: null, inviteId: null, inviteStatus: null, excerpt: null, reportCount: null, reportCategory: null,
  siteWide: false, badgeName: null, note: null, moderation: null, role: null, conversationId: null, href: null,
};
const show = (n: SerializedNotification) => renderToStaticMarkup(createElement(NotificationsClient, { filter: "all", notifications: { nextCursor: null, newest: null, items: [n], unread: 1 } }));

describe("the picture on a notification", () => {
  it("is the person's photo", () => {
    expect(show(reply)).toMatch(new RegExp(`<img[^>]*src="${PHOTO}"[^>]*alt="maya"`));
  });

  it("is their initials without a photo", () => {
    const html = show({ ...reply, actorImage: null });
    expect(html).not.toContain("<img");
    expect(html).toMatch(/aria-label="maya"[^>]*>MA</);
  });

  it("is the community's when nobody is named", () => {
    const html = show({ ...reply, type: "REPORTS", actorHandle: null, actorUsername: null, actorImage: null });
    expect(html).not.toContain("<img");
    expect(html).toContain('aria-label="cs"');
  });
});

it("says when the post it's about is gone, and opens the community (#472)", () => {
  const gone = { ...reply, postId: null, postTitle: null, postUnavailable: true, href: "/communities/cs" };
  expect(show(gone)).toContain("u/maya</strong> replied in a post that&#x27;s no longer available");
  expect(show({ ...gone, type: "MENTION" })).toContain("u/maya</strong> mentioned you in a post that&#x27;s no longer available");
  expect(show({ ...gone, type: "COMMUNITY_EVENT" })).toContain("c/cs</strong>: no longer available");
  expect(show(gone)).toContain('href="/communities/cs"');
});
