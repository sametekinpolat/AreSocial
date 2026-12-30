import { FlatList, Text } from "react-native";
// Before the router's test library, which would replace the mock in setup.ts.
import "react-native-reanimated";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router, Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import type { DirectMessage } from "@aresocial/shared/api";
import ConversationScreen from "@/app/(app)/messages/[id]";
import PostScreen from "@/app/(app)/posts/[id]";
import { usePushSetup } from "@/hooks/use-push";
import { api } from "@/lib/api";
import { openConversation } from "@/lib/open-conversation";
import { CommentDraftsProvider } from "@/providers/comment-drafts";
import { RealtimeProvider } from "@/providers/realtime";
import { resetAppState, setAppState } from "./app-state";
import { makeComment, makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";
import { fakePhone, response } from "./tapped-pushes";

/** Tapped pushes with the real router and the real chat and post screens (#489). */

jest.mock("@/lib/push", () => ({
  ...jest.requireActual("@/lib/push"),
  pushAvailable: true,
  getPushPermission: jest.fn(async () => "denied"),
  getPushToken: jest.fn(async () => null),
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/live-stream", () => ({ startLiveStream: jest.fn(() => ({ stop: jest.fn() })) }));
jest.mock("@/providers/session", () => {
  const session = { status: "signed-in", user: { id: "me" } };
  return { useSession: () => session };
});
jest.mock("@/lib/api", () => ({
  api: {
    conversations: { get: jest.fn(), read: jest.fn(async () => undefined), list: jest.fn(async () => ({ conversations: [], nextCursor: null })) },
    posts: { get: jest.fn(), comments: jest.fn() },
    comments: { thread: jest.fn() },
    me: {
      unread: jest.fn(async () => ({ notifications: 0, messages: 0 })),
      notifications: { unread: jest.fn(async () => ({ unread: 0 })), read: jest.fn(async () => undefined) },
    },
    stream: { url: "http://192.168.1.20:3000/api/v1/stream", accessToken: jest.fn() },
  },
}));

const FIRST = "0b6c2f3e-1d2a-4c5b-9e8f-7a6b5c4d3e2f";
const SECOND = "1c7d3a4f-2e3b-4d6c-8f9a-8b7c6d5e4f3a";

let client: QueryClient;
let phone: ReturnType<typeof fakePhone>;
let messages: Record<string, DirectMessage[]>;
const arrive = (chat: string, body: string) => {
  const list = (messages[chat] ??= []);
  const createdAt = new Date(Date.UTC(2026, 11, 1, 12, list.length)).toISOString();
  list.push({ id: `${chat}-${list.length}`, conversationId: chat, senderId: "can", body, createdAt, state: "visible" });
};

function Layout() {
  usePushSetup();
  return <Stack />;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetAppState();
  client = testQueryClient();
  phone = fakePhone();
  messages = {};
  arrive("a", "Hi from Can");
  arrive("b", "Hi from Deniz");
  jest.mocked(api.conversations.get).mockImplementation(async (id) => ({
    id,
    other: { id: `other-${id}`, username: "can", handle: "can", name: null, image: null, badge: null, deleted: false },
    messages: [...messages[id]],
    nextCursor: null,
    canSend: { allowed: true, reason: null, conversationId: id },
  }));
  jest.mocked(api.posts.get).mockImplementation(async (id) => makePost({ id }));
  jest.mocked(api.posts.comments).mockResolvedValue({ items: [makeComment({ id: "top", body: "Top comment" })], nextCursor: null });
  jest.mocked(api.comments.thread).mockImplementation(async (id) => ({
    postId: "p1",
    path: [id],
    items: [makeComment({ id, body: id === FIRST ? "First reply" : "Second reply" })],
  }));
});

let app: Awaited<ReturnType<typeof renderRouter>>;
async function open(initialUrl: string) {
  app = await renderRouter(
    { _layout: Layout, index: () => <Text>Home</Text>, "messages/[id]": ConversationScreen, "posts/[id]": PostScreen, "u/[username]": () => <Text>Profile</Text> },
    {
      initialUrl,
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <TestProviders client={client}>
          <RealtimeProvider>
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
const tap = (url: string, id = "push") => act(async () => phone.tap(response(id, { url }, ++taps)));
const here = () => app.getPathname();

describe("a push for the chat on screen", () => {
  it("adds no screen, shows the message and keeps the unsent text; Back leaves in one step", async () => {
    await open("/");
    await go("/messages/a");
    await screen.findByText("Hi from Can");
    await fireEvent.changeText(screen.getByLabelText("Message"), "I was say");
    const toNewest = jest.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});

    for (const answer of ["One", "Two", "Three"]) {
      await setAppState("background");
      arrive("a", answer);
      await setAppState("active");
      toNewest.mockClear();
      // The same id each time, as the server sends them.
      await tap("/messages/a");
      expect(await screen.findByText(answer)).toBeOnTheScreen();
      expect(toNewest).toHaveBeenCalledWith({ offset: 0, animated: false });
    }
    expect(screen.getByLabelText("Message")).toHaveProp("value", "I was say");
    expect(openConversation()).toBe("a");
    await back();
    expect(here()).toBe("/");
    toNewest.mockRestore();
  });
});

it("a push for another chat opens it, and Back returns to the first with its text", async () => {
  await open("/");
  await go("/messages/a");
  await screen.findByText("Hi from Can");
  await fireEvent.changeText(screen.getByLabelText("Message"), "I was say");
  await tap("/messages/b");
  expect(await screen.findByText("Hi from Deniz")).toBeOnTheScreen();
  expect(openConversation()).toBe("b");
  await back();
  expect(here()).toBe("/messages/a");
  expect(openConversation()).toBe("a");
  expect(screen.getByLabelText("Message")).toHaveProp("value", "I was say");
});

it("a chat with a profile above it opens on top", async () => {
  await open("/messages/a");
  await go("/u/can");
  await tap("/messages/a");
  expect(here()).toBe("/messages/a");
  await back();
  expect(here()).toBe("/u/can");
});

it("a push that starts the app opens its screen once, and Back goes to the app", async () => {
  phone.tap(response("start", { url: "/messages/a" }, ++taps));
  await open("/");
  expect(await screen.findByText("Hi from Can")).toBeOnTheScreen();
  await back();
  expect(here()).toBe("/");
});

describe("a push for the post on screen", () => {
  /** The comment field (a native rich-text input): the user types, and hasn't paused yet. */
  const type = async (label: string, html: string) => {
    const field = screen.getByLabelText(label);
    (field.props.editorApi as { html?: string }).html = html;
    await act(async () => field.props.onChangeText({ nativeEvent: { value: "" } }));
    return field;
  };

  it("shows each new reply and scrolls to it, adds no screen, and keeps the reply being written", async () => {
    const scroll = jest.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {});
    await open("/");
    await go("/posts/p1");
    await fireEvent.press((await screen.findAllByRole("button", { name: /^Reply to/ }))[0]);
    const field = await type("Reply", "<html>\n<p>Half a sent</p>\n</html>");

    for (const [comment, text] of [[FIRST, "First reply"], [SECOND, "Second reply"]]) {
      scroll.mockClear();
      await tap(`/posts/p1?comment=${comment}`);
      expect(await screen.findByText(text)).toBeOnTheScreen();
      await waitFor(() => expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ index: 0, animated: false })));
      // The same native field, with what is in it.
      expect(screen.getByLabelText("Reply").props.editorApi).toBe(field.props.editorApi);
    }
    // The same one again, after scrolling away.
    await fireEvent(screen.getByTestId("comments"), "touchStart");
    scroll.mockClear();
    await tap(`/posts/p1?comment=${SECOND}`);
    await waitFor(() => expect(scroll).toHaveBeenCalled());
    await back();
    expect(here()).toBe("/");
    scroll.mockRestore();
  });

  it("loads the post and its comments again when the push has no comment", async () => {
    await open("/posts/p1");
    await screen.findByText("Top comment");
    jest.mocked(api.posts.get).mockClear();
    jest.mocked(api.posts.comments).mockResolvedValue({ items: [makeComment({ id: "new", body: "Just in" })], nextCursor: null });
    await tap("/posts/p1");
    expect(await screen.findByText("Just in")).toBeOnTheScreen();
    expect(api.posts.get).toHaveBeenCalledTimes(1);
  });

  it("opens another post on top", async () => {
    await open("/posts/p1");
    await screen.findByText("Top comment");
    await tap("/posts/p2");
    expect(here()).toBe("/posts/p2");
    await back();
    expect(here()).toBe("/posts/p1");
  });
});
