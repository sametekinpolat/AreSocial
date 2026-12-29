import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import type { AppNotification, StreamEvent } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import NotificationsTab from "@/app/(app)/(tabs)/notifications";
import { notificationKeys } from "@/hooks/use-notifications";
import { api } from "@/lib/api";
import type { StreamFetch } from "@/lib/live-stream";
import { RealtimeProvider } from "@/providers/realtime";
import { awayFor, pull, pullControl, resetAppState } from "./app-state";
import { TestProviders, testQueryClient } from "./providers";

/** The open Alerts list follows the live stream (#376). */

const mockFocus = { listeners: new Set<(focused: boolean) => void>() };
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    router: { push: jest.fn() },
    usePathname: () => "/notifications",
    useLocalSearchParams: () => ({}),
    useNavigation: () => ({ setParams: jest.fn() }),
    useFocusEffect: (effect: () => (() => void) | undefined) =>
      useEffect(() => {
        let cleanup = effect();
        const listener = (focused: boolean) => {
          cleanup?.();
          cleanup = focused ? effect() : undefined;
        };
        mockFocus.listeners.add(listener);
        return () => {
          mockFocus.listeners.delete(listener);
          cleanup?.();
        };
      }, [effect]),
  };
});
jest.mock("@/components/layout/top-bar", () => ({ TopBar: () => null }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    me: { unread: jest.fn(), notifications: { list: jest.fn(), unread: jest.fn(), read: jest.fn(), readAll: jest.fn() } },
    invites: { answer: jest.fn() },
    stream: { url: "http://192.168.1.20:3000/api/v1/stream", accessToken: jest.fn() },
  },
}));
const mockSession = { status: "signed-in", user: { id: "me", username: "ada" } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

const alert = (id: string, actor: string, extra: Partial<AppNotification> = {}): AppNotification => ({
  id,
  type: "REPLY",
  isRead: false,
  createdAt: new Date().toISOString(),
  actorHandle: actor,
  actorUsername: actor,
  postId: "p1",
  postTitle: "Exam tips",
  communityName: "chess",
  commentId: "c1",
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
  href: "/posts/p1",
  ...extra,
});

/** What the server has. */
let saved: AppNotification[];
const answer = () => ({ items: saved.map((n) => ({ ...n })), unread: saved.filter((n) => !n.isRead).length });
const list = jest.mocked(api.me.notifications.list);

const encoder = new TextEncoder();
let emit: (event: StreamEvent) => void;
const streamFetch: StreamFetch = async () => ({
  ok: true,
  status: 200,
  body: new ReadableStream<Uint8Array>({
    start: (controller) => {
      emit = (event) => controller.enqueue(encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`));
    },
  }),
});
const unreadEvent = (notifications: number) => act(async () => emit({ type: "unread", counts: { messages: 0, notifications } }));
const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
/**
 * Lets an older answer in, with time to reach the screen if the app takes it.
 * React Query redraws from a timer, which `act` doesn't wait for: first wait
 * until the screen shows the change the answer must not undo.
 */
const letIn = async (arrive: () => void) => {
  await act(async () => arrive());
  await wait(50);
};
const setShowing = (showing: boolean) =>
  act(async () => {
    for (const listener of [...mockFocus.listeners]) listener(showing);
  });
const row = (actor: string) => screen.queryByText(`u/${actor} replied in “Exam tips”`);

let client: QueryClient;
/** Opens the tab, and waits for the first loads and catch-ups. */
const open = async () => {
  await render(
    <TestProviders client={client}>
      <RealtimeProvider fetch={streamFetch}>
        <NotificationsTab />
      </RealtimeProvider>
    </TestProviders>
  );
  await waitFor(() => expect(row("maya")).toBeOnTheScreen());
  await wait(700);
  list.mockClear();
};

beforeEach(() => {
  jest.clearAllMocks();
  resetAppState();
  mockSession.status = "signed-in";
  // No random part in the delays.
  jest.spyOn(Math, "random").mockReturnValue(0);
  client = testQueryClient();
  saved = [alert("n1", "maya")];
  list.mockImplementation(async () => answer());
  jest.mocked(api.me.unread).mockImplementation(async () => ({ messages: 0, notifications: answer().unread }));
  jest.mocked(api.me.notifications.unread).mockImplementation(async () => ({ unread: answer().unread }));
  jest.mocked(api.stream.accessToken).mockResolvedValue("access-1");
});
afterEach(() => jest.mocked(Math.random).mockRestore());

describe("the open Alerts list", () => {
  it("shows a new alert by itself, with one load for events that come together", async () => {
    await open();
    saved.unshift(alert("n2", "ayse"));
    await unreadEvent(2);
    await unreadEvent(2);
    await waitFor(() => expect(row("ayse")).toBeOnTheScreen());
    expect(screen.getByText("2 unread")).toBeOnTheScreen();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it("also reloads when the count stays the same", async () => {
    saved.push(alert("r", "x", { type: "REPORTS", actorHandle: null, actorUsername: null, reportCount: 3 }));
    await open();
    expect(screen.getByText(/3 reports/)).toBeOnTheScreen();
    saved[1].reportCount = 5;
    await unreadEvent(2);
    expect(await screen.findByText(/5 reports/)).toBeOnTheScreen();
  });

  it("waits behind another screen, and loads when it's opened again", async () => {
    await open();
    await setShowing(false);
    saved.unshift(alert("n2", "ayse"));
    await unreadEvent(2);
    await wait(400);
    expect(list).not.toHaveBeenCalled();
    await setShowing(true);
    await waitFor(() => expect(row("ayse")).toBeOnTheScreen());
  });

  it("catches up on return to the app", async () => {
    await open();
    saved.unshift(alert("n2", "ayse"));
    await awayFor(5_000);
    await waitFor(() => expect(row("ayse")).toBeOnTheScreen());
  });

  it("can be pulled down", async () => {
    await open();
    saved.unshift(alert("n2", "ayse"));
    await pull();
    await waitFor(() => expect(row("ayse")).toBeOnTheScreen());
    expect(pullControl()!.refreshing).toBe(false);
  });

  it("keeps an item read when an older answer arrives late", async () => {
    await open();
    const old = answer();
    let arrive!: () => void;
    list.mockImplementationOnce(() => new Promise((resolve) => (arrive = () => resolve(old))));
    await unreadEvent(1);
    await waitFor(() => expect(list).toHaveBeenCalledTimes(1));

    let reachServer!: () => void;
    jest.mocked(api.me.notifications.read).mockImplementation(
      () =>
        new Promise((resolve) => {
          reachServer = () => {
            saved[0].isRead = true;
            resolve(undefined);
          };
        })
    );
    await fireEvent.press(screen.getByRole("button", { name: /Unread\. u\/maya/ }));
    expect(await screen.findByText("You're all caught up.")).toBeOnTheScreen();
    await letIn(arrive);
    expect(screen.getByText("You're all caught up.")).toBeOnTheScreen();

    // Nor does an event that comes before the server knows.
    await unreadEvent(1);
    await wait(400);
    expect(list).toHaveBeenCalledTimes(1);
    expect(screen.getByText("You're all caught up.")).toBeOnTheScreen();

    // The load that was stopped is made up for.
    await act(async () => reachServer());
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    await wait(20);
    expect(screen.getByText("You're all caught up.")).toBeOnTheScreen();
  });

  it("keeps an invite answered when an older answer arrives late", async () => {
    saved.push(alert("i", "host", { type: "COMMUNITY_INVITE", inviteId: "i1", inviteCommunityName: "go", inviteStatus: "PENDING", href: "/communities/go" }));
    await open();
    jest.mocked(api.invites.answer).mockImplementation(async () => {
      saved[1].inviteStatus = "REJECTED";
      return { status: "REJECTED", message: "Invite declined." };
    });
    jest.mocked(api.me.notifications.read).mockImplementation(async () => {
      saved[1].isRead = true;
    });
    const old = answer();
    let arrive!: () => void;
    list.mockImplementationOnce(() => new Promise((resolve) => (arrive = () => resolve(old))));
    await unreadEvent(2);
    await waitFor(() => expect(list).toHaveBeenCalledTimes(1));
    await fireEvent.press(screen.getByRole("button", { name: "Decline invite to c/go" }));
    await act(async () => arrive());
    expect(await screen.findByText("Declined")).toBeOnTheScreen();
    await wait(50);
    expect(screen.getByText("Declined")).toBeOnTheScreen();
    expect(screen.getByText("1 unread")).toBeOnTheScreen();
  });

  it("keeps the list when a reload fails", async () => {
    await open();
    list.mockRejectedValue(new ApiRequestError("NETWORK", "Can't reach AreSocial.", 0));
    await unreadEvent(2);
    await waitFor(() => expect(list).toHaveBeenCalled());
    await wait(20);
    expect(row("maya")).toBeOnTheScreen();
  });
});

describe("Mark all read", () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 11, 26, 12, minute)).toISOString();
  const press = () => fireEvent.press(screen.getByRole("button", { name: "Mark all read" }));
  const badge = () => client.getQueryData(notificationKeys.unread);
  const isUnread = (actor: string) => !!screen.queryByRole("button", { name: new RegExp(`^Unread\\. u/${actor} `) });
  const readAll = jest.mocked(api.me.notifications.readAll);
  /** The server, which answers when told to. */
  let reachServer: () => void;
  beforeEach(() => {
    readAll.mockImplementation(
      (upTo) =>
        new Promise((resolve) => {
          reachServer = () => {
            for (const n of saved) if (n.createdAt <= upTo!) n.isRead = true;
            resolve(undefined);
          };
        })
    );
  });

  it("leaves one that arrived after the list was loaded unread, in the badge at once and then in the list (#380)", async () => {
    saved = [alert("n1", "maya", { createdAt: at(1) })];
    await open();
    saved.unshift(alert("n2", "ayse", { createdAt: at(2) }));
    // The badge knows before the list does.
    await unreadEvent(2);
    await press();
    expect(readAll).toHaveBeenCalledWith(at(1));
    await waitFor(() => expect(isUnread("maya")).toBe(false));
    expect(badge()).toEqual({ unread: 1 });

    await act(async () => reachServer());
    await unreadEvent(1);
    await waitFor(() => expect(isUnread("ayse")).toBe(true));
    expect(isUnread("maya")).toBe(false);
    expect(screen.getByText("1 unread")).toBeOnTheScreen();
    expect(badge()).toEqual({ unread: 1 });
  });

  it("isn't undone by a load that started before it", async () => {
    saved = [alert("n1", "maya", { createdAt: at(1) })];
    await open();
    const old = answer();
    let arrive!: () => void;
    list.mockImplementationOnce(() => new Promise((resolve) => (arrive = () => resolve(old))));
    await unreadEvent(1);
    await waitFor(() => expect(list).toHaveBeenCalledTimes(1));
    await press();
    await waitFor(() => expect(isUnread("maya")).toBe(false));
    await letIn(arrive);
    expect(isUnread("maya")).toBe(false);
    await act(async () => reachServer());
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(isUnread("maya")).toBe(false);
  });

  describe("with more unread than the list holds", () => {
    beforeEach(() => {
      saved = [alert("n2", "maya", { createdAt: at(2) }), alert("n1", "ayse", { createdAt: at(1) })];
      const older = () => (saved[0].isRead ? 0 : 80);
      list.mockImplementation(async () => ({ items: answer().items, unread: answer().unread + older() }));
      jest.mocked(api.me.unread).mockImplementation(async () => ({ messages: 0, notifications: answer().unread + older() }));
    });

    it("clears the older ones too, while reading one lowers the total by one", async () => {
      await open();
      expect(screen.getByText("82 unread")).toBeOnTheScreen();
      jest.mocked(api.me.notifications.read).mockResolvedValue(undefined);
      await fireEvent.press(screen.getByRole("button", { name: /Unread\. u\/ayse/ }));
      expect(await screen.findByText("81 unread")).toBeOnTheScreen();
      expect(badge()).toEqual({ unread: 81 });

      await press();
      expect(await screen.findByText("You're all caught up.")).toBeOnTheScreen();
      expect(badge()).toEqual({ unread: 0 });
      await act(async () => reachServer());
      expect(screen.getByText("You're all caught up.")).toBeOnTheScreen();
    });

    it("shows them as unread again when it can't be saved, also without a connection", async () => {
      await open();
      const offline = new ApiRequestError("NETWORK", "Can't reach AreSocial.", 0);
      readAll.mockRejectedValue(offline);
      list.mockRejectedValue(offline);
      await press();
      await waitFor(() => expect(list).toHaveBeenCalled());
      expect(await screen.findByText("82 unread")).toBeOnTheScreen();
      expect([isUnread("maya"), isUnread("ayse")]).toEqual([true, true]);
      expect(badge()).toEqual({ unread: 82 });
    });
  });
});
