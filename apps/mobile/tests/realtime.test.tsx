import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { AccessibilityInfo, AppState, FlatList, type AppStateStatus } from "react-native";
import type { ConversationResponse, ConversationSummary, DirectMessage, MessagePerson, StreamEvent } from "@aresocial/shared/api";
import ConversationScreen from "@/app/(app)/messages/[id]";
import InboxScreen from "@/app/(app)/messages";
import { messageKeys } from "@/hooks/use-messages";
import { api } from "@/lib/api";
import { SILENCE_MS, startLiveStream, type StreamFetch } from "@/lib/live-stream";
import { setOpenConversation, setStreamLive } from "@/lib/open-conversation";
import { foregroundPresentation, onPushReceived } from "@/lib/push";
import { FALLBACK_POLL_MS, RealtimeProvider } from "@/providers/realtime";
import { TestProviders, testQueryClient } from "./providers";

/** Catching up on messages missed while the live stream was down (#378). */

const mockParams = { id: "c1" };
/** Whether the screen is the one in front, and its focus effects. */
const mockFocus = { listeners: new Set<(focused: boolean) => void>() };
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    router: { push: jest.fn(), replace: jest.fn() },
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => (() => void) | undefined) =>
      useEffect(() => {
        let cleanup = effect();
        const listener = (focused: boolean) => {
          if (focused) cleanup = effect();
          else {
            cleanup?.();
            cleanup = undefined;
          }
        };
        mockFocus.listeners.add(listener);
        return () => {
          mockFocus.listeners.delete(listener);
          cleanup?.();
        };
      }, [effect]),
    Stack: { Screen: () => null },
    Redirect: () => null,
  };
});
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/links", () => ({ openLink: jest.fn() }));
jest.mock("@/lib/push", () => ({ ...jest.requireActual("@/lib/push"), onPushReceived: jest.fn() }));
jest.mock("@/lib/api", () => ({
  api: {
    conversations: { list: jest.fn(), get: jest.fn(), reply: jest.fn(), read: jest.fn() },
    messages: { send: jest.fn(), delete: jest.fn(), canMessage: jest.fn() },
    me: { unread: jest.fn(), blocks: { set: jest.fn() } },
    stream: { url: "http://192.168.1.20:3000/api/v1/stream", accessToken: jest.fn() },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-in", user: { id: "me" } }) }));

const PAGE = 50;
const DENIZ: MessagePerson = { id: "deniz", username: "deniz", handle: "deniz", name: null, image: null, badge: null, deleted: false };
const START = Date.UTC(2026, 11, 23, 12);
const msg = (n: number, extra: Partial<DirectMessage> = {}): DirectMessage => ({
  id: `m-${String(n).padStart(3, "0")}`,
  conversationId: "c1",
  senderId: "deniz",
  body: `text ${n}`,
  createdAt: new Date(START + n * 1000).toISOString(),
  state: "visible",
  ...extra,
});
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => msg(from + i));

/** What the server has. */
let saved: DirectMessage[];
const pageOf = (cursor?: string): ConversationResponse => {
  const before = cursor ? saved.filter((m) => m.id < cursor) : saved;
  const messages = before.slice(-PAGE);
  return {
    id: "c1",
    other: DENIZ,
    messages,
    nextCursor: before.length > PAGE ? messages[0]!.id : null,
    canSend: { allowed: true, reason: null, conversationId: "c1" },
  };
};
const rowOf = (unread: number, extra: Partial<ConversationSummary> = {}): ConversationSummary => {
  const lastMessage = saved.at(-1)!;
  return { id: "c1", other: DENIZ, lastMessage, lastMessageAt: lastMessage.createdAt, unread, ...extra };
};

/** The live stream, under the test's control. */
const encoder = new TextEncoder();
let connections: { emit: (event: StreamEvent) => void; end: () => void }[];
let reachable: boolean;
const streamFetch = jest.fn<ReturnType<StreamFetch>, Parameters<StreamFetch>>(async () => {
  if (!reachable) throw new Error("offline");
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) });
  connections.push({
    emit: (event) => controller.enqueue(encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)),
    end: () => controller.close(),
  });
  return { ok: true, status: 200, body };
});
/** A message sent to us: saved, and live when the stream is up. */
const arrives = (message: DirectMessage) =>
  act(async () => {
    saved.push(message);
    connections.at(-1)!.emit({ type: "message", message });
  });

let appStateListeners: Set<(state: AppStateStatus) => void>;
const setAppState = (state: AppStateStatus) =>
  act(async () => {
    AppState.currentState = state;
    for (const listener of [...appStateListeners]) listener(state);
  });
const setFocused = (focused: boolean) =>
  act(async () => {
    for (const listener of [...mockFocus.listeners]) listener(focused);
  });

let client: QueryClient;
const wrap = (ui: React.ReactElement) =>
  render(
    <TestProviders client={client}>
      <RealtimeProvider fetch={streamFetch}>{ui}</RealtimeProvider>
    </TestProviders>
  );
const loadedIds = () =>
  client
    .getQueryData<InfiniteData<ConversationResponse>>(messageKeys.conversation("c1"))!
    .pages.toReversed()
    .flatMap((p) => p.messages.map((m) => m.id));
const lastRead = () => jest.mocked(api.conversations.read).mock.calls.at(-1)?.[1];
/** Opens the conversation and waits for the first catch-ups to finish. */
const openChat = async () => {
  await wrap(<ConversationScreen />);
  await screen.findByText(saved.at(-1)!.body!);
  await waitFor(() => expect(connections.length).toBeGreaterThan(0));
  await act(() => new Promise((resolve) => setTimeout(resolve, 700)));
};

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  saved = range(1, 2);
  connections = [];
  reachable = true;
  appStateListeners = new Set();
  AppState.currentState = "active";
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    appStateListeners.add(listener as (state: AppStateStatus) => void);
    return { remove: () => void appStateListeners.delete(listener as (state: AppStateStatus) => void) } as ReturnType<
      typeof AppState.addEventListener
    >;
  });
  setOpenConversation(null);
  setStreamLive(false);
  jest.mocked(onPushReceived).mockReturnValue(() => {});
  jest.mocked(api.stream.accessToken).mockResolvedValue("access-1");
  jest.mocked(api.me.unread).mockResolvedValue({ messages: 0, notifications: 0 });
  jest.mocked(api.conversations.read).mockResolvedValue(undefined);
  jest.mocked(api.conversations.get).mockImplementation(async (_, cursor) => pageOf(cursor));
});
afterEach(() => jest.useRealTimers());

describe("returning to the app", () => {
  it("shows the missed message, then marks read up to it", async () => {
    await openChat();
    expect(lastRead()).toBe("m-002");

    await setAppState("background");
    saved.push(msg(3, { body: "Library, 2nd floor" }));
    expect(screen.queryByText("Library, 2nd floor")).toBeNull();
    await setAppState("active");

    expect(await screen.findByText("Library, 2nd floor")).toBeTruthy();
    await waitFor(() => expect(lastRead()).toBe("m-003"));
    expect(connections).toHaveLength(2);
  });

  it("doesn't mark a live message read while messages before it are missing", async () => {
    await openChat();
    await setAppState("background");
    saved.push(msg(3));
    // The page can't load yet, but the stream is up again.
    let answer!: () => void;
    jest.mocked(api.conversations.get).mockImplementation(
      () => new Promise((resolve) => (answer = () => resolve(pageOf())))
    );
    await setAppState("active");
    await waitFor(() => expect(connections).toHaveLength(2));
    await arrives(msg(4));
    expect(await screen.findByText("text 4")).toBeTruthy();
    expect(lastRead()).toBe("m-002");

    await waitFor(() => expect(answer).toBeTruthy());
    jest.mocked(api.conversations.get).mockImplementation(async (_, cursor) => pageOf(cursor));
    await act(async () => answer());
    expect(await screen.findByText("text 3")).toBeTruthy();
    await waitFor(() => expect(lastRead()).toBe("m-004"));
    expect(loadedIds()).toEqual(["m-001", "m-002", "m-003", "m-004"]);
  });

  it("takes the text away from messages deleted meanwhile, and keeps what you were writing", async () => {
    await openChat();
    await fireEvent.changeText(screen.getByLabelText("Message"), "Not sent yet");
    await setAppState("background");
    saved[0] = msg(1, { state: "deleted", body: null });
    await setAppState("active");
    expect(await screen.findByText("Message deleted")).toBeTruthy();
    expect(screen.queryByText("text 1")).toBeNull();
    expect(screen.getByLabelText("Message")).toHaveProp("value", "Not sent yet");
  });

  it("starts over from the newest page when more than a page was missed, and still loads older ones", async () => {
    await openChat();
    await setAppState("background");
    saved.push(...range(3, 80));
    await setAppState("active");
    await waitFor(() => expect(loadedIds()).toEqual(range(31, 80).map((m) => m.id)));

    // The cache has them a moment before the screen does.
    await screen.findByText("text 80");
    const list = screen.getByLabelText("Messages");
    await act(async () => (list.props as React.ComponentProps<typeof FlatList>).onEndReached?.({ distanceFromEnd: 0 }));
    await waitFor(() => expect(loadedIds()).toEqual(range(1, 80).map((m) => m.id)));
  });

  it("changes and marks nothing when it can't load, and tries again", async () => {
    await openChat();
    await setAppState("background");
    saved.push(msg(3));
    jest.mocked(api.conversations.get).mockRejectedValue(new Error("offline"));
    await setAppState("active");
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)));
    expect(screen.getByText("text 2")).toBeTruthy();
    expect(lastRead()).toBe("m-002");

    jest.mocked(api.conversations.get).mockImplementation(async (_, cursor) => pageOf(cursor));
    await act(async () => connections.at(-1)!.end());
    expect(await screen.findByText("text 3", {}, { timeout: 4000 })).toBeTruthy();
  });

  it("keeps the stream open while an iPhone app is only inactive, and reads what came in when it's active again", async () => {
    await openChat();
    await setAppState("inactive");
    await arrives(msg(3));
    expect(await screen.findByText("text 3")).toBeTruthy();
    expect(lastRead()).toBe("m-002");
    await setAppState("active");
    expect(lastRead()).toBe("m-003");
    expect(connections).toHaveLength(1);
  });

  it("stops checking in the background", async () => {
    jest.useFakeTimers();
    await wrap(<ConversationScreen />);
    await act(() => jest.advanceTimersByTimeAsync(1000));
    await setAppState("background");
    jest.mocked(api.me.unread).mockClear();
    await act(() => jest.advanceTimersByTimeAsync(3 * FALLBACK_POLL_MS));
    expect(api.me.unread).not.toHaveBeenCalled();
  });
});

describe("while the app is open", () => {
  it("catches up with the 60-second check when the stream can't connect", async () => {
    jest.useFakeTimers();
    reachable = false;
    await wrap(<ConversationScreen />);
    await act(() => jest.advanceTimersByTimeAsync(1000));
    expect(screen.getByText("text 2")).toBeTruthy();
    saved.push(msg(3));
    await act(() => jest.advanceTimersByTimeAsync(FALLBACK_POLL_MS + 1000));
    expect(screen.getByText("text 3")).toBeTruthy();
    expect(lastRead()).toBe("m-003");
  });

  it("catches up when the stream comes back", async () => {
    await openChat();
    saved.push(msg(3));
    await act(async () => connections.at(-1)!.end());
    expect(await screen.findByText("text 3", {}, { timeout: 4000 })).toBeTruthy();
  });

  it("doesn't mark a message read behind another screen, until you come back", async () => {
    await openChat();
    await setFocused(false);
    await arrives(msg(3));
    expect(await screen.findByText("text 3")).toBeTruthy();
    expect(lastRead()).toBe("m-002");
    await setFocused(true);
    await waitFor(() => expect(lastRead()).toBe("m-003"));
  });

  it("keeps a message that arrives while older ones load", async () => {
    saved = range(1, 60);
    await openChat();
    let answer!: () => void;
    jest.mocked(api.conversations.get).mockImplementationOnce(
      (_, cursor) => new Promise((resolve) => (answer = () => resolve(pageOf(cursor))))
    );
    const list = screen.getByLabelText("Messages");
    await act(async () => (list.props as React.ComponentProps<typeof FlatList>).onEndReached?.({ distanceFromEnd: 0 }));
    await arrives(msg(61));
    await act(async () => answer());
    await waitFor(() => expect(loadedIds()).toEqual(range(1, 61).map((m) => m.id)));
  });

  it("keeps a message that arrives while the conversation opens", async () => {
    let answer!: () => void;
    const before = pageOf();
    jest.mocked(api.conversations.get).mockImplementationOnce(() => new Promise((resolve) => (answer = () => resolve(before))));
    await wrap(<ConversationScreen />);
    await waitFor(() => expect(connections).toHaveLength(1));
    await arrives(msg(3));
    await act(async () => answer());
    expect(await screen.findByText("text 3")).toBeTruthy();
    await waitFor(() => expect(lastRead()).toBe("m-003"));
  });

  it("asks the server again for the inbox's last message, order and unread count", async () => {
    const other = { ...DENIZ, id: "ece", username: "ece", handle: "ece" };
    const ece = rowOf(0, { id: "c2", other });
    jest.mocked(api.conversations.list).mockResolvedValue({ conversations: [ece, rowOf(0)], nextCursor: null });
    await wrap(<InboxScreen />);
    await screen.findByLabelText("u/deniz");
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)));

    await setAppState("background");
    saved.push(msg(3));
    jest.mocked(api.conversations.list).mockResolvedValue({ conversations: [rowOf(1), ece], nextCursor: null });
    await setAppState("active");
    expect(await screen.findByLabelText("u/deniz, 1 unread")).toBeTruthy();
    expect(screen.getByText("text 3")).toBeTruthy();
    expect(screen.getAllByLabelText(/^u\//).map((r) => r.props.accessibilityLabel)).toEqual(["u/deniz, 1 unread", "u/ece"]);
  });
});

describe("new messages for screen readers (#424)", () => {
  const announced = () => jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions).mock.calls.map(([message]) => message);
  /** Past the second in which messages are joined. */
  const grouped = () => act(() => new Promise((resolve) => setTimeout(resolve, 1200)));

  it("reads one in full and several as a count, and not your own or those already there", async () => {
    await openChat();
    await arrives(msg(3, { senderId: "me" }));
    await grouped();
    expect(announced()).toEqual([]);
    await arrives(msg(4, { body: "See you at noon" }));
    await grouped();
    await arrives(msg(5));
    await arrives(msg(6));
    await grouped();
    expect(announced()).toEqual(["u/deniz: See you at noon", "2 new messages from u/deniz"]);
  });

  it("counts the ones missed in the background, without those deleted since", async () => {
    await openChat();
    await setAppState("background");
    saved.push(...range(3, 5), msg(6, { state: "deleted", body: null }));
    await setAppState("active");
    await screen.findByText("text 5");
    await grouped();
    expect(announced()).toEqual(["3 new messages from u/deniz"]);
  });

  it("waits behind another screen", async () => {
    await openChat();
    await setFocused(false);
    await arrives(msg(3));
    await grouped();
    expect(announced()).toEqual([]);
    await setFocused(true);
    expect(announced()).toEqual(["u/deniz: text 3"]);
  });

  it("says nothing about a message deleted before it was read", async () => {
    await openChat();
    await arrives(msg(3));
    await act(async () => connections.at(-1)!.emit({ type: "message-deleted", conversationId: "c1", messageId: "m-003", state: "deleted" }));
    await grouped();
    expect(announced()).toEqual([]);
  });

  it("says nothing about older ones", async () => {
    saved = range(1, 60);
    await openChat();
    const list = screen.getByLabelText("Messages");
    await act(async () => (list.props as React.ComponentProps<typeof FlatList>).onEndReached?.({ distanceFromEnd: 0 }));
    await waitFor(() => expect(loadedIds()).toHaveLength(60));
    await grouped();
    expect(announced()).toEqual([]);
  });
});

describe("pushes for the open conversation", () => {
  it("shows the banner and catches up while the stream is down", async () => {
    let push!: (data: Record<string, unknown>) => void;
    jest.mocked(onPushReceived).mockImplementation((callback) => {
      push = callback;
      return () => {};
    });
    await openChat();
    expect(foregroundPresentation({ url: "/messages/c1" })).toMatchObject({ shouldShowBanner: false });

    reachable = false;
    await act(async () => connections.at(-1)!.end());
    await waitFor(() => expect(foregroundPresentation({ url: "/messages/c1" })).toMatchObject({ shouldShowBanner: true }));
    saved.push(msg(3));
    await act(async () => push({ url: "/messages/c1" }));
    expect(await screen.findByText("text 3")).toBeTruthy();
  });
});

describe("a silent stream", () => {
  it("is dropped and opened again; heartbeats keep it", async () => {
    jest.useFakeTimers();
    let ping!: () => void;
    const signals: AbortSignal[] = [];
    // The body never reacts to the abort, as after a change of network.
    const fetch = jest.fn<ReturnType<StreamFetch>, Parameters<StreamFetch>>(async (_, { signal }) => {
      signals.push(signal);
      const body = new ReadableStream<Uint8Array>({
        start: (c) => void (ping = () => c.enqueue(encoder.encode(": ping\n\n"))),
      });
      return { ok: true, status: 200, body };
    });
    const statuses: boolean[] = [];
    const stream = startLiveStream({
      fetch,
      url: "u",
      token: async () => "access-1",
      onEvent: jest.fn(),
      onStatus: (s) => statuses.push(s),
    });
    await jest.advanceTimersByTimeAsync(SILENCE_MS - 1000);
    ping();
    await jest.advanceTimersByTimeAsync(SILENCE_MS - 1000);
    expect(statuses).toEqual([true]);

    await jest.advanceTimersByTimeAsync(3000);
    expect(signals[0]!.aborted).toBe(true);
    expect(statuses).toEqual([true, false, true]);

    // Stopping says nothing more: whoever stopped it has moved on.
    stream.stop();
    await jest.advanceTimersByTimeAsync(SILENCE_MS);
    expect(statuses).toEqual([true, false, true]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
