import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { focusManager } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";
import { PushPrompt } from "@/components/notifications/push-prompt";
import { PushCard } from "@/components/settings/push-card";
import { openPushUrl, PUSH_OFF_KEY, PUSH_PROMPT_KEY, usePushSetup } from "@/hooks/use-push";
import { api } from "@/lib/api";
import * as push from "@/lib/push";
import { useSession } from "@/providers/session";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() }, useSegments: () => ["(app)", "(tabs)"] }));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));
jest.mock("@/lib/api", () => ({
  api: {
    me: {
      push: { get: jest.fn(), register: jest.fn(), unregister: jest.fn() },
      notifications: { unread: jest.fn(async () => ({ unread: 4 })), read: jest.fn() },
    },
  },
}));
jest.mock("@/lib/push", () => ({
  pushAvailable: true,
  getPushPermission: jest.fn(),
  requestPushPermission: jest.fn(),
  getPushToken: jest.fn(),
  onPushTokenChange: jest.fn(() => () => {}),
  onPushTapped: jest.fn(() => () => {}),
  setAppBadge: jest.fn(async () => {}),
}));

const TOKEN = "ExponentPushToken[phone]";
const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const m = <T extends (...args: never[]) => unknown>(fn: T) => jest.mocked(fn);

const renderWith = (ui: React.ReactElement) => render(<TestProviders client={testQueryClient()}>{ui}</TestProviders>);

function Setup() {
  usePushSetup();
  return null;
}

const signInAs = (id: string) =>
  jest.mocked(useSession).mockReturnValue({ status: "signed-in", user: { id } } as ReturnType<typeof useSession>);
/** Long enough for a registration that shouldn't happen. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

beforeEach(() => {
  jest.clearAllMocks();
  store.clear();
  signInAs("ada");
  m(api.me.push.get).mockResolvedValue({ registered: true, mutedTypes: [] });
  m(api.me.push.register).mockImplementation(async (_token: string, mutedTypes?: string[]) => ({ registered: true, mutedTypes: (mutedTypes ?? []) as never }));
  m(api.me.push.unregister).mockResolvedValue(undefined);
  m(push.getPushPermission).mockResolvedValue("granted");
  m(push.requestPushPermission).mockResolvedValue("granted");
  m(push.getPushToken).mockResolvedValue(TOKEN);
});

describe("push setup (#273)", () => {
  it("registers this phone's token on launch, keeping its saved muted types", async () => {
    await renderWith(<Setup />);
    await waitFor(() => expect(api.me.push.register).toHaveBeenCalledWith(TOKEN));
    await waitFor(() => expect(push.setAppBadge).toHaveBeenCalledWith(4));
  });

  it("doesn't register again after pushes were turned off here", async () => {
    store.set(PUSH_OFF_KEY, "ada");
    await renderWith(<Setup />);
    await waitFor(() => expect(push.onPushTokenChange).toHaveBeenCalled());
    expect(api.me.push.register).not.toHaveBeenCalled();
  });

  it("does nothing for a signed-out phone, and clears the badge", async () => {
    jest.mocked(useSession).mockReturnValue({ status: "signed-out" } as ReturnType<typeof useSession>);
    await renderWith(<Setup />);
    await waitFor(() => expect(push.setAppBadge).toHaveBeenCalledWith(0));
    expect(push.getPushToken).not.toHaveBeenCalled();
  });

  it("a push tapped while signed out opens nothing, also after signing in (#488)", async () => {
    jest.mocked(useSession).mockReturnValue({ status: "signed-out" } as ReturnType<typeof useSession>);
    const client = testQueryClient();
    const ui = () => <TestProviders client={client}><Setup /></TestProviders>;
    const app = await render(ui());
    expect(push.onPushTapped).toHaveBeenCalledTimes(1);
    await act(async () => m(push.onPushTapped).mock.lastCall![0]("/messages/a", "n1"));
    signInAs("bob");
    await app.rerender(ui());
    await waitFor(() => expect(push.onPushTapped).toHaveBeenCalledTimes(2));
    expect(router.navigate).not.toHaveBeenCalled();
    expect(api.me.notifications.read).not.toHaveBeenCalled();
  });

  it.each(["loading", "offline", "storage-error"])("leaves a tapped push alone while the session is %s (#488)", async (status) => {
    jest.mocked(useSession).mockReturnValue({ status } as ReturnType<typeof useSession>);
    await renderWith(<Setup />);
    await settle();
    expect(push.onPushTapped).not.toHaveBeenCalled();
  });

  /** Allowed in the phone's settings, then back to the app. */
  const allowInSettings = async () => {
    await act(async () => focusManager.setFocused(false));
    m(push.getPushPermission).mockResolvedValue("granted");
    m(push.getPushToken).mockResolvedValue(TOKEN);
    await act(async () => focusManager.setFocused(true));
  };

  it("registers once notifications are allowed in the phone's settings (#376)", async () => {
    m(push.getPushPermission).mockResolvedValue("denied");
    m(push.getPushToken).mockResolvedValue(null);
    m(api.me.push.get).mockResolvedValue({ registered: false, mutedTypes: [] });
    await renderWith(
      <>
        <Setup />
        <PushCard />
      </>
    );
    expect(await screen.findByRole("button", { name: "Open phone settings" })).toBeOnTheScreen();
    expect(api.me.push.register).not.toHaveBeenCalled();

    await allowInSettings();
    await waitFor(() => expect(screen.getByLabelText("Push notifications on this phone").props.value).toBe(true));
    expect(api.me.push.register).toHaveBeenCalledTimes(1);
  });

  it("stays off after that when pushes were turned off in the app (#376)", async () => {
    store.set(PUSH_OFF_KEY, "ada");
    m(push.getPushPermission).mockResolvedValue("denied");
    await renderWith(<Setup />);
    await act(async () => {});
    await allowInSettings();
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(api.me.push.register).not.toHaveBeenCalled();
  });

  it("registers once when they are turned on in the app (#376)", async () => {
    m(push.getPushPermission).mockResolvedValue("undetermined");
    m(push.getPushToken).mockResolvedValueOnce(null);
    await renderWith(
      <>
        <Setup />
        <PushPrompt />
      </>
    );
    await fireEvent.press(await screen.findByRole("button", { name: "Turn on" }));
    await waitFor(() => expect(screen.queryByText("Get notified on this phone")).toBeNull());
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(api.me.push.register).toHaveBeenCalledTimes(1);
  });

  /** Opens the app, with four unread, and taps a push. */
  const tap = async (url: string, notificationId?: string) => {
    await renderWith(<Setup />);
    await waitFor(() => expect(push.setAppBadge).toHaveBeenLastCalledWith(4));
    await act(async () => m(push.onPushTapped).mock.lastCall![0](url, notificationId));
    expect(router.navigate).toHaveBeenLastCalledWith(url.startsWith("/posts/") ? expect.stringMatching(`^${url}\\?tap=\\d+$`) : url);
  };

  it("marks the notification of a tapped push read, and updates the badge (#457)", async () => {
    m(api.me.notifications.read).mockImplementation(async () => void m(api.me.notifications.unread).mockResolvedValueOnce({ unread: 3 }));
    await tap("/posts/abc", "n1");
    expect(m(api.me.notifications.read).mock.calls).toEqual([["n1"]]);
    await waitFor(() => expect(push.setAppBadge).toHaveBeenLastCalledWith(3));
  });

  it("marks nothing read for a push without one, such as one that opens the list (#457)", async () => {
    await tap("/notifications");
    await settle();
    expect(api.me.notifications.read).not.toHaveBeenCalled();
  });

  it("still opens the post when marking it read fails, and leaves the badge (#457)", async () => {
    m(api.me.notifications.read).mockRejectedValue(new Error("offline"));
    await tap("/posts/abc", "n1");
    await waitFor(() => expect(api.me.notifications.read).toHaveBeenCalled());
    await settle();
    expect(push.setAppBadge).toHaveBeenLastCalledWith(4);
  });

  it("opens the screen a tapped push points at", () => {
    const client = testQueryClient();
    const COMMENT = "0b6c2f3e-1d2a-4c5b-9e8f-7a6b5c4d3e2f";
    openPushUrl("/posts/abc", client, true);
    expect(router.navigate).toHaveBeenLastCalledWith(expect.stringMatching(/^\/posts\/abc\?tap=\d+$/));
    openPushUrl(`/posts/abc?comment=${COMMENT}`, client, true);
    expect(router.navigate).toHaveBeenLastCalledWith(expect.stringMatching(new RegExp(`^/posts/abc\\?comment=${COMMENT}&tap=\\d+$`)));
    openPushUrl("/messages/c1", client, true);
    expect(router.navigate).toHaveBeenLastCalledWith(expect.stringMatching(/^\/messages\/c1\?tap=\d+$/));
    openPushUrl("/notifications", client, true);
    expect(router.navigate).toHaveBeenLastCalledWith("/notifications");
    // Reports (#464): the list opens what the notification is about.
    openPushUrl("/notifications?open=n1", client, true);
    expect(router.navigate).toHaveBeenLastCalledWith({ pathname: "/notifications", params: { open: "n1" } });
    openPushUrl("/somewhere/unknown", client, true);
    expect(router.navigate).toHaveBeenLastCalledWith("/notifications");
    // Over another screen (#716).
    openPushUrl("/somewhere/unknown", client, false);
    expect(router.navigate).toHaveBeenLastCalledWith("/alerts");
    openPushUrl("/notifications?open=n1", client, false);
    expect(router.navigate).toHaveBeenLastCalledWith({ pathname: "/alerts", params: { open: "n1" } });
  });

  it("marks what the push points at as out of date, and nothing else (#489)", () => {
    const client = testQueryClient();
    const keys = { post: ["post", "abc"], comments: ["comments", "abc", "best"], other: ["post", "def"], alerts: ["notifications", "list", "all"] };
    const stale = (url: string) => {
      Object.values(keys).forEach((key) => client.setQueryData(key, {}));
      openPushUrl(url, client, true);
      return Object.entries(keys).flatMap(([name, key]) => (client.getQueryState(key)!.isInvalidated ? [name] : []));
    };
    expect(stale("/posts/abc")).toEqual(["post", "comments"]);
    expect(stale("/notifications")).toEqual(["alerts"]);
    expect(stale("/messages/c1")).toEqual([]);
  });
});

describe("Alerts tab prompt (#273)", () => {
  it("asks once and turns pushes on", async () => {
    m(push.getPushPermission).mockResolvedValue("undetermined");
    await renderWith(<PushPrompt />);
    await fireEvent.press(await screen.findByRole("button", { name: "Turn on" }));
    await waitFor(() => expect(api.me.push.register).toHaveBeenCalledWith(TOKEN));
    await waitFor(() => expect(screen.queryByText("Get notified on this phone")).toBeNull());
    expect(store.get(PUSH_PROMPT_KEY)).toBe("ada");
  });

  it("stays hidden once permission was answered", async () => {
    await renderWith(<PushPrompt />);
    await act(async () => {});
    expect(screen.queryByText("Get notified on this phone")).toBeNull();
  });
});

describe("Settings → Push notifications (#273)", () => {
  it("mutes one type for this phone", async () => {
    await renderWith(<PushCard />);
    await fireEvent(await screen.findByLabelText("Push community events"), "valueChange", false);
    await waitFor(() => expect(api.me.push.register).toHaveBeenCalledWith(TOKEN, ["COMMUNITY_EVENT"]));
  });

  it("turns pushes off here and remembers it", async () => {
    await renderWith(<PushCard />);
    await fireEvent(await screen.findByLabelText("Push notifications on this phone"), "valueChange", false);
    await waitFor(() => expect(api.me.push.unregister).toHaveBeenCalled());
    // The off flag and the hidden type switches land after unregister resolves.
    await waitFor(() => expect(store.get(PUSH_OFF_KEY)).toBe("ada"));
    await waitFor(() => expect(screen.queryByLabelText("Push replies")).toBeNull());
  });

  it("points to the phone's settings when notifications are blocked", async () => {
    m(push.getPushPermission).mockResolvedValue("denied");
    const open = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    await renderWith(<PushCard />);
    await fireEvent.press(await screen.findByRole("button", { name: "Open phone settings" }));
    expect(open).toHaveBeenCalled();
  });
});

describe("another account on the same phone (#430)", () => {
  const PROMPT = "Get notified on this phone";
  /** Opens the app as this account, and closes it again. */
  const visit = async (id: string, ui: React.ReactElement, check: () => void | Promise<void>) => {
    m(api.me.push.register).mockClear();
    signInAs(id);
    const app = await renderWith(ui);
    await settle();
    await check();
    await app.unmount();
  };
  const registered = (times: number) => () => expect(api.me.push.register).toHaveBeenCalledTimes(times);

  it("registers the next account, and keeps pushes off for the one that turned them off", async () => {
    await visit("ada", <PushCard />, async () => {
      await fireEvent(await screen.findByLabelText("Push notifications on this phone"), "valueChange", false);
      await waitFor(() => expect(store.get(PUSH_OFF_KEY)).toBe("ada"));
    });
    await visit("bob", <Setup />, registered(1));
    await visit("ada", <Setup />, registered(0));
  });

  it("turning pushes on leaves another account's choice alone", async () => {
    store.set(PUSH_OFF_KEY, "ada");
    m(api.me.push.get).mockResolvedValue({ registered: false, mutedTypes: [] });
    const turnOn = async () => {
      await fireEvent(await screen.findByLabelText("Push notifications on this phone"), "valueChange", true);
      await waitFor(registered(1));
    };
    await visit("bob", <PushCard />, turnOn);
    expect(store.get(PUSH_OFF_KEY)).toBe("ada");
    await visit("ada", <PushCard />, turnOn);
    expect(store.has(PUSH_OFF_KEY)).toBe(false);
  });

  it("asks the next account in Alerts, and not the one that answered", async () => {
    m(push.getPushPermission).mockResolvedValue("undetermined");
    await visit("ada", <PushPrompt />, async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Not now" }));
      await waitFor(() => expect(screen.queryByText(PROMPT)).toBeNull());
    });
    await visit("bob", <PushPrompt />, () => void expect(screen.getByText(PROMPT)).toBeOnTheScreen());
    await visit("ada", <PushPrompt />, () => expect(screen.queryByText(PROMPT)).toBeNull());
  });

  it("gives choices saved by an older build to the first account after the update", async () => {
    store.set(PUSH_OFF_KEY, "1");
    store.set(PUSH_PROMPT_KEY, "1");
    await visit("ada", <Setup />, registered(0));
    expect(store.get(PUSH_OFF_KEY)).toBe("ada");
    expect(store.get(PUSH_PROMPT_KEY)).toBe("ada");
    await visit("bob", <Setup />, registered(1));
  });
});
