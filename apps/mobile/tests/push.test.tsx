import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { focusManager } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";
import { PushPrompt } from "@/components/notifications/push-prompt";
import { PushCard } from "@/components/settings/push-card";
import { openPushUrl, PUSH_OFF_KEY, usePushSetup } from "@/hooks/use-push";
import { api } from "@/lib/api";
import * as push from "@/lib/push";
import { useSession } from "@/providers/session";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/providers/session", () => ({ useSession: jest.fn(() => ({ status: "signed-in" })) }));
jest.mock("@/lib/api", () => ({
  api: {
    me: {
      push: { get: jest.fn(), register: jest.fn(), unregister: jest.fn() },
      notifications: { unread: jest.fn(async () => ({ unread: 4 })) },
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

beforeEach(() => {
  jest.clearAllMocks();
  store.clear();
  jest.mocked(useSession).mockReturnValue({ status: "signed-in" } as ReturnType<typeof useSession>);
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
    store.set(PUSH_OFF_KEY, "1");
    await renderWith(<Setup />);
    await waitFor(() => expect(push.onPushTokenChange).toHaveBeenCalled());
    expect(api.me.push.register).not.toHaveBeenCalled();
  });

  it("does nothing for a signed-out phone, and clears the badge", async () => {
    jest.mocked(useSession).mockReturnValue({ status: "signed-out" } as ReturnType<typeof useSession>);
    await renderWith(<Setup />);
    await waitFor(() => expect(push.setAppBadge).toHaveBeenCalledWith(0));
    expect(push.getPushToken).not.toHaveBeenCalled();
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
    store.set(PUSH_OFF_KEY, "1");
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

  it("opens the screen a tapped push points at", () => {
    openPushUrl("/posts/abc");
    expect(router.push).toHaveBeenLastCalledWith("/posts/abc");
    openPushUrl("/notifications");
    expect(router.push).toHaveBeenLastCalledWith("/notifications");
    openPushUrl("/somewhere/unknown");
    expect(router.push).toHaveBeenLastCalledWith("/notifications");
  });
});

describe("Alerts tab prompt (#273)", () => {
  it("asks once and turns pushes on", async () => {
    m(push.getPushPermission).mockResolvedValue("undetermined");
    await renderWith(<PushPrompt />);
    await fireEvent.press(await screen.findByRole("button", { name: "Turn on" }));
    await waitFor(() => expect(api.me.push.register).toHaveBeenCalledWith(TOKEN));
    await waitFor(() => expect(screen.queryByText("Get notified on this phone")).toBeNull());
    expect(store.get("aresocial.push-prompt-done")).toBe("1");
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
    await waitFor(() => expect(store.get(PUSH_OFF_KEY)).toBe("1"));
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
