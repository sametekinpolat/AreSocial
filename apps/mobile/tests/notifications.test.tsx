import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import type { AppNotification, NotificationsResponse } from "@aresocial/shared/api";
import type { ModerationNotice } from "@aresocial/shared/moderation";
import { ApiRequestError } from "@aresocial/shared/client";
import type { NotificationFilter, NotificationsQuery } from "@aresocial/shared/validations/api";
import { resolveCommunityColor } from "@aresocial/shared/design";
import NotificationsTab from "@/app/(app)/(tabs)/notifications";
import { notificationText } from "@/components/notifications/notification-list";
import { Avatar } from "@/components/ui";
import { myCommunitiesKey } from "@/hooks/use-my-communities";
import { isInFilter, notificationKeys, useNotifications, useOlderNotifications } from "@/hooks/use-notifications";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";
import { loadAppStyles } from "./styled";

loadAppStyles();

/** The Notifications tab (#163): the web's list, read marks and invite answers. */

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useFocusEffect: jest.fn(),
  usePathname: () => "/notifications",
  useLocalSearchParams: () => mockParams,
  useNavigation: () => mockNavigation,
}));
let mockParams: { open?: string } = {};
const mockNavigation = { setParams: jest.fn() };
jest.mock("@/components/layout/top-bar", () => ({ TopBar: () => null }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    me: { notifications: { list: jest.fn(), unread: jest.fn(), read: jest.fn(), readAll: jest.fn() } },
    invites: { answer: jest.fn() },
  },
}));
const mockSession = { status: "signed-in" };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

const base: AppNotification = {
  id: "n1",
  type: "REPLY",
  isRead: false,
  createdAt: new Date(Date.now() - 60_000).toISOString(),
  actorHandle: "maya",
  actorUsername: "maya",
  postId: "p1",
  postTitle: "Exam tips",
  communityName: "cs_students",
  commentId: "c1",
  inviteCommunityName: null,
  inviteId: null,
  inviteStatus: null,
  excerpt: "Good **luck**",
  reportCount: null,
  reportCategory: null,
  siteWide: false,
  badgeName: null,
  note: null,
  conversationId: null,
  href: "/communities/cs_students/comments/p1/exam-tips#comment-c1",
};
const invite: AppNotification = {
  ...base,
  id: "n2",
  type: "COMMUNITY_INVITE",
  actorHandle: "host",
  actorUsername: "host",
  postId: null,
  postTitle: null,
  communityName: null,
  commentId: null,
  excerpt: null,
  inviteId: "i1",
  inviteCommunityName: "chess",
  inviteStatus: "PENDING",
  href: "/communities/chess",
};
const read: AppNotification = {
  ...base,
  id: "n3",
  type: "COMMUNITY_EVENT",
  isRead: true,
  actorHandle: null,
  actorUsername: null,
  postId: null,
  postTitle: "Spring tournament",
  communityName: "chess",
  excerpt: null,
  href: "/communities/chess",
};

let client: QueryClient;
const wrap = () => render(<TestProviders client={client}><NotificationsTab /></TestProviders>);
const response = (items: AppNotification[]): NotificationsResponse => ({ items, unread: items.filter((n) => !n.isRead).length });

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  mockSession.status = "signed-in";
  jest.mocked(api.me.notifications.list).mockResolvedValue(response([base, invite, read]));
  jest.mocked(api.me.notifications.read).mockResolvedValue(undefined);
  jest.mocked(api.me.notifications.readAll).mockResolvedValue(undefined);
  jest.mocked(api.invites.answer).mockResolvedValue({ status: "ACCEPTED", message: "You joined the community." });
});

describe("notificationText", () => {
  it("uses the web's words", () => {
    expect(notificationText(base)).toBe("u/maya replied in “Exam tips”");
    expect(notificationText(invite)).toBe("u/host invited you to join c/chess");
    expect(notificationText(read)).toBe("New event in c/chess: “Spring tournament”");
    expect(notificationText({ ...base, type: "MENTION", postTitle: null })).toBe("u/maya mentioned you");
  });

  it("says when the post is gone (#472)", () => {
    const gone = { postTitle: null, postUnavailable: true };
    expect(notificationText({ ...base, ...gone })).toBe("u/maya replied in a post that's no longer available");
    expect(notificationText({ ...base, ...gone, type: "MENTION" })).toBe("u/maya mentioned you in a post that's no longer available");
    expect(notificationText({ ...read, ...gone })).toBe("New event in c/chess: no longer available");
  });

  it("says how many reports wait, and names urgent ones without the reporter (#146)", () => {
    const alert = { ...base, type: "REPORTS" as const, actorHandle: null, actorUsername: null, postId: null, postTitle: null };
    expect(notificationText({ ...alert, reportCount: 3 })).toBe("3 reports waiting in c/cs_students");
    expect(notificationText({ ...alert, reportCount: 1, siteWide: true, communityName: null })).toBe("1 report waiting site-wide");
    expect(notificationText({ ...alert, reportCount: 0 })).toBe("No reports waiting in c/cs_students anymore");
    expect(notificationText({ ...alert, type: "URGENT_REPORT", reportCategory: "SELF_HARM" })).toBe(
      "Urgent report in c/cs_students: Self-harm or suicide"
    );
  });
});

describe("the picture on a notification (#563)", () => {
  const PHOTO = "https://cdn.example.com/avatars/maya.webp";
  const show = async (n: AppNotification) => {
    jest.mocked(api.me.notifications.list).mockResolvedValue(response([n]));
    await wrap();
    await screen.findByText(notificationText(n));
  };

  it("is the person's photo, or their initials when it can't be loaded", async () => {
    await show({ ...base, actorImage: PHOTO });
    expect(screen.getByLabelText("maya").props.source).toEqual([{ uri: PHOTO }]);
    expect(screen.queryByText("MA")).toBeNull();

    await fireEvent(screen.getByLabelText("maya"), "error", { nativeEvent: { error: "404" } });
    expect(screen.getByText("MA")).toBeOnTheScreen();
  });

  it.each([
    ["without a photo", null],
    ["from a server that doesn't send photos", undefined],
  ])("is their initials %s", async (_, actorImage) => {
    await show({ ...base, actorImage });
    expect(screen.getByText("MA")).toBeOnTheScreen();
  });

  it("is the community's, in its colour and shape, when nobody is named", async () => {
    jest.mocked(api.me.notifications.list).mockResolvedValue(response([read]));
    await render(
      <TestProviders client={client}>
        <NotificationsTab />
        <Avatar name="expected" shape="squircle" color={resolveCommunityColor("chess")} />
      </TestProviders>,
    );
    await screen.findByText(notificationText(read));
    const styleOf = (name: string) => StyleSheet.flatten(screen.getByLabelText(name).props.style);
    expect(styleOf("expected")).toMatchObject({ borderRadius: expect.any(Number) });
    expect(styleOf("chess")).toEqual(styleOf("expected"));
  });
});

describe("a moderation decision (#537)", () => {
  const notice: AppNotification = {
    ...base, id: "n10", type: "MODERATION", summary: "A moderator made a decision about you or your content.", actorHandle: null, actorUsername: null,
    postId: null, commentId: null, communityName: "chess", postTitle: "Selling notes", excerpt: null, note: "Rule 2",
    moderation: { removed: "post", restriction: null, lifted: null, byTeam: false }, href: "/communities/chess",
  };

  it("says what was done and why, and opens the community", async () => {
    jest.mocked(api.me.notifications.list).mockResolvedValue(response([notice]));
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: "Unread. A moderator removed your post “Selling notes” from c/chess. Reason: Rule 2" }));
    expect(router.push).toHaveBeenCalledWith("/communities/chess");
  });

  it("falls back to the summary for a decision this app can't read", () => {
    expect(notificationText({ ...notice, moderation: { ...notice.moderation, removed: "event" } as never })).toBe(notice.summary);
    expect(notificationText({ ...notice, moderation: null })).toBe(notice.summary);
  });
});

describe("a new role (#537)", () => {
  const n: AppNotification = { ...base, type: "COMMUNITY_ROLE", summary: "Your role in a community changed.", communityName: "chess", role: { change: "MODERATOR_ADDED" } };

  it("says what changed, or its summary when this app can't read it", () => {
    expect(notificationText(n)).toBe("You are now a moderator of c/chess.");
    expect(notificationText({ ...n, role: { change: "HELPER" } as never })).toBe(n.summary);
  });
});

describe("a deleted community (#399)", () => {
  const deleted: AppNotification = {
    ...base, id: "n9", type: "COMMUNITY_DELETED", actorHandle: null, actorUsername: null, postId: null, postTitle: null, communityName: "chess", excerpt: null, href: null,
  };

  it("tells its moderators, and tapping only marks it read: there's no page to open", async () => {
    jest.mocked(api.me.notifications.list).mockResolvedValue(response([deleted]));
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: /Unread\. c\/chess was deleted by its owner/ }));
    expect(api.me.notifications.read).toHaveBeenCalledWith("n9");
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("a type newer than the app (#444)", () => {
  const unknown = {
    ...base, id: "n8", type: "JOIN_REQUEST", summary: "Someone asked to join your community.", actorHandle: null, actorUsername: null, postId: null, postTitle: null, commentId: null, communityName: "chess", excerpt: null, href: null,
  } as unknown as AppNotification;
  const show = async (...items: AppNotification[]) => {
    jest.mocked(api.me.notifications.list).mockResolvedValue(response(items));
    await wrap();
  };
  beforeEach(() => void jest.spyOn(console, "warn").mockImplementation(() => {}));

  it("shows its summary among the others, and tapping only marks it read", async () => {
    await show(base, unknown, read);
    expect(await screen.findByText("2 unread")).toBeOnTheScreen();
    expect(screen.getByText("u/maya replied in “Exam tips”")).toBeOnTheScreen();
    expect(screen.getByText("New event in c/chess: “Spring tournament”")).toBeOnTheScreen();
    expect(screen.getByText("Notification ·")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Unread. Someone asked to join your community." }));
    expect(api.me.notifications.read).toHaveBeenCalledWith("n8");
    expect(router.push).not.toHaveBeenCalled();
    expect(await screen.findByText("1 unread")).toBeOnTheScreen();
  });

  it("has a sentence without a summary, and filters and marks all read", async () => {
    await show({ ...unknown, summary: undefined }, read);
    await fireEvent.press(await screen.findByRole("tab", { name: /Unread/ }));
    expect(await screen.findByText("You have a new notification")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("button", { name: "Mark all read" }));
    expect(await screen.findByText("You're all caught up")).toBeOnTheScreen();
  });

  it.each([
    ["post", "/communities/chess/comments/p7/welcome", "/posts/p7"],
    ["conversation", "/messages/c7", "/messages/c7"],
  ])("opens its %s when it has one", async (_, href, target) => {
    await show({ ...unknown, href });
    await fireEvent.press(await screen.findByRole("button", { name: /Someone asked to join/ }));
    expect(router.push).toHaveBeenCalledWith(target);
    expect(api.me.notifications.read).toHaveBeenCalledWith("n8");
  });

  it("offers no answer to an invite with an unknown status", async () => {
    await show({ ...invite, inviteStatus: "WITHDRAWN" as never });
    expect(await screen.findByText("u/host invited you to join c/chess")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Accept|Decline/ })).toBeNull();
  });

  it("shows that an invite expired, with nothing to answer (#459)", async () => {
    await show({ ...invite, inviteStatus: "EXPIRED" });
    expect(await screen.findByText("Expired")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Accept|Decline/ })).toBeNull();
  });
});

describe("what a tap opens (#425)", () => {
  const bare: AppNotification = {
    ...base, id: "n7", actorHandle: null, actorUsername: null, postId: null, postTitle: null, communityName: null, commentId: null, excerpt: null, href: null,
  };
  const COMMENT = "0b6c2f3e-1d2a-4c5b-9e8f-7a6b5c4d3e2f";
  /** `withoutHref`: what opens when an older server sends no link and the app finds the target itself. */
  type Opens = { screen: string } | { page: string } | null;
  type Case = { fields: Partial<AppNotification>; opens: Opens; withoutHref?: Opens };
  const post = "/communities/chess/comments/p1/exam-tips";
  const toPost = { screen: "/posts/p1" };
  const toComment = { screen: `/posts/p1?comment=${COMMENT}` };
  const ban: ModerationNotice = { removed: null, restriction: { type: "BAN", until: null }, lifted: null, byTeam: false };

  /** Links as the server sends them. By type, so a new type without a case fails the type check. */
  const cases: Record<AppNotification["type"], Case[]> = {
    REPLY: [
      { fields: { postId: "p1", href: `${post}?comment=${COMMENT}` }, opens: toComment, withoutHref: toPost },
      // From a server before #419.
      { fields: { postId: "p1", href: `${post}#comment-${COMMENT}` }, opens: toComment, withoutHref: toPost },
      // About a post that's gone (#472).
      { fields: { postUnavailable: true, communityName: "chess", href: "/communities/chess" }, opens: { screen: "/communities/chess" } },
    ],
    MENTION: [{ fields: { postId: "p1", href: `${post}?comment=${COMMENT}` }, opens: toComment, withoutHref: toPost }],
    COMMUNITY_INVITE: [{ fields: { inviteCommunityName: "chess", href: "/communities/chess" }, opens: { screen: "/communities/chess" } }],
    COMMUNITY_EVENT: [{ fields: { postId: "p1", communityName: "chess", href: post }, opens: { screen: "/posts/p1" } }],
    DIRECT_MESSAGE: [
      { fields: { conversationId: "c1", href: "/messages/c1" }, opens: { screen: "/messages/c1" } },
      { fields: { href: "/messages" }, opens: { screen: "/messages" } },
    ],
    REPORTS: [
      { fields: { communityName: "chess", reportCount: 2, href: "/communities/chess/moderation" }, opens: { screen: "/moderation/chess" } },
      { fields: { siteWide: true, reportCount: 2, href: "/moderation" }, opens: { screen: "/moderation" } },
    ],
    URGENT_REPORT: [
      { fields: { communityName: "chess", href: "/communities/chess/moderation" }, opens: { screen: "/moderation/chess" } },
      { fields: { siteWide: true, href: "/moderation" }, opens: { screen: "/moderation" } },
    ],
    BADGE_REVOKED: [{ fields: { badgeName: "Staff" }, opens: null }],
    MALWARE_BLOCKED: [
      { fields: { actorHandle: "ada", actorUsername: "ada", href: "/u/ada" }, opens: { screen: "/u/ada" } },
      { fields: { actorHandle: "[deleted]" }, opens: null },
    ],
    COMMUNITY_DELETED: [{ fields: { communityName: "chess" }, opens: null }],
    MODERATION: [
      { fields: { communityName: "chess", moderation: ban, href: "/communities/chess" }, opens: { screen: "/communities/chess" } },
      { fields: { moderation: { ...ban, restriction: null, removed: "message", byTeam: true } }, opens: null },
    ],
    COMMUNITY_ROLE: [
      { fields: { communityName: "chess", role: { change: "OWNER" }, href: "/communities/chess/moderation" }, opens: { screen: "/moderation/chess" } },
      { fields: { communityName: "chess", role: { change: "MODERATOR_REMOVED" }, href: "/communities/chess" }, opens: { screen: "/communities/chess" } },
    ],
  };
  const all = Object.entries(cases).flatMap(([type, list]) =>
    list.map(({ fields, opens, withoutHref = opens }) => ({ n: { ...bare, ...fields, type: type as AppNotification["type"] }, type, href: fields.href ?? "nothing", opens, withoutHref }))
  );
  const show = async (n: AppNotification) => {
    jest.mocked(api.me.notifications.list).mockResolvedValue(response([n]));
    await wrap();
    return screen.findByLabelText(`${n.isRead ? "" : "Unread. "}${notificationText(n)}`);
  };

  // An older server sends no href; the app then finds the same target itself.
  // Such a server never sends COMMUNITY_ROLE (#537), which is newer than href.
  describe.each([["with the server's link", true], ["from a server that sends no link", false]])("%s", (_, sent) => {
    it.each(sent ? all : all.filter(({ type }) => type !== "COMMUNITY_ROLE"))("$type about $href: marks it read and opens its target", async ({ n, withoutHref, ...rest }) => {
      const opens = sent ? rest.opens : withoutHref;
      const row = await show(sent ? n : { ...n, href: undefined });
      expect(row.props.accessibilityHint).toBe(opens ? undefined : "Marks it as read");
      await fireEvent.press(row);
      expect(api.me.notifications.read).toHaveBeenCalledWith("n7");
      expect(await screen.findByText("You're all caught up.")).toBeOnTheScreen();
      expect(jest.mocked(router.push).mock.calls).toEqual(opens && "screen" in opens ? [[opens.screen]] : []);
      expect(jest.mocked(WebBrowser.openBrowserAsync).mock.calls.map(([url]) => url)).toEqual(opens && "page" in opens ? [opens.page] : []);
    });
  });

  describe("a tapped push that names one (#464)", () => {
    afterEach(() => {
      mockParams = {};
    });

    it("marks it read and opens it once, as a tap on its row does", async () => {
      mockParams = { open: "n7" };
      jest.mocked(api.me.notifications.list).mockResolvedValue(
        response([{ ...bare, type: "URGENT_REPORT", communityName: "chess", href: "/communities/chess/moderation" }])
      );
      await wrap();
      await waitFor(() => expect(router.push).toHaveBeenCalledWith("/moderation/chess"));
      expect(await screen.findByText("You're all caught up.")).toBeOnTheScreen();
      expect(router.push).toHaveBeenCalledTimes(1);
      expect(api.me.notifications.read).toHaveBeenCalledWith("n7");
      expect(mockNavigation.setParams).toHaveBeenCalledWith({ open: undefined });
    });

    it("stays on the list when it isn't there any more", async () => {
      mockParams = { open: "gone" };
      await show({ ...bare, type: "URGENT_REPORT", siteWide: true, href: "/moderation" });
      expect(router.push).not.toHaveBeenCalled();
      expect(api.me.notifications.read).not.toHaveBeenCalled();
    });
  });

  it("is plain text once read, when there is nothing to open", async () => {
    await show({ ...bare, type: "BADGE_REVOKED", isRead: true });
    expect(screen.queryByRole("button", { name: /removed one of your badges/ })).toBeNull();
  });

  it.each(["https://evil.example/u/ada", "//evil.example", "/\\evil.example"])("opens nothing for %s", async (href) => {
    await fireEvent.press(await show({ ...bare, type: "MENTION", href }));
    expect(api.me.notifications.read).toHaveBeenCalledWith("n7");
    expect(router.push).not.toHaveBeenCalled();
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });
});

describe("the Notifications tab", () => {
  it("lists notifications with the unread count, and opens a post, marking it read", async () => {
    await wrap();
    expect(await screen.findByText("2 unread")).toBeOnTheScreen();
    expect(screen.getByText("u/maya replied in “Exam tips”")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: /Unread\. u\/maya replied/ }));
    expect(api.me.notifications.read).toHaveBeenCalledWith("n1");
    expect(router.push).toHaveBeenCalledWith("/posts/p1");
    expect(await screen.findByText("1 unread")).toBeOnTheScreen();
    expect(client.getQueryData(notificationKeys.unread)).toEqual({ unread: 1 });
  });

  it("opens the community for events, without marking a read one again", async () => {
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: "New event in c/chess: “Spring tournament”" }));
    expect(router.push).toHaveBeenCalledWith("/communities/chess");
    expect(api.me.notifications.read).not.toHaveBeenCalled();
  });

  it("marks all read and filters to unread", async () => {
    await wrap();
    await fireEvent.press(await screen.findByRole("tab", { name: /Unread/ }));
    expect(screen.queryByText("New event in c/chess: “Spring tournament”")).toBeNull();
    await fireEvent.press(await screen.findByRole("button", { name: "Mark all read" }));
    expect(api.me.notifications.readAll).toHaveBeenCalledWith(base.createdAt);
    expect(await screen.findByText("You're all caught up")).toBeOnTheScreen();
  });

  it("accepts an invite in place, and refreshes your communities", async () => {
    client.setQueryData(myCommunitiesKey, []);
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: "Accept invite to c/chess" }));
    await waitFor(() => expect(api.invites.answer).toHaveBeenCalledWith("i1", true));
    expect(await screen.findByText("Joined")).toBeOnTheScreen();
    expect(await screen.findByText("You joined c/chess")).toBeOnTheScreen();
    expect(api.me.notifications.read).toHaveBeenCalledWith("n2");
    expect(client.getQueryState(myCommunitiesKey)?.isInvalidated).toBe(true);
  });

  it("declines an invite", async () => {
    jest.mocked(api.invites.answer).mockResolvedValue({ status: "REJECTED", message: "Invite declined." });
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: "Decline invite to c/chess" }));
    expect(await screen.findByText("Declined")).toBeOnTheScreen();
  });

  it("shows why an invite couldn't be accepted", async () => {
    jest.mocked(api.invites.answer).mockRejectedValue(new ApiRequestError("FORBIDDEN", "This community is closed.", 403));
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: "Accept invite to c/chess" }));
    expect(await screen.findByText("This community is closed.")).toBeOnTheScreen();
  });

  it("has an empty state", async () => {
    jest.mocked(api.me.notifications.list).mockResolvedValue(response([]));
    await wrap();
    expect(await screen.findByText("Nothing here yet")).toBeOnTheScreen();
  });

  it("keeps the list when a refresh fails (#374)", async () => {
    client.setQueryData(notificationKeys.list("all"), response([base]));
    jest.mocked(api.me.notifications.list).mockRejectedValue(new ApiRequestError("NETWORK", "Can't reach AreSocial. Check your connection and try again.", 0));
    await wrap();
    await waitFor(() => expect(client.getQueryState(notificationKeys.list("all"))?.status).toBe("error"));
    await act(() => new Promise((drawn) => setTimeout(drawn, 0)));
    expect(screen.getByText("u/maya replied in “Exam tips”")).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load notifications")).toBeNull();
  });

  it("shows the error with nothing loaded, and loads after trying again", async () => {
    jest.mocked(api.me.notifications.list).mockRejectedValueOnce(new ApiRequestError("NETWORK", "Can't reach AreSocial. Check your connection and try again.", 0));
    await wrap();
    expect(await screen.findByText("Couldn't load notifications")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("2 unread")).toBeOnTheScreen();
  });

  it("asks guests to log in, without loading anything", async () => {
    mockSession.status = "signed-out";
    await wrap();
    expect(screen.getByText("Log in to see your notifications")).toBeOnTheScreen();
    expect(api.me.notifications.list).not.toHaveBeenCalled();
  });
});

describe("older notifications and filters (#475)", () => {
  const list = jest.mocked(api.me.notifications.list);
  const HOUR = 3_600_000;
  const at = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
  const reply = (id: string, hours: number, extra: Partial<AppNotification> = {}): AppNotification => ({ ...base, id, actorHandle: id, actorUsername: id, createdAt: at(hours), ...extra });
  const row = (id: string) => screen.queryByText(`u/${id} replied in “Exam tips”`);
  /** A server with pages of two, and filters. */
  let saved: AppNotification[];
  const serve = async ({ filter = "all", cursor, since }: NotificationsQuery = {}): Promise<NotificationsResponse> => {
    const matching = saved.filter((n) => isInFilter(n, filter));
    const start = cursor ? matching.findIndex((n) => n.id === cursor) + 1 : 0;
    const count = Math.max(2, since ? matching.filter((n) => n.createdAt >= since).length : 0);
    const items = matching.slice(start, start + count);
    return {
      items: items.map((n) => ({ ...n })),
      unread: saved.filter((n) => !n.isRead).length,
      nextCursor: matching.length > start + count ? items.at(-1)!.id : null,
      newest: saved[0]?.createdAt ?? null,
    };
  };
  beforeEach(() => {
    saved = [reply("ada", 1), reply("ben", 30), reply("cleo", 24 * 10), reply("dan", 24 * 60)];
    list.mockImplementation(serve);
  });

  /** One filter's list and the batch after it, as the screen uses them. */
  const useBoth = (filter: NotificationFilter) => {
    const { data, refetch } = useNotifications(filter);
    return { data, refetch, older: useOlderNotifications(filter, data) };
  };
  const wrapper = ({ children }: { children: React.ReactNode }) => <TestProviders client={client}>{children}</TestProviders>;
  const load = async (filter: NotificationFilter = "all") => {
    const { result } = await renderHook(() => useBoth(filter), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    return result;
  };
  const ids = (result: { current: ReturnType<typeof useBoth> }) => result.current.data!.items.map((n) => n.id);
  const loadOlder = (result: { current: ReturnType<typeof useBoth> }) => act(async () => void (await result.current.older.fetchNextPage()));

  it("shows older ones too, under the web's age groups, down to the end", async () => {
    await wrap();
    await waitFor(() => expect(row("dan")).toBeOnTheScreen());
    expect(["ada", "ben", "cleo"].every((id) => row(id))).toBe(true);
    for (const name of ["Last 24 hours", "This week", "This month", "Earlier"]) expect(screen.getByRole("header", { name })).toBeOnTheScreen();
    expect(await screen.findByText("No older notifications.")).toBeOnTheScreen();
  });

  it("adds a batch once, announces it, and keeps it when the list loads again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions");
    const result = await load();
    expect(ids(result)).toEqual(["ada", "ben"]);
    await loadOlder(result);
    await waitFor(() => expect(ids(result)).toEqual(["ada", "ben", "cleo", "dan"]));
    expect(announce).toHaveBeenLastCalledWith("2 older notifications loaded. There are no more.", { queue: true });
    expect(result.current.older.hasNextPage).toBe(false);

    saved.unshift(reply("eve", 0));
    await act(async () => void (await result.current.refetch()));
    await waitFor(() => expect(ids(result)).toEqual(["eve", "ada", "ben", "cleo", "dan"]));
  });

  it("keeps older ones that arrive while the list is loading again", async () => {
    const result = await load();
    let arrive!: () => void;
    list.mockImplementationOnce(async (query) => {
      const answer = await serve(query);
      return new Promise((resolve) => (arrive = () => resolve(answer)));
    });
    await act(async () => void result.current.refetch());
    await loadOlder(result);
    await waitFor(() => expect(ids(result)).toHaveLength(4));
    await act(async () => arrive());
    await act(() => new Promise((drawn) => setTimeout(drawn, 20)));
    expect(ids(result)).toEqual(["ada", "ben", "cleo", "dan"]);
  });

  it("says when older ones can't be loaded, and tries again", async () => {
    const result = await load();
    list.mockRejectedValueOnce(new ApiRequestError("NETWORK", "Can't reach AreSocial.", 0));
    await loadOlder(result);
    await waitFor(() => expect(result.current.older.isError).toBe(true));
    expect(ids(result)).toEqual(["ada", "ben"]);
    await loadOlder(result);
    await waitFor(() => expect(ids(result)).toHaveLength(4));
    expect(result.current.older.isError).toBe(false);
  });

  it("has the web's five filters, each with its own list and empty text", async () => {
    saved.push(reply("old", 24 * 70, { ...invite, id: "old", createdAt: at(24 * 70), isRead: true, inviteStatus: "ACCEPTED" }));
    await wrap();
    await waitFor(() => expect(row("ada")).toBeOnTheScreen());
    expect(screen.getAllByRole("tab").map((tab) => tab.props.accessibilityState.selected)).toEqual([true, false, false, false, false]);

    // An answered invite, older than the first batch.
    await fireEvent.press(screen.getByRole("tab", { name: /Invites/ }));
    expect(await screen.findByText("u/host invited you to join c/chess")).toBeOnTheScreen();
    expect(screen.getByText("Joined")).toBeOnTheScreen();
    expect(row("ada")).toBeNull();
    await fireEvent.press(screen.getByRole("tab", { name: /Events/ }));
    expect(await screen.findByText("No events")).toBeOnTheScreen();
    expect(screen.getByText("4 unread")).toBeOnTheScreen();
  });

  it("drops one from Unread once it's read, keeps it under All, and counts it once", async () => {
    saved = saved.slice(0, 2);
    await wrap();
    await waitFor(() => expect(row("ada")).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole("tab", { name: /Unread/ }));
    await waitFor(() => expect(list).toHaveBeenCalledWith(expect.objectContaining({ filter: "unread" })));
    await fireEvent.press(await screen.findByRole("button", { name: /Unread\. u\/ada/ }));
    await waitFor(() => expect(row("ada")).toBeNull());
    expect(row("ben")).toBeOnTheScreen();
    expect(screen.getByText("1 unread")).toBeOnTheScreen();
    expect(screen.getByText("Unread · 1")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: /All/ }));
    await waitFor(() => expect(row("ada")).toBeOnTheScreen());
  });

  it("marks all read from inside a filter, up to the newest of any type", async () => {
    await wrap();
    await waitFor(() => expect(row("ada")).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole("tab", { name: /Events/ }));
    await screen.findByText("No events");
    await fireEvent.press(await screen.findByRole("button", { name: "Mark all read" }));
    expect(api.me.notifications.readAll).toHaveBeenCalledWith(saved[0].createdAt);
    expect(await screen.findByText("You're all caught up.")).toBeOnTheScreen();
  });

  it("works with a server older than pages and filters", async () => {
    list.mockImplementation(async () => response([base, invite, read]));
    await wrap();
    await fireEvent.press(await screen.findByRole("tab", { name: /Events/ }));
    expect(await screen.findByText("New event in c/chess: “Spring tournament”")).toBeOnTheScreen();
    expect(screen.queryByText("u/maya replied in “Exam tips”")).toBeNull();
  });
});
