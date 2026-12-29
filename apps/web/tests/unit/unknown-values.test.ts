import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SerializedNotification } from "@/lib/services/notifications";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";

// Server actions pull in Prisma and Auth.js; nothing here calls them.
vi.mock("@/actions/notifications", () => ({ getNotificationsAction: vi.fn(), markAllReadAction: vi.fn(), markReadAction: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/notifications", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/actions/communities", () => ({ respondToInviteAction: vi.fn() }));

import { NotificationsClient } from "@/components/notifications/notifications-client";
import { RichTextContent } from "@/components/rich-text/rich-text-content";

/** A tab left open through a deploy gets values it doesn't know (#444). */

const reply: SerializedNotification = {
  id: "n1", type: "REPLY", summary: "Someone replied to you.", isRead: false, createdAt: new Date().toISOString(),
  actorHandle: "maya", actorUsername: "maya", actorImage: null, postId: "p1", postTitle: "Exam tips", postUnavailable: false, communityName: "cs", commentId: null,
  inviteCommunityName: null, inviteId: null, inviteStatus: null, excerpt: null, reportCount: null, reportCategory: null,
  siteWide: false, badgeName: null, note: null, moderation: null, role: null, conversationId: null, href: null,
};
const joinRequest = { ...reply, id: "n2", type: "JOIN_REQUEST" as never, summary: "Someone asked to join your community.", actorHandle: null };
const list = (...notifications: SerializedNotification[]) => renderToStaticMarkup(createElement(NotificationsClient, { filter: "all", notifications: { nextCursor: null, newest: null, items: notifications, unread: notifications.filter((n) => !n.isRead).length } }));

beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));

describe("notifications", () => {
  it("shows an unknown type with its summary, among the others", () => {
    const html = list(reply, joinRequest);
    expect(html).toContain("Exam tips");
    expect(html).toContain("Someone asked to join your community.");
    expect(html).toMatch(/<\/svg> Notification</);
    expect(html).toContain("2 unread");
    expect(html.match(/aria-label="Mark as read"/g)).toHaveLength(2);
  });

  it("has a sentence when there is no summary", () => {
    expect(list({ ...joinRequest, summary: undefined as never })).toContain("You have a new notification");
  });

  it("shows a moderation decision, or its summary when it can't be read (#537)", () => {
    const notice = {
      ...reply, type: "MODERATION" as const, summary: "A moderator made a decision.", actorHandle: null, note: null,
      moderation: { removed: "post" as const, restriction: null, lifted: null, byTeam: true },
    };
    expect(list(notice)).toContain("The AreSocial team removed your post “Exam tips” from c/cs. No reason was given.");
    expect(list({ ...notice, moderation: null })).toContain("A moderator made a decision.");
  });

  it("shows a new role, or its summary when it can't be read (#537)", () => {
    const notice = { ...reply, type: "COMMUNITY_ROLE" as const, summary: "Your role changed.", actorHandle: null, role: { change: "OWNER" as const } };
    expect(list(notice)).toContain("You are now the owner of c/cs.");
    expect(list({ ...notice, role: null })).toContain("Your role changed.");
  });

  it("offers no answer to an invite with an unknown status", () => {
    const invite = { ...reply, type: "COMMUNITY_INVITE" as const, inviteId: "i1", inviteCommunityName: "chess" };
    expect(list({ ...invite, inviteStatus: "PENDING" })).toContain("Decline");
    const html = list({ ...invite, inviteStatus: "WITHDRAWN" as never });
    expect(html).toContain("invited you to join");
    expect(html).not.toMatch(/Accept|Decline/);
  });

  it("shows that an invite expired, with nothing to answer (#459)", () => {
    const html = list({ ...reply, type: "COMMUNITY_INVITE", inviteId: "i1", inviteCommunityName: "chess", inviteStatus: "EXPIRED" });
    expect(html).toContain("Expired");
    expect(html).not.toMatch(/Accept|Decline/);
  });
});

describe("rich text", () => {
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "marked", marks: [{ type: "highlight" }] }] },
      { type: "callout", content: [{ type: "text", text: "Bring a pen" }] },
      { type: "poll" },
    ],
  } as unknown as RichTextDoc;

  it.each([false, true])("keeps the text of unknown marks and blocks (preview: %s)", (preview) => {
    const html = renderToStaticMarkup(createElement(RichTextContent, { doc, preview }));
    for (const t of ["marked", "Bring a pen", "Reload the page to see this part"]) expect(html).toContain(t);
  });
});
