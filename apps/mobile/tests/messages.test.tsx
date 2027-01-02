import { Alert } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import type {
  ConversationResponse,
  ConversationSummary,
  DirectMessage,
  InboxResponse,
  MessagePerson,
  StreamEvent,
} from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import ConversationScreen from "@/app/(app)/messages/[id]";
import InboxScreen from "@/app/(app)/messages";
import NewConversationScreen from "@/app/(app)/messages/new";
import { MessageButton } from "@/components/messages/message-button";
import { WhoCanMessageCard } from "@/components/settings/who-can-message-card";
import { applyStreamEvent, messageKeys, messageSender } from "@/hooks/use-messages";
import { notificationKeys } from "@/hooks/use-notifications";
import { profileKeys } from "@/hooks/use-profile";
import { api } from "@/lib/api";
import { startLiveStream, type StreamFetch } from "@/lib/live-stream";
import { setOpenConversation, setStreamLive } from "@/lib/open-conversation";
import { foregroundPresentation } from "@/lib/push";
import { TestProviders, testQueryClient } from "./providers";

/** Direct messages in the app (#341): inbox, conversation, entry points and the live stream. */

const mockParams: { id?: string; username?: string } = {};
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    router: { push: jest.fn(), replace: jest.fn() },
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    Stack: { Screen: () => null },
    Redirect: () => null,
  };
});
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/links", () => ({ openLink: jest.fn() }));
jest.mock("@/lib/api", () => ({
  api: {
    users: { get: jest.fn() },
    conversations: { list: jest.fn(), get: jest.fn(), reply: jest.fn(), read: jest.fn() },
    messages: { send: jest.fn(), delete: jest.fn(), canMessage: jest.fn() },
    me: { unread: jest.fn(), messaging: { get: jest.fn(), set: jest.fn() }, blocks: { set: jest.fn() } },
    stream: { url: "http://192.168.1.20:3000/api/v1/stream", accessToken: jest.fn() },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-in", user: { id: "me" } }) }));

const NOW = Date.now();
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();
const person = (id: string, handle: string, extra: Partial<MessagePerson> = {}): MessagePerson => ({
  id,
  username: handle,
  handle,
  name: null,
  image: null,
  badge: null,
  deleted: false,
  ...extra,
});
const msg = (id: string, senderId: string, body: string | null, minutes: number, extra: Partial<DirectMessage> = {}): DirectMessage => ({
  id,
  conversationId: "c1",
  senderId,
  body,
  createdAt: ago(minutes),
  state: "visible",
  ...extra,
});

const DENIZ = person("u-deniz", "deniz");
const row = (extra: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id: "c1",
  other: DENIZ,
  lastMessage: msg("m2", "u-deniz", "See you at 8", 5),
  lastMessageAt: ago(5),
  unread: 2,
  ...extra,
});
const conversation = (extra: Partial<ConversationResponse> = {}): ConversationResponse => ({
  id: "c1",
  other: DENIZ,
  messages: [msg("m1", "me", "Running on Saturday?", 10), msg("m2", "u-deniz", "See you at 8", 5)],
  nextCursor: null,
  canSend: { allowed: true, reason: null, conversationId: "c1" },
  ...extra,
});

let client: QueryClient;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  mockParams.id = "c1";
  setOpenConversation(null);
  setStreamLive(false);
  jest.mocked(api.conversations.read).mockResolvedValue(undefined);
  // Nothing has a place on the screen in tests; a held message needs one for its menu.
  jest
    .requireActual("@react-native/jest-preset/jest/MockNativeMethods")
    .default.measureInWindow.mockImplementation((done: (...rect: number[]) => void) => done(12, 200, 180, 60));
});

describe("a message state newer than the app (#444)", () => {
  it("says the message is unavailable", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.mocked(api.conversations.get).mockResolvedValue(conversation({ messages: [msg("m1", "u-deniz", null, 5, { state: "expired" as never })] }));
    await wrap(<ConversationScreen />);
    expect(await screen.findByText("Message unavailable")).toBeOnTheScreen();
  });
});

describe("inbox", () => {
  it("lists conversations with the preview and unread count, and opens one", async () => {
    jest.mocked(api.conversations.list).mockResolvedValue({
      conversations: [
        row(),
        row({ id: "c2", other: person("u-gone", "Deleted account", { username: null, deleted: true }), unread: 0, lastMessage: msg("m3", "me", null, 60, { conversationId: "c2", state: "deleted" }) }),
      ],
      nextCursor: null,
    });
    await wrap(<InboxScreen />);

    expect(await screen.findByLabelText("u/deniz, 2 unread")).toBeTruthy();
    expect(screen.getByText("See you at 8")).toBeTruthy();
    expect(screen.getByText("Message deleted")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("u/deniz, 2 unread"));
    expect(router.push).toHaveBeenCalledWith("/messages/c1");
  });

  it("explains how to start when there are none", async () => {
    jest.mocked(api.conversations.list).mockResolvedValue({ conversations: [], nextCursor: null });
    await wrap(<InboxScreen />);
    expect(await screen.findByText("No messages yet")).toBeTruthy();
  });
});

describe("conversation", () => {
  it("shows the messages and marks the conversation read up to the newest", async () => {
    jest.mocked(api.conversations.get).mockResolvedValue(conversation());
    await wrap(<ConversationScreen />);
    expect(await screen.findByText("Running on Saturday?")).toBeTruthy();
    expect(screen.getByText("See you at 8")).toBeTruthy();
    await waitFor(() => expect(api.conversations.read).toHaveBeenCalledWith("c1", "m2"));
  });

  it("names the sender of each message to screen readers (#424)", async () => {
    const gone = msg("m3", "u-deniz", null, 1, { state: "deleted" });
    jest.mocked(api.conversations.get).mockResolvedValue(conversation({ messages: [...conversation().messages, gone] }));
    jest.mocked(api.conversations.reply).mockReturnValue(new Promise(() => {}));
    await wrap(<ConversationScreen />);
    expect(await screen.findByLabelText(/^You: Running on Saturday\?, \d\d:\d\d$/)).toBeTruthy();
    expect(screen.getByLabelText(/^u\/deniz: See you at 8, \d\d:\d\d$/)).toBeTruthy();
    expect(screen.getByLabelText(/^u\/deniz: Message deleted, \d\d:\d\d$/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Message"), "On my way");
    await fireEvent.press(screen.getByLabelText("Send"));
    expect(await screen.findByLabelText("You: On my way")).toBeTruthy();
  });

  it("sends a reply and adds it to the conversation", async () => {
    jest.mocked(api.conversations.get).mockResolvedValue(conversation());
    jest.mocked(api.conversations.reply).mockResolvedValue({ message: msg("m9", "me", "On my way", 0) });
    await wrap(<ConversationScreen />);
    await screen.findByText("See you at 8");

    await fireEvent.changeText(screen.getByLabelText("Message"), "  On my way  ");
    await fireEvent.press(screen.getByLabelText("Send"));
    expect(api.conversations.reply).toHaveBeenCalledWith("c1", "On my way", expect.any(String));
    expect(await screen.findByText("On my way")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Sending…")).toBeNull());
  });

  it("keeps a failed message with Retry, and the reason under it", async () => {
    jest.mocked(api.conversations.get).mockResolvedValue(conversation());
    jest
      .mocked(api.conversations.reply)
      .mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", "Wait for a reply before sending more.", 429))
      .mockResolvedValueOnce({ message: msg("m9", "me", "Hello?", 0) });
    await wrap(<ConversationScreen />);
    await screen.findByText("See you at 8");

    await fireEvent.changeText(screen.getByLabelText("Message"), "Hello?");
    await fireEvent.press(screen.getByLabelText("Send"));
    expect(await screen.findByText("Retry")).toBeTruthy();
    expect(screen.getByText("Couldn't send. Wait for a reply before sending more.")).toBeTruthy();

    await fireEvent.press(screen.getByText("Retry"));
    await waitFor(() => expect(screen.queryByText("Retry")).toBeNull());
    expect(api.conversations.reply).toHaveBeenCalledTimes(2);
    // The same key, so the server knows it's the same message (#369).
    const [first, second] = jest.mocked(api.conversations.reply).mock.calls;
    expect(second).toEqual(first);
  });

  it("drops the failed bubble once the message turns out to have arrived (#369)", async () => {
    jest.mocked(api.conversations.get).mockResolvedValue(conversation());
    jest.mocked(api.conversations.reply).mockRejectedValue(new ApiRequestError("RATE_LIMITED", "No connection.", 429));
    await wrap(<ConversationScreen />);
    await screen.findByText("See you at 8");
    await fireEvent.changeText(screen.getByLabelText("Message"), "Hello?");
    await fireEvent.press(screen.getByLabelText("Send"));
    expect(await screen.findByText("Retry")).toBeTruthy();

    const clientKey = jest.mocked(api.conversations.reply).mock.lastCall![2];
    const arrived = { ...msg("m9", "me", "Hello?", 0), clientKey };
    await act(async () => applyStreamEvent(client, { type: "message", message: arrived }, { viewerId: "me", openConversationId: "c1" }));
    await waitFor(() => expect(screen.queryByText("Retry")).toBeNull());
    expect(screen.getAllByText("Hello?")).toHaveLength(1);
  });

  it("shows the reason instead of the composer when you can't send", async () => {
    jest
      .mocked(api.conversations.get)
      .mockResolvedValue(conversation({ canSend: { allowed: false, reason: "You can't message this person.", conversationId: "c1" } }));
    await wrap(<ConversationScreen />);
    expect(await screen.findByText("You can't message this person.")).toBeTruthy();
    expect(screen.queryByLabelText("Send")).toBeNull();
  });
});

describe("text and messages that can't be sent (#539)", () => {
  const REASON = "You can't message this person.";
  const refused = { allowed: false, reason: REASON, conversationId: "c1" };
  const write = (body: string) => fireEvent.changeText(screen.getByLabelText("Message"), body);
  const send = async (body: string) => {
    await write(body);
    await fireEvent.press(screen.getByLabelText("Send"));
  };
  const setCanSend = (canSend: ConversationResponse["canSend"]) => {
    jest.mocked(api.conversations.get).mockResolvedValue(conversation({ canSend }));
    return act(() => client.invalidateQueries({ queryKey: messageKeys.conversation("c1") }));
  };
  const lost = new ApiRequestError("NETWORK", "Offline", 0);

  beforeEach(async () => {
    jest.mocked(api.conversations.reply).mockReset();
    jest.mocked(api.conversations.get).mockResolvedValue(conversation());
    jest.mocked(api.me.unread).mockReset().mockRejectedValue(lost);
    await wrap(<ConversationScreen />);
    await screen.findByText("See you at 8");
  });
  // Nothing keeps waiting after the test.
  afterEach(() => {
    client.clear();
    messageSender.wake();
  });

  it("keeps what you typed under the reason, and when you can send again", async () => {
    await write("Half a sentence");
    await setCanSend(refused);
    expect(await screen.findByText(REASON)).toBeTruthy();
    expect(screen.getByLabelText("Message")).toHaveProp("value", "Half a sentence");
    await setCanSend({ allowed: true, reason: null, conversationId: "c1" });
    await waitFor(() => expect(screen.queryByText(REASON)).toBeNull());
    expect(screen.getByLabelText("Message")).toHaveProp("value", "Half a sentence");
  });

  it("shows only the reason once a refused message left the box, and copies the message", async () => {
    jest.mocked(api.conversations.reply).mockRejectedValue(new ApiRequestError("FORBIDDEN", REASON, 403));
    jest.mocked(api.conversations.get).mockResolvedValue(conversation({ canSend: refused }));
    await send("Are you there?");
    expect(await screen.findByText(`Couldn't send. ${REASON}`)).toBeTruthy();
    expect(await screen.findByText(REASON)).toBeTruthy();
    expect(screen.queryByLabelText("Message")).toBeNull();
    await fireEvent(screen.getByText("Are you there?"), "longPress");
    await fireEvent.press(await screen.findByText("Copy text"));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith("Are you there?");
  });

  it("waits for the connection with those behind it, then sends them in order", async () => {
    jest.mocked(api.conversations.reply).mockRejectedValue(lost);
    await send("one");
    await send("two");
    await waitFor(() => expect(screen.getAllByText("Not sent. Waiting for connection")).toHaveLength(2));
    expect(screen.queryByText("Retry")).toBeNull();
    jest.mocked(api.conversations.reply).mockImplementation(async (_, body) => ({ message: msg(`m-${body}`, "me", body, 0) }));
    await act(async () => messageSender.wake());
    await waitFor(() => expect(screen.queryByText("Not sent. Waiting for connection")).toBeNull());
    expect(jest.mocked(api.conversations.reply).mock.calls.map((c) => c[1])).toEqual(["one", "one", "two"]);
    // The same key on both tries, so it's stored once.
    const [first, second] = jest.mocked(api.conversations.reply).mock.calls;
    expect(second).toEqual(first);
  });

  it("never sends a waiting message that was removed", async () => {
    jest.mocked(api.conversations.reply).mockRejectedValue(lost);
    await send("one");
    expect(await screen.findByText("Not sent. Waiting for connection")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Remove unsent message"));
    await waitFor(() => expect(screen.queryByText("one")).toBeNull());
    await act(async () => messageSender.wake());
    expect(api.conversations.reply).toHaveBeenCalledTimes(1);
  });

  it("never sends a waiting message after signing out", async () => {
    jest.mocked(api.conversations.reply).mockRejectedValue(lost);
    await send("one");
    expect(await screen.findByText("Not sent. Waiting for connection")).toBeTruthy();
    await act(async () => {
      client.clear();
      messageSender.wake();
    });
    expect(api.conversations.reply).toHaveBeenCalledTimes(1);
  });
});

describe("several messages at once (#383)", () => {
  /** Each send waits until the test answers it, in the order the app asked. */
  type Answer = { body: string; arrive: (id: string) => Promise<void>; fail: (reason: string) => Promise<void> };
  let sends: Answer[];
  const hold = (body: string) =>
    new Promise<{ message: DirectMessage }>((resolve, reject) => {
      sends.push({
        body,
        arrive: (id) => act(async () => resolve({ message: msg(id, "me", body, 0) })),
        fail: (reason) => act(async () => reject(new ApiRequestError("RATE_LIMITED", reason, 429))),
      });
    });
  const write = async (body: string) => {
    await fireEvent.changeText(screen.getByLabelText("Message"), body);
    await fireEvent.press(screen.getByLabelText("Send"));
  };
  const asked = () => sends.map((s) => s.body);
  const nth = async (n: number) => {
    await waitFor(() => expect(sends.length).toBeGreaterThan(n));
    return sends[n]!;
  };
  /** The list follows the outbox a moment later, so wait for it. */
  const shows = (text: string, count: number) => waitFor(() => expect(screen.queryAllByText(text)).toHaveLength(count));
  const sending = (count: number) => shows("Sending…", count);
  const openChat = async () => {
    const view = await wrap(<ConversationScreen />);
    await screen.findByText("See you at 8");
    return view;
  };

  beforeEach(() => {
    sends = [];
    jest.mocked(api.conversations.get).mockResolvedValue(conversation());
    jest.mocked(api.conversations.reply).mockImplementation((_, body) => hold(body));
    jest.mocked(api.messages.send).mockImplementation((_, body) => hold(body));
  });

  it("sends them one at a time, and shows each once when all arrive", async () => {
    await openChat();
    await write("one");
    await write("two");
    await write("three");
    await sending(3);
    expect(asked()).toEqual(["one"]);
    await (await nth(0)).arrive("m3");
    await sending(2);
    await (await nth(1)).arrive("m4");
    await (await nth(2)).arrive("m5");
    await sending(0);
    expect(asked()).toEqual(["one", "two", "three"]);
    for (const body of ["one", "two", "three"]) await shows(body, 1);
  });

  it.each([
    ["the first", [false, true]],
    ["the last", [true, false]],
    ["each", [false, false]],
  ])("offers Retry with the reason when %s fails", async (_, arrives) => {
    await openChat();
    await write("one");
    await write("two");
    for (const [i, ok] of arrives.entries()) {
      const send = await nth(i);
      if (ok) await send.arrive(`m${i + 3}`);
      else {
        await send.fail(`Reason ${i}`);
        expect(await screen.findByText(`Couldn't send. Reason ${i}`)).toBeTruthy();
      }
    }
    await sending(0);
    await shows("Retry", arrives.filter((ok) => !ok).length);
    for (const body of ["one", "two"]) await shows(body, 1);
  });

  it("settles two retries in a row, and removes a failed message", async () => {
    await openChat();
    await write("one");
    await write("two");
    await write("three");
    for (const i of [0, 1, 2]) await (await nth(i)).fail("No connection");
    await shows("Retry", 3);

    // The list is inverted: the last one is the oldest.
    const oldest = screen.getAllByText("Retry").at(-1)!;
    await act(async () => {
      // A double tap sends it once.
      void fireEvent.press(oldest);
      void fireEvent.press(oldest);
    });
    await shows("Retry", 2);
    await fireEvent.press(screen.getAllByText("Retry").at(-1)!);
    await sending(2);
    await (await nth(3)).arrive("m3");
    await (await nth(4)).fail("Still no connection");
    await sending(0);
    expect(asked().slice(3)).toEqual(["one", "two"]);
    await shows("one", 1);
    await shows("Retry", 2);

    // "three" failed first, and "two" went to the end when it was retried.
    await fireEvent.press(screen.getAllByLabelText("Remove unsent message").at(-1)!);
    await waitFor(() => expect(screen.queryByText("three")).toBeNull());
    expect(screen.getByText("two")).toBeTruthy();
  });

  it("keeps them when you leave the chat and come back", async () => {
    const view = await openChat();
    await write("one");
    await write("two");
    await view.unmount();
    await (await nth(0)).fail("No connection");
    await openChat();
    expect(await screen.findByText("Retry")).toBeTruthy();
    await sending(1);
    await (await nth(1)).arrive("m3");
    await sending(0);
    await shows("two", 1);
  });

  it("keeps the second message of a new conversation when it moves to its address", async () => {
    mockParams.username = "deniz";
    jest.mocked(api.users.get).mockResolvedValue({
      user: { id: "u-deniz", username: "deniz", name: null, image: null },
      badges: [],
    } as unknown as Awaited<ReturnType<typeof api.users.get>>);
    jest.mocked(api.messages.canMessage).mockResolvedValue({ allowed: true, reason: null, conversationId: null });
    const view = await wrap(<NewConversationScreen />);
    await screen.findByLabelText("Message");
    await write("one");
    await write("two");
    jest.mocked(api.messages.canMessage).mockResolvedValue({ allowed: true, reason: null, conversationId: "c1" });
    await (await nth(0)).arrive("m3");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/messages/c1"));
    expect(router.replace).toHaveBeenCalledTimes(1);

    await view.unmount();
    await openChat();
    expect(await screen.findByText("two")).toBeTruthy();
    await (await nth(1)).fail("No connection");
    expect(await screen.findByText("Retry")).toBeTruthy();
    await fireEvent.press(screen.getByText("Retry"));
    await (await nth(2)).arrive("m4");
    await sending(0);
    await shows("two", 1);
    expect(api.conversations.reply).toHaveBeenCalledWith("c1", "two", expect.any(String));
  });

  it("keeps what you type while a new conversation moves to its address, once (#539)", async () => {
    mockParams.username = "deniz";
    jest.mocked(api.users.get).mockResolvedValue({
      user: { id: "u-deniz", username: "deniz", name: null, image: null },
      badges: [],
    } as unknown as Awaited<ReturnType<typeof api.users.get>>);
    jest.mocked(api.messages.canMessage).mockResolvedValue({ allowed: true, reason: null, conversationId: null });
    const type = async (text: string) => fireEvent.changeText(await screen.findByLabelText("Message"), text);

    // Leaving before it moves keeps nothing.
    const left = await wrap(<NewConversationScreen />);
    await type("never mind");
    await left.unmount();
    const view = await wrap(<NewConversationScreen />);
    expect((await screen.findByLabelText("Message")).props.value).toBe("");

    await write("one");
    await type("We meet at");
    jest.mocked(api.messages.canMessage).mockResolvedValue({ allowed: true, reason: null, conversationId: "c1" });
    await (await nth(0)).arrive("m3");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/messages/c1"));
    await view.unmount();

    const opened = await openChat();
    expect((await screen.findByLabelText("Message")).props.value).toBe("We meet at");
    await opened.unmount();
    await openChat();
    expect((await screen.findByLabelText("Message")).props.value).toBe("");
  });

  it("drops them on sign-out, and never sends the ones waiting", async () => {
    const view = await openChat();
    await write("one");
    await write("two");
    await view.unmount();
    client.clear(); // What the session does on sign-out.
    await (await nth(0)).fail("Signed out");
    await openChat();
    expect(asked()).toEqual(["one"]);
    expect(screen.queryByText("one")).toBeNull();
    expect(screen.queryByText("two")).toBeNull();
    expect(screen.queryByText("Signed out")).toBeNull();
  });

  it("shows the error of each delete when two overlap", async () => {
    jest.mocked(api.conversations.get).mockResolvedValue(
      conversation({ messages: [msg("m1", "me", "first", 10), msg("m2", "me", "second", 5)] })
    );
    const rejects: ((e: Error) => void)[] = [];
    jest.mocked(api.messages.delete).mockImplementation(() => new Promise((_, reject) => rejects.push(reject)));
    const alert = jest.spyOn(Alert, "alert").mockImplementation((_, __, buttons) => buttons?.find((b) => b.text === "Delete")?.onPress?.());
    await wrap(<ConversationScreen />);
    for (const body of ["first", "second"]) {
      await fireEvent(await screen.findByText(body), "longPress");
      await fireEvent.press(await screen.findByText("Delete"));
    }
    await waitFor(() => expect(rejects).toHaveLength(2));
    await act(async () => rejects[0]!(new ApiRequestError("RATE_LIMITED", "First delete failed", 429)));
    expect(await screen.findByText("First delete failed")).toBeTruthy();
    await act(async () => rejects[1]!(new ApiRequestError("RATE_LIMITED", "Second delete failed", 429)));
    expect(await screen.findByText("Second delete failed")).toBeTruthy();
    alert.mockRestore();
  });
});

describe("holding a message (#461)", () => {
  const OPTIONS = ["Copy text", "Delete", "Report message"];
  const offered = () => OPTIONS.filter((label) => screen.queryByText(label));
  const openWith = async (...messages: DirectMessage[]) => {
    jest.mocked(api.conversations.get).mockResolvedValue(conversation({ messages }));
    await wrap(<ConversationScreen />);
  };

  it.each([
    ["your message", msg("m1", "me", "Hi", 5), "Hi", ["Copy text", "Delete"]],
    ["their message", msg("m1", "u-deniz", "Hi", 5), "Hi", ["Copy text", "Report message"]],
    ["your deleted message", msg("m1", "me", null, 5, { state: "deleted" }), "Message deleted", []],
    ["their deleted message", msg("m1", "u-deniz", null, 5, { state: "deleted" }), "Message deleted", ["Report message"]],
    ["your removed message", msg("m1", "me", null, 5, { state: "removed" }), "Message removed by a moderator", []],
    ["their removed message", msg("m1", "u-deniz", null, 5, { state: "removed" }), "Message removed by a moderator", []],
  ])("offers the right actions for %s", async (_, message, text, actions) => {
    await openWith(message);
    await fireEvent(await screen.findByText(text), "longPress");
    expect(offered()).toEqual(actions);
    if (!actions.length) return;
    await fireEvent.press(screen.getByLabelText("Close"));
    expect(offered()).toEqual([]);
  });

  it("follows a message that is deleted while its menu is open, and says so on the report form", async () => {
    await openWith(msg("m1", "u-deniz", "Hi", 5));
    await fireEvent(await screen.findByText("Hi"), "longPress");
    expect(offered()).toEqual(["Copy text", "Report message"]);
    await act(async () =>
      applyStreamEvent(
        client,
        { type: "message-deleted", conversationId: "c1", messageId: "m1", state: "deleted" },
        { viewerId: "me", openConversationId: "c1" }
      )
    );
    await waitFor(() => expect(offered()).toEqual(["Report message"]));
    expect(screen.queryByText("Hi")).toBeNull();
    await fireEvent.press(screen.getByText("Report message"));
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/report",
      params: { kind: "message", id: "m1", subject: "this message from u/deniz", hidden: "1" },
    });
  });
});

describe("a failed load before the first message (#374)", () => {
  const offline = new ApiRequestError("NETWORK", "Offline", 0);
  const ERROR = "Couldn't start this conversation";
  const profile = {
    user: { id: "u-deniz", username: "deniz", name: null, image: null },
    badges: [],
  } as unknown as Awaited<ReturnType<typeof api.users.get>>;

  beforeEach(() => {
    mockParams.username = "deniz";
    jest.mocked(api.users.get).mockReset().mockResolvedValue(profile);
    jest.mocked(api.messages.canMessage).mockReset().mockResolvedValue({ allowed: true, reason: null, conversationId: null });
  });

  it.each([
    ["the profile", profileKeys.detail("deniz"), () => jest.mocked(api.users.get).mockRejectedValue(offline)],
    ["the permission", messageKeys.eligibility("u-deniz"), () => jest.mocked(api.messages.canMessage).mockRejectedValue(offline)],
  ])("keeps the text and an unsent message when refreshing %s fails", async (_, queryKey, fail) => {
    jest.mocked(api.messages.send).mockRejectedValue(new ApiRequestError("RATE_LIMITED", "Slow down", 429));
    await wrap(<NewConversationScreen />);
    await fireEvent.changeText(await screen.findByLabelText("Message"), "Hi Deniz");
    await fireEvent.press(screen.getByLabelText("Send"));
    expect(await screen.findByText("Retry")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Message"), "Are you coming on");

    fail();
    await act(async () => client.invalidateQueries({ queryKey }));
    await waitFor(() => expect(client.getQueryState(queryKey)?.status).toBe("error"));
    await act(() => new Promise((drawn) => setTimeout(drawn, 0)));

    expect(screen.queryByText(ERROR)).toBeNull();
    expect(screen.getByLabelText("Message")).toHaveProp("value", "Are you coming on");
    expect(screen.getByText("Hi Deniz")).toBeOnTheScreen();
    expect(screen.getByText("Retry")).toBeOnTheScreen();
  });

  it("shows the error for whichever didn't load, and opens after trying again", async () => {
    jest.mocked(api.users.get).mockRejectedValueOnce(offline);
    jest.mocked(api.messages.canMessage).mockRejectedValueOnce(offline);
    await wrap(<NewConversationScreen />);
    expect(await screen.findByText(ERROR)).toBeOnTheScreen();
    // The profile loads now, and then the permission fails.
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(client.getQueryState(messageKeys.eligibility("u-deniz"))?.status).toBe("error"));
    await fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Message")).toBeOnTheScreen();
  });

  it("tries both again when the profile's refresh failed too", async () => {
    client.setQueryData(profileKeys.detail("deniz"), profile);
    jest.mocked(api.users.get).mockRejectedValueOnce(offline);
    jest.mocked(api.messages.canMessage).mockRejectedValueOnce(offline);
    await wrap(<NewConversationScreen />);
    expect(await screen.findByText(ERROR)).toBeOnTheScreen();
    await waitFor(() => expect(client.getQueryState(profileKeys.detail("deniz"))?.status).toBe("error"));
    await act(() => new Promise((drawn) => setTimeout(drawn, 0)));
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Message")).toBeOnTheScreen();
    expect(api.users.get).toHaveBeenCalledTimes(2);
    expect(api.messages.canMessage).toHaveBeenCalledTimes(2);
  });
});

describe("Message button on profiles", () => {
  it("opens a new conversation when you can message them", async () => {
    jest.mocked(api.messages.canMessage).mockResolvedValue({ allowed: true, reason: null, conversationId: null });
    await wrap(<MessageButton userId="u-deniz" username="deniz" />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Message" })).toBeEnabled());
    await fireEvent.press(screen.getByRole("button", { name: "Message" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/messages/new", params: { username: "deniz" } });
  });

  it("opens the conversation you already have", async () => {
    jest.mocked(api.messages.canMessage).mockResolvedValue({ allowed: true, reason: null, conversationId: "c1" });
    await wrap(<MessageButton userId="u-deniz" username="deniz" />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Message" })).toBeEnabled());
    await fireEvent.press(screen.getByRole("button", { name: "Message" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/messages/[id]", params: { id: "c1" } });
  });

  it("looks disabled and says why when you can't", async () => {
    const reason = "u/ece only takes messages from people in their communities.";
    jest.mocked(api.messages.canMessage).mockResolvedValue({ allowed: false, reason, conversationId: null });
    await wrap(<MessageButton userId="u-ece" username="ece" />);
    // Disabled while loading too: wait for the answer, which gives the button its reason.
    const button = await screen.findByHintText(reason);
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(await screen.findByText(reason)).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("Who can message me", () => {
  it("shows the four choices and saves the one you pick", async () => {
    jest.mocked(api.me.messaging.get).mockResolvedValue({ whoCanMessage: "EVERYONE" });
    jest.mocked(api.me.messaging.set).mockResolvedValue({ whoCanMessage: "MESSAGED_ONLY" });
    await wrap(<WhoCanMessageCard />);

    expect(await screen.findByRole("radio", { name: "Everyone", checked: true })).toBeTruthy();
    for (const label of ["People in my communities", "University staff and moderators", "Only people I've messaged"]) {
      expect(screen.getByRole("radio", { name: label, checked: false })).toBeTruthy();
    }
    await fireEvent.press(screen.getByRole("radio", { name: "Only people I've messaged" }));
    expect(api.me.messaging.set).toHaveBeenCalledWith("MESSAGED_ONLY");
    expect(await screen.findByRole("radio", { name: "Only people I've messaged", checked: true })).toBeTruthy();
    expect(await screen.findByText("Saved")).toBeTruthy();
  });

  it("goes back to the old choice when saving fails", async () => {
    jest.mocked(api.me.messaging.get).mockResolvedValue({ whoCanMessage: "EVERYONE" });
    jest.mocked(api.me.messaging.set).mockRejectedValue(new ApiRequestError("INTERNAL", "Couldn't save the setting.", 500));
    await wrap(<WhoCanMessageCard />);
    await fireEvent.press(await screen.findByRole("radio", { name: "People in my communities" }));
    expect(await screen.findByText("Couldn't save the setting.")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Everyone", checked: true })).toBeTruthy();
  });
});

describe("live events in the cache", () => {
  const inbox = (rows: ConversationSummary[]): InfiniteData<InboxResponse, string | undefined> => ({
    pages: [{ conversations: rows, nextCursor: null }],
    pageParams: [undefined],
  });
  const rowsOf = () =>
    client.getQueryData<InfiniteData<InboxResponse>>(messageKeys.inbox)!.pages.flatMap((p) => p.conversations);
  const apply = (event: StreamEvent, openConversationId: string | null = null) =>
    applyStreamEvent(client, event, { viewerId: "me", openConversationId });

  it("moves a conversation to the top with its new message and unread count", () => {
    client.setQueryData(messageKeys.inbox, inbox([row({ id: "c0", other: person("u-x", "x"), unread: 0 }), row({ unread: 0 })]));
    apply({ type: "message", message: msg("m7", "u-deniz", "Also bring water", 0) });
    expect(rowsOf().map((c) => [c.id, c.unread, c.lastMessage?.body])).toEqual([
      ["c1", 1, "Also bring water"],
      ["c0", 0, "See you at 8"],
    ]);
  });

  it("doesn't count messages in the open conversation, or your own", () => {
    client.setQueryData(messageKeys.inbox, inbox([row({ unread: 0 })]));
    apply({ type: "message", message: msg("m7", "u-deniz", "Hi", 0) }, "c1");
    apply({ type: "message", message: msg("m8", "me", "Hey", 0) });
    expect(rowsOf()[0]!.unread).toBe(0);
  });

  it("adds the message to the open conversation once", () => {
    client.setQueryData(messageKeys.conversation("c1"), { pages: [conversation()], pageParams: [undefined] });
    const event: StreamEvent = { type: "message", message: msg("m7", "u-deniz", "Hi", 0) };
    apply(event);
    apply(event);
    const data = client.getQueryData<InfiniteData<ConversationResponse>>(messageKeys.conversation("c1"))!;
    expect(data.pages[0]!.messages.map((m) => m.id)).toEqual(["m1", "m2", "m7"]);
  });

  it("asks the server for a conversation the inbox doesn't have yet", async () => {
    jest.mocked(api.conversations.list).mockResolvedValueOnce({ conversations: [], nextCursor: null });
    await wrap(<InboxScreen />);
    await screen.findByText("No messages yet");
    const message = msg("m7", "u-new", "Hello!", 0, { conversationId: "c9" });
    const added = row({ id: "c9", other: person("u-new", "new"), lastMessage: message, lastMessageAt: message.createdAt, unread: 1 });
    jest.mocked(api.conversations.list).mockResolvedValue({ conversations: [added], nextCursor: null });
    await act(async () => apply({ type: "message", message }));
    expect(await screen.findByLabelText("u/new, 1 unread")).toBeTruthy();
  });

  it("applies the same or an older message once", () => {
    client.setQueryData(messageKeys.inbox, inbox([row({ unread: 0 })]));
    const event: StreamEvent = { type: "message", message: msg("m7", "u-deniz", "Hi", 0) };
    apply(event);
    apply(event);
    apply({ type: "message", message: msg("m6", "u-deniz", "Earlier", 1) });
    expect(rowsOf()[0]).toMatchObject({ unread: 1, lastMessage: { id: "m7" } });
  });

  it("applies deletions, reads and counts", () => {
    client.setQueryData(messageKeys.inbox, inbox([row()]));
    apply({ type: "message-deleted", conversationId: "c1", messageId: "m2", state: "removed" });
    apply({ type: "read", conversationId: "c1" });
    apply({ type: "unread", counts: { messages: 3, notifications: 4 } });
    expect(rowsOf()[0]).toMatchObject({ unread: 0, lastMessage: { state: "removed", body: null } });
    expect(client.getQueryData(messageKeys.unread)).toEqual({ messages: 3, notifications: 4 });
    expect(client.getQueryData(notificationKeys.unread)).toEqual({ unread: 4 });
  });
});

describe("live stream", () => {
  const encoder = new TextEncoder();
  /** A response whose body sends `chunks`, then ends. */
  const streamOf = (chunks: string[]) => ({
    ok: true,
    status: 200,
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }),
  });

  it("signs the request, reads events across chunks and reconnects", async () => {
    const events: StreamEvent[] = [];
    const statuses: boolean[] = [];
    const sleeps: number[] = [];
    const fetch = jest
      .fn<ReturnType<StreamFetch>, Parameters<StreamFetch>>()
      .mockResolvedValueOnce(streamOf([": ping\n\nevent: unread\ndata: {\"type\":\"unread\",\"cou", "nts\":{\"messages\":2,\"notifications\":0}}\n\n"]))
      .mockResolvedValueOnce({ ok: false, status: 500, body: null })
      .mockResolvedValue(streamOf([]));
    const stream = startLiveStream({
      fetch,
      url: "https://api.test/api/v1/stream",
      token: async () => "access-1",
      onEvent: (e) => events.push(e),
      onStatus: (s) => statuses.push(s),
      sleep: async (ms) => {
        sleeps.push(ms);
        if (sleeps.length === 3) stream.stop();
      },
    });

    await waitFor(() => expect(sleeps).toHaveLength(3));
    expect(fetch.mock.calls[0]![1].headers).toEqual({ Authorization: "Bearer access-1", Accept: "text/event-stream" });
    expect(events).toEqual([{ type: "unread", counts: { messages: 2, notifications: 0 } }]);
    // Ended normally → 1 s. An error waits the current delay (1 s, doubling after each error),
    // and the next healthy stream resets it, so it ends normally → 1 s again.
    expect(sleeps).toEqual([1000, 1000, 1000]);
    expect(statuses.slice(0, 2)).toEqual([true, false]);
  });

  it("stops when signed out", async () => {
    const fetch = jest.fn();
    const token = jest.fn(async () => null);
    const sleep = jest.fn(async () => {});
    startLiveStream({ fetch, url: "u", token, onEvent: jest.fn(), onStatus: jest.fn(), sleep });
    await waitFor(() => expect(token).toHaveBeenCalledTimes(1));
    await act(async () => {});
    // No request, no retry: the loop ended.
    expect(fetch).not.toHaveBeenCalled();
    expect(sleep).not.toHaveBeenCalled();
  });
});

describe("pushes while the app is open", () => {
  it("shows no banner for the conversation on screen while the stream is up", () => {
    setOpenConversation("c1");
    expect(foregroundPresentation({ url: "/messages/c1" })).toMatchObject({ shouldShowBanner: true });
    setStreamLive(true);
    expect(foregroundPresentation({ url: "/messages/c1" })).toMatchObject({ shouldShowBanner: false, shouldShowList: false });
    expect(foregroundPresentation({ url: "/messages/c2" })).toMatchObject({ shouldShowBanner: true });
    setOpenConversation(null);
    expect(foregroundPresentation({ url: "/messages/c1" })).toMatchObject({ shouldShowBanner: true });
  });
});
