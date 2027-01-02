import { Alert, Platform, Text } from "react-native";
// Before the router's test library, which would replace the mock in setup.ts.
import "react-native-reanimated";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import type { AppNotification, StreamEvent } from "@aresocial/shared/api";
import { DEFAULT_UPLOAD_SWITCHES } from "@aresocial/shared/upload-switches";
import AppLayout from "@/app/(app)/_layout";
import TabsLayout from "@/app/(app)/(tabs)/_layout";
import NotificationsTab from "@/app/(app)/(tabs)/notifications";
import AlertsScreen from "@/app/(app)/alerts";
import ComposeScreen from "@/app/(app)/compose";
import ConversationScreen from "@/app/(app)/messages/[id]";
import PostScreen from "@/app/(app)/posts/[id]";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { CommentDraftsProvider } from "@/providers/comment-drafts";
import { RealtimeProvider } from "@/providers/realtime";
import { resetAppState } from "./app-state";
import { makeComment, makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";
import { fakePhone, response } from "./tapped-pushes";

/** Tapped pushes that open Alerts (#716), with the real router, the app's own layouts and the real screens. */

jest.mock("@/lib/push", () => ({
  ...jest.requireActual("@/lib/push"),
  pushAvailable: true,
  getPushPermission: jest.fn(async () => "denied"),
  getPushToken: jest.fn(async () => null),
}));
jest.mock("@/lib/config", () => ({ ...jest.requireActual("@/lib/config"), API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
const mockStream: { emit?: (event: StreamEvent) => void } = {};
jest.mock("@/lib/live-stream", () => ({
  startLiveStream: jest.fn(({ onEvent }: { onEvent: (event: StreamEvent) => void }) => {
    mockStream.emit = onEvent;
    return { stop: jest.fn() };
  }),
}));
jest.mock("@/providers/session", () => {
  const session = { status: "signed-in", user: { id: "me", username: "ada", image: null } };
  return { useSession: () => session };
});
jest.mock("@/lib/api", () => ({
  api: {
    config: jest.fn(),
    conversations: { get: jest.fn(), read: jest.fn(async () => undefined), list: jest.fn(async () => ({ conversations: [], nextCursor: null })) },
    posts: { get: jest.fn(), comments: jest.fn() },
    communities: { settings: { flairs: jest.fn(async () => ({ flairs: [], required: false })) } },
    me: {
      communities: jest.fn(async () => [{ id: "c-study", name: "study" }]),
      unread: jest.fn(async () => ({ notifications: 1, messages: 0 })),
      notifications: { list: jest.fn(), unread: jest.fn(async () => ({ unread: 1 })), read: jest.fn(async () => undefined) },
    },
    stream: { url: "http://192.168.1.20:3000/api/v1/stream", accessToken: jest.fn() },
  },
}));

const alert = (id: string, actor: string, extra: Partial<AppNotification> = {}): AppNotification => ({
  id,
  type: "REPLY",
  isRead: false,
  createdAt: new Date().toISOString(),
  actorHandle: actor,
  actorUsername: actor,
  postId: "p9",
  postTitle: "Exam tips",
  communityName: "chess",
  commentId: null,
  inviteCommunityName: null,
  inviteId: null,
  inviteStatus: null,
  excerpt: null,
  reportCount: null,
  reportCategory: null,
  siteWide: false,
  badgeName: null,
  note: null,
  conversationId: null,
  href: "/posts/p9",
  ...extra,
});

let client: QueryClient;
let phone: ReturnType<typeof fakePhone>;
let saved: AppNotification[];
const list = jest.mocked(api.me.notifications.list);

beforeEach(() => {
  jest.clearAllMocks();
  resetAppState();
  client = testQueryClient();
  phone = fakePhone();
  saved = [alert("n1", "maya")];
  list.mockImplementation(async () => ({ items: saved.map((n) => ({ ...n })), unread: saved.filter((n) => !n.isRead).length }));
  jest.mocked(api.config).mockResolvedValue({ universityEmailDomains: [], staffEmailDomains: [], uploads: DEFAULT_UPLOAD_SWITCHES });
  jest.mocked(api.conversations.get).mockImplementation(async (id) => ({
    id,
    other: { id: "can", username: "can", handle: "can", name: null, image: null, badge: null, deleted: false },
    messages: [{ id: "m1", conversationId: id, senderId: "can", body: "Hi from Can", createdAt: "2026-12-01T12:00:00.000Z", state: "visible" }],
    nextCursor: null,
    canSend: { allowed: true, reason: null, conversationId: id },
  }));
  jest.mocked(api.posts.get).mockImplementation(async (id) => makePost({ id }));
  jest.mocked(api.posts.comments).mockResolvedValue({ items: [makeComment({ id: "top", body: "Top comment" })], nextCursor: null });
});
afterEach(() => jest.restoreAllMocks());

let toast: ReturnType<typeof useToast>;
function GetToast() {
  toast = useToast();
  return null;
}

let app: Awaited<ReturnType<typeof renderRouter>>;
async function open(initialUrl = "/") {
  app = await renderRouter(
    {
      "(app)/_layout": AppLayout,
      "(app)/(tabs)/_layout": TabsLayout,
      "(app)/(tabs)/index": () => <Text>Home</Text>,
      "(app)/(tabs)/communities": () => <Text>Communities</Text>,
      "(app)/(tabs)/notifications": NotificationsTab,
      "(app)/(tabs)/profile": () => <Text>Your profile</Text>,
      "(app)/alerts": AlertsScreen,
      "(app)/compose": ComposeScreen,
      "(app)/messages/[id]": ConversationScreen,
      "(app)/posts/[id]": PostScreen,
      "(app)/u/[username]": () => <Text>Profile</Text>,
      "(app)/moderation/index": () => <Text>Reports</Text>,
    },
    {
      initialUrl,
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <TestProviders client={client}>
          <RealtimeProvider>
            <GetToast />
            <CommentDraftsProvider>{children}</CommentDraftsProvider>
          </RealtimeProvider>
        </TestProviders>
      ),
    }
  );
}
const go = (path: string) => act(async () => router.push(path as never));
const back = () => act(async () => router.back());
let taps = 0;
const tap = (url = "/notifications") => act(async () => phone.tap(response("push", { url }, ++taps)));
const here = () => app.getPathname();
/** Every tab bar has one create button. Those under another screen count too. */
const tabBars = () => screen.getAllByLabelText("Create a post", { includeHiddenElements: true }).length;
const row = (actor: string) => screen.findByText(`u/${actor} replied in “Exam tips”`);

/** A rich-text field is native: what it holds shows in its `editorApi`. */
const type = async (label: string, html: string) => {
  const field = screen.getByLabelText(label);
  (field.props.editorApi as { html?: string }).html = html;
  await act(async () => field.props.onChangeText({ nativeEvent: { value: "" } }));
  return field;
};

describe("over another screen", () => {
  it("a chat: Alerts has no tab bar, and one Back returns to the text being written", async () => {
    await open();
    await go("/messages/a");
    await screen.findByText("Hi from Can");
    await fireEvent.changeText(screen.getByLabelText("Message"), "I was say");
    await tap();
    expect(here()).toBe("/alerts");
    expect(await row("maya")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Create a post")).toBeNull();
    expect(tabBars()).toBe(1);
    await back();
    expect(here()).toBe("/messages/a");
    expect(screen.getByLabelText("Message")).toHaveProp("value", "I was say");
    await back();
    expect(here()).toBe("/");
  });

  it("a post: one Back returns to the reply being written", async () => {
    await open();
    await go("/posts/p1");
    await fireEvent.press((await screen.findAllByRole("button", { name: /^Reply to/ }))[0]);
    const field = await type("Reply", "<html>\n<p>Half a sent</p>\n</html>");
    await tap();
    expect(here()).toBe("/alerts");
    await back();
    expect(here()).toBe("/posts/p1");
    // The same native field, with what is in it.
    expect(screen.getByLabelText("Reply").props.editorApi).toBe(field.props.editorApi);
  });

  it("a profile: one Back returns to it", async () => {
    await open();
    await go("/u/can");
    await tap();
    expect(here()).toBe("/alerts");
    expect(tabBars()).toBe(1);
    await back();
    expect(here()).toBe("/u/can");
  });

  it.each(["ios", "android"] as const)("toasts show in the composer, then in the screens above it, on %s (#491)", async (os) => {
    jest.replaceProperty(Platform, "OS", os);
    await open();
    const inside = async (message: string, label: string) => {
      await act(async () => toast(message));
      // In the same screen as `label`, and nowhere else.
      const shown = screen.getAllByText(message, { includeHiddenElements: true });
      expect(shown).toHaveLength(1);
      let screenOf = shown[0]!.parent;
      while (screenOf && !/Screen$/.test(String(screenOf.type))) screenOf = screenOf.parent;
      return screenOf ? within(screenOf).queryAllByLabelText(label, { includeHiddenElements: true }).length > 0 : null;
    };
    expect(await inside("On the page", "Create a post")).toBeNull();
    await go("/compose");
    await screen.findByLabelText("Post title");
    expect(await inside("In the composer", "Post title")).toBe(true);
    await tap();
    await row("maya");
    expect(await inside("In Alerts", "Post title")).toBe(false);
    await go("/posts/p1");
    await screen.findByText("Top comment");
    expect(await inside("In the post", "Post title")).toBe(false);
    for (let i = 0; i < 2; i++) await back();
    expect(await inside("Back in the composer", "Post title")).toBe(true);
  });

  it.each(["ios", "android"] as const)("the composer on %s: the draft stays and nothing asks to discard it", async (os) => {
    jest.replaceProperty(Platform, "OS", os);
    const asks = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await open();
    await go("/compose");
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "Exam tips");
    await tap();
    expect(here()).toBe("/alerts");
    expect(await row("maya")).toBeOnTheScreen();
    // An iPhone's sheet has no Back button of its own.
    const close = screen.queryByRole("button", { name: "Close" });
    if (os === "ios") await fireEvent.press(close!);
    else {
      expect(close).toBeNull();
      await back();
    }
    expect(here()).toBe("/compose");
    expect(screen.getByLabelText("Post title")).toHaveProp("value", "Exam tips");
    expect(asks).not.toHaveBeenCalled();
  });

  it("has no Close button over other screens, where an iPhone shows Back", async () => {
    await open();
    await go("/u/can");
    await tap();
    await row("maya");
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  });
});

it.each(["/", "/communities", "/profile"])("on the tab %s: switches to the Alerts tab and adds nothing", async (tab) => {
  await open(tab);
  await tap();
  expect(here()).toBe("/notifications");
  expect(await row("maya")).toBeOnTheScreen();
  expect(tabBars()).toBe(1);
  await tap();
  await back();
  expect(here()).toBe("/");
  expect(router.canGoBack()).toBe(false);
});

it("a second push while Alerts is open loads the list again and adds no screen", async () => {
  await open();
  await go("/u/can");
  await tap();
  await row("maya");
  saved = [alert("n2", "deniz"), ...saved];
  await tap();
  expect(await row("deniz")).toBeOnTheScreen();
  await back();
  expect(here()).toBe("/u/can");
});

it("a push that names a report opens it, and Back goes through Alerts to the screen that was open (#464)", async () => {
  saved = [
    alert("r1", "x", { type: "URGENT_REPORT", siteWide: true, href: "/moderation" }),
    alert("r2", "x", { type: "URGENT_REPORT", siteWide: true, href: "/posts/p9" }),
  ];
  await open();
  await go("/u/can");
  await tap("/notifications?open=r1");
  await waitFor(() => expect(here()).toBe("/moderation"));
  expect(api.me.notifications.read).toHaveBeenCalledWith("r1");
  await back();
  expect(here()).toBe("/alerts");
  expect(tabBars()).toBe(1);

  // Another one, while Alerts is open: only this one opens.
  await tap("/notifications?open=r2");
  await waitFor(() => expect(here()).toBe("/posts/p9"));
  await back();
  expect(here()).toBe("/alerts");
  await back();
  expect(here()).toBe("/u/can");
});

it("a push that starts the app opens the Alerts tab", async () => {
  phone.tap(response("start", { url: "/notifications" }, ++taps));
  await open();
  await waitFor(() => expect(here()).toBe("/notifications"));
  expect(tabBars()).toBe(1);
});

it("the list stays current, and reading an alert there lowers the badge", async () => {
  jest.spyOn(Math, "random").mockReturnValue(0);
  const badge = (name: string) => screen.queryByRole("tab", { name, includeHiddenElements: true });
  await open();
  await go("/u/can");
  await tap();
  await row("maya");
  saved = [alert("n2", "deniz"), ...saved];
  await act(async () => mockStream.emit!({ type: "unread", counts: { messages: 0, notifications: 2 } }));
  await waitFor(() => expect(badge("Notifications, 2 unread")).not.toBeNull());
  await fireEvent.press(await row("deniz"));
  expect(here()).toBe("/posts/p9");
  expect(api.me.notifications.read).toHaveBeenCalledWith("n2");
  await waitFor(() => expect(badge("Notifications, 1 unread")).not.toBeNull());
});
