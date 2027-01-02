import { FlatList, Platform } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { KeyboardController, KeyboardEvents } from "react-native-keyboard-controller";
import type { ConversationResponse, DirectMessage } from "@aresocial/shared/api";
import type { CommentData } from "@aresocial/shared/comments";
import PostScreen from "@/app/(app)/posts/[id]";
import { Conversation } from "@/components/messages/conversation";
import { catchUpConversation } from "@/hooks/use-messages";
import { postKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { useCatchUp } from "@/providers/realtime";
import { CommentDraftsProvider } from "@/providers/comment-drafts";
import { makeComment, makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

/**
 * Lists that move up with the keyboard (#562): the chat and a post's comments.
 * There's no real keyboard here: these check what the lists are told to do.
 */

jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    router: { push: jest.fn() },
    useLocalSearchParams: () => ({ id: "p1" }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    Stack: { Screen: () => null },
    useIsFocused: () => true,
    usePreventRemove: jest.fn(),
  };
});
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn() }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    posts: { get: jest.fn(), comments: jest.fn(), comment: jest.fn() },
    conversations: { read: jest.fn(async () => undefined) },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-in", user: { id: "me" } }) }));
jest.mock("@/providers/realtime", () => ({ useCatchUp: jest.fn(), useStreamEvents: jest.fn(), useRealtime: () => ({ gapCount: () => 0 }) }));
jest.mock("@/hooks/use-messages", () => ({ ...jest.requireActual("@/hooks/use-messages"), catchUpConversation: jest.fn() }));

/** The bottom safe area in TestProviders. */
const BOTTOM = 34;
const KEYBOARD = 334;
const LIFT = KEYBOARD - BOTTOM;

const listeners = new Map<string, Set<(e: { height: number }) => void>>();
const keyboard = (event: "keyboardWillShow" | "keyboardDidShow" | "keyboardWillHide", height = KEYBOARD) =>
  act(async () => listeners.get(event)?.forEach((listener) => listener({ height })));

let client: QueryClient;
const originalOS = Platform.OS;
beforeEach(() => {
  jest.clearAllMocks();
  listeners.clear();
  jest.mocked(KeyboardEvents.addListener).mockImplementation(((name: string, listener: (e: { height: number }) => void) => {
    const all = listeners.get(name) ?? new Set();
    listeners.set(name, all.add(listener));
    return { remove: () => all.delete(listener) };
  }) as unknown as typeof KeyboardEvents.addListener);
  client = testQueryClient();
});
afterEach(() => {
  Platform.OS = originalOS;
  jest.restoreAllMocks();
});

describe("a conversation", () => {
  const message = (id: string, minute: number): DirectMessage => ({
    id,
    conversationId: "c1",
    senderId: "u-deniz",
    body: id,
    createdAt: `2026-12-01T10:0${minute}:00.000Z`,
    state: "visible",
  });
  const other: ConversationResponse["other"] = { id: "u-deniz", username: "deniz", handle: "deniz", name: null, image: null, badge: null, deleted: false };
  const open = () =>
    render(
      <TestProviders client={client}>
        <Conversation
          conversationId="c1"
          other={other}
          messages={[message("m1", 1), message("m2", 2)]}
          canSend={{ allowed: true, reason: null, conversationId: "c1" }}
        />
      </TestProviders>
    );
  const list = () => screen.getByLabelText("Messages");
  const scrolledTo = (y: number) =>
    fireEvent.scroll(list(), {
      nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: 3000 }, layoutMeasurement: { width: 390, height: 600 } },
    });
  const maintain = () => list().props.maintainVisibleContentPosition;

  it("moves up with the keyboard as far as the field does", async () => {
    await open();
    expect(list().props).toMatchObject({ inverted: true, offset: BOTTOM, keyboardLiftBehavior: "always" });
  });

  it("on Android, follows new messages the same with the keyboard open", async () => {
    Platform.OS = "android";
    await open();
    await keyboard("keyboardWillShow");
    await scrolledTo(0);
    expect(maintain()).toEqual({ minIndexForVisible: 0, autoscrollToTopThreshold: 80 });
  });

  it("on an iPhone, doesn't follow new messages to behind the keyboard", async () => {
    Platform.OS = "ios";
    await open();
    expect(maintain()).toEqual({ minIndexForVisible: 0, autoscrollToTopThreshold: 80 });

    // At the newest message: new ones appear above the keyboard by themselves.
    await keyboard("keyboardWillShow");
    await scrolledTo(-LIFT);
    expect(maintain()).toBeUndefined();

    // Reading older ones: they stay in place.
    await scrolledTo(-LIFT + 81);
    expect(maintain()).toEqual({ minIndexForVisible: 0 });

    await keyboard("keyboardWillHide", 0);
    expect(maintain()).toEqual({ minIndexForVisible: 0, autoscrollToTopThreshold: 80 });
  });

  it.each([
    ["ios", -LIFT],
    ["android", 0],
  ] as const)("on %s, returns to the newest message above the keyboard after a gap", async (os, offset) => {
    Platform.OS = os;
    const scroll = jest.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});
    jest.mocked(catchUpConversation).mockResolvedValue({ messages: [message("m2", 2)], newest: message("m2", 2), startOver: true });
    await open();
    await keyboard("keyboardWillShow");
    await act(async () => void (await jest.mocked(useCatchUp).mock.lastCall![0]()));
    expect(scroll).toHaveBeenCalledWith({ offset, animated: false });
  });
});

describe("a post's comments", () => {
  const LIST = 600;
  const ROW = 100;
  const post = makePost({ id: "p1", commentCount: 2 });
  const comments: CommentData[] = [
    makeComment({ id: "a", authorHandle: "host", body: "First" }),
    makeComment({ id: "b", authorHandle: "guest", body: "Second", createdAt: "2026-12-01T11:00:00.000Z" }),
  ];
  const layout = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } });
  const list = () => screen.getByTestId("comments");
  let scroll: jest.SpyInstance;

  const open = async () => {
    await render(
      <TestProviders client={client}>
        <CommentDraftsProvider>
          <PostScreen />
        </CommentDraftsProvider>
      </TestProviders>
    );
    await screen.findByText("Second");
    await fireEvent(list(), "layout", layout(LIST));
    // Straight to the row: fireEvent drops a layout inside the row's gesture area.
    for (const text of ["First", "Second"]) {
      let row = screen.getByText(text);
      while (!row.props.onLayout) row = row.parent!;
      await act(async () => row.props.onLayout(layout(ROW)));
    }
  };

  beforeEach(() => {
    client.setQueryData(postKeys.post("p1"), post);
    jest.mocked(api.posts.get).mockResolvedValue(post);
    jest.mocked(api.posts.comments).mockResolvedValue({ items: comments, nextCursor: null });
    scroll = jest.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {});
  });

  it("move up with the keyboard as far as the field does, and still refresh", async () => {
    await open();
    expect(list().props).toMatchObject({ offset: BOTTOM, keyboardLiftBehavior: "always" });
    expect(list().props.refreshControl).toBeTruthy();
  });

  it("keep the comment you reply to right above the field, until you scroll", async () => {
    await open();
    await fireEvent.press(screen.getByRole("button", { name: "Reply to u/guest" }));
    expect(scroll).not.toHaveBeenCalled(); // the keyboard isn't open yet

    await keyboard("keyboardDidShow");
    expect(scroll).toHaveBeenLastCalledWith({ index: 1, viewPosition: 0, viewOffset: LIST - LIFT - ROW, animated: true });

    // The field grows, so the list gets shorter.
    await fireEvent(list(), "layout", layout(LIST - 48));
    expect(scroll).toHaveBeenLastCalledWith(expect.objectContaining({ viewOffset: LIST - 48 - LIFT - ROW }));

    scroll.mockClear();
    await fireEvent(list(), "scrollBeginDrag", { nativeEvent: {} });
    await fireEvent(list(), "layout", layout(LIST - 72));
    expect(scroll).not.toHaveBeenCalled();
  });

  it("don't move for a new comment, only with the keyboard", async () => {
    await open();
    await keyboard("keyboardDidShow");
    expect(scroll).not.toHaveBeenCalled();
  });

  it("scroll to a sent comment once the keyboard has closed", async () => {
    let closed = () => {};
    jest.spyOn(KeyboardController, "dismiss").mockReturnValue(new Promise<void>((resolve) => (closed = resolve)));
    jest.mocked(api.posts.comment).mockResolvedValue(makeComment({ id: "new", authorId: "me", body: "Mine", createdAt: "2026-12-01T12:00:00.000Z" }));
    await open();
    const field = screen.getByLabelText("Comment");
    (field.props.editorApi as { html?: string }).html = "<html>\n<p>Mine</p>\n</html>";
    await act(async () => field.props.onChangeText({ nativeEvent: { value: "" } }));
    await fireEvent.press(screen.getByRole("button", { name: "Send comment" }));
    expect(await screen.findByText("Mine")).toBeOnTheScreen();
    expect(scroll).not.toHaveBeenCalled();

    await act(async () => closed());
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ viewPosition: 0.3 }));
  });
});
