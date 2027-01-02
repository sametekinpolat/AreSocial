// First: the router's test library would replace the stand-in from setup.ts with an empty object, which toasts need.
import "react-native-reanimated";
import { useState } from "react";
import { AppState, Linking, TextInput, type AppStateStatus } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { ApiRequestError } from "@aresocial/shared/client";
import type { AppBuilds } from "@aresocial/shared/app-builds";
import RootLayout from "@/app/_layout";
import Offline from "@/app/offline";
import UpdateRequired from "@/app/update";
import { AccountDrawer } from "@/components/layout/account-drawer";
import { usePushSetup } from "@/hooks/use-push";
import { api } from "@/lib/api";
import { applyBuilds, buildRefused, COPY_FIRST_MESSAGE, useHoldUpdate } from "@/lib/app-update";
import { onPushTokenChange } from "@/lib/push";
import { secureTokens } from "@/lib/secure-tokens";

/** What people see in a build that is old, or too old (#432), in the app's own root navigator. */

const mockRelease = { on: true };
jest.mock("@/lib/config", () => ({
  API_URL: "https://api.test",
  isApiConfigured: true,
  BUILD_LABEL: "0.5.0 (950 · abc1234)",
  BUILD_NUMBER: 950,
  PLATFORM: "android",
  BUILD_HEADERS: {},
  get IS_RELEASE() {
    return mockRelease.on;
  },
}));
jest.mock("../global.css", () => ({}));
jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), useFonts: () => [true, null] }));
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));
const mockStopListening = jest.fn();
jest.mock("@/lib/push", () => ({
  pushAvailable: true,
  stopPushes: jest.fn(async () => {}),
  getPushPermission: jest.fn(async () => "granted"),
  getPushToken: jest.fn(async () => "ExponentPushToken[x]"),
  onPushTokenChange: jest.fn(() => mockStopListening),
  onPushTapped: jest.fn(() => () => {}),
  onPushReceived: jest.fn(() => () => {}),
  setAppBadge: jest.fn(async () => {}),
}));
const mockStream = { stop: jest.fn(), start: jest.fn() };
jest.mock("@/lib/live-stream", () => ({
  startLiveStream: (options: unknown) => {
    mockStream.start(options);
    return { stop: mockStream.stop };
  },
}));
jest.mock("@/lib/api", () => ({
  api: {
    config: jest.fn(),
    me: {
      get: jest.fn(),
      unread: jest.fn(async () => ({ messages: 0, notifications: 0 })),
      push: { get: jest.fn(), register: jest.fn(async () => ({ registered: true, mutedTypes: [] })) },
      notifications: { unread: jest.fn(async () => ({ unread: 0 })) },
    },
    users: { get: jest.fn(async () => ({ badges: [] })) },
    auth: { signOut: jest.fn(async () => {}), endSession: jest.fn(async () => true) },
    stream: { url: "https://api.test/api/v1/stream", accessToken: jest.fn(async () => "a"), headers: {} },
  },
  onSignedOut: () => () => {},
}));

const URL = "https://example.test/app";
const limits = (min: number | null, latest = 964): { builds: AppBuilds } => ({ builds: { android: { min, latest, downloadUrl: URL } } });
const TITLE = "Update AreSocial";
/** The toast is in the open drawer, beside its panel, which hides it from VoiceOver: it's announced instead (#491). */
const HIDDEN = { includeHiddenElements: true };
const NEWER = /A new version of AreSocial is out/;

const config = jest.mocked(api.config);
const register = jest.mocked(api.me.push.register);
const flush = (ms = 50) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

let appState: ((state: AppStateStatus) => void)[];
/** Leaves the app and comes back. */
async function comeBack() {
  await act(async () => appState.forEach((listener) => listener("background")));
  await act(async () => appState.forEach((listener) => listener("active")));
  await flush();
}

function Home() {
  const [text, setText] = useState("");
  const [drawer] = useState(true);
  useHoldUpdate(text !== "");
  return (
    <>
      <TextInput accessibilityLabel="Draft" value={text} onChangeText={setText} />
      <AccountDrawer open={drawer} onClose={() => {}} />
    </>
  );
}
function AppLayout() {
  usePushSetup();
  return <Slot />;
}

async function openApp({ signedIn = true } = {}) {
  if (signedIn) await secureTokens.set({ accessToken: "a", accessTokenExpiresAt: "2099-01-01T00:00:00.000Z", refreshToken: "r" });
  else await secureTokens.clear();
  const app = await renderRouter({ _layout: RootLayout, "(app)/_layout": AppLayout, "(app)/index": Home, offline: Offline, update: UpdateRequired });
  await flush();
  return app;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRelease.on = true;
  applyBuilds(undefined);
  appState = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appState.push(listener as never);
    return { remove: () => void (appState = appState.filter((l) => l !== listener)) } as never;
  });
  jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  config.mockResolvedValue({} as never);
  jest.mocked(api.me.get).mockResolvedValue({
    user: { id: "u1", username: "ada", name: null, email: null, image: null },
    onboarding: { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false },
    deletion: null,
  } as never);
});

describe("below the minimum", () => {
  it.each([true, false])("shows only the update screen, with the build and the download (signed in: %s)", async (signedIn) => {
    config.mockResolvedValue(limits(960) as never);
    await openApp({ signedIn });
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.queryByLabelText("Draft")).toBeNull();
    expect(screen.getByText(/0\.5\.0 \(950 · abc1234\)/)).toBeTruthy();
    expect(!!screen.queryByText(/stay signed in/)).toBe(signedIn);
    await fireEvent.press(screen.getByRole("button", { name: "Get the update" }));
    expect(Linking.openURL).toHaveBeenCalledWith(URL);
  });

  it("shows it instead of the offline screen when the server refuses /me, also while the account loads", async () => {
    // The API client reports the refusal, then the request fails.
    config.mockResolvedValue(limits(960) as never);
    jest.mocked(api.me.get).mockImplementation(async () => {
      buildRefused();
      throw new ApiRequestError("UPDATE_REQUIRED", "Update", 426);
    });
    await openApp();
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("doesn't wait for an account that never loads", async () => {
    config.mockResolvedValue(limits(960) as never);
    jest.mocked(api.me.get).mockReturnValue(new Promise(() => {}));
    await openApp();
    expect(screen.getByText(TITLE)).toBeTruthy();
  });

  it("closes the live stream and stops push registration, and tries neither again", async () => {
    await openApp();
    expect(mockStream.start).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledTimes(1);
    const tokenChanged = jest.mocked(onPushTokenChange).mock.calls[0][0];

    config.mockResolvedValue(limits(960) as never);
    await comeBack();
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(mockStream.stop).toHaveBeenCalled();
    expect(mockStopListening).toHaveBeenCalled();

    const [streams, unread] = [mockStream.start.mock.calls.length, jest.mocked(api.me.unread).mock.calls.length];
    await comeBack();
    await flush(10 * 60_000);
    expect(mockStream.start).toHaveBeenCalledTimes(streams);
    expect(api.me.unread).toHaveBeenCalledTimes(unread);
    expect(register).toHaveBeenCalledTimes(1);
    expect(tokenChanged).toBeDefined();
  });

  it("waits while something is unsent, and says so", async () => {
    await openApp();
    await fireEvent.changeText(screen.getByLabelText("Draft"), "half a sentence");
    config.mockResolvedValue(limits(960) as never);
    await comeBack();
    expect(screen.getByLabelText("Draft").props.value).toBe("half a sentence");
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(screen.getByText(COPY_FIRST_MESSAGE, HIDDEN)).toBeTruthy();
    // The background work has stopped all the same.
    expect(mockStopListening).toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Draft"), "");
    await flush();
    expect(screen.getByText(TITLE)).toBeTruthy();
  });

  it("opens the app again once the minimum is lowered, still signed in", async () => {
    config.mockResolvedValue(limits(960) as never);
    await openApp();
    expect(screen.getByText(TITLE)).toBeTruthy();
    config.mockResolvedValue(limits(900) as never);
    await fireEvent.press(screen.getByRole("button", { name: "Check again" }));
    await flush();
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(screen.getByLabelText("Draft")).toBeTruthy();
    expect(await secureTokens.get()).toMatchObject({ refreshToken: "r" });
  });
});

describe("below the newest build", () => {
  it("says so once per launch, and offers the download in the account drawer", async () => {
    config.mockResolvedValue(limits(null) as never);
    await openApp();
    expect(screen.getByLabelText("Draft")).toBeTruthy();
    expect(screen.getAllByText(NEWER, HIDDEN)).toHaveLength(1);
    await fireEvent.press(screen.getByRole("button", { name: "Get the new version" }));
    expect(Linking.openURL).toHaveBeenCalledWith(URL);
    await flush(5_000);
    await comeBack();
    expect(screen.queryByText(NEWER, HIDDEN)).toBeNull();
  });

  it("tells guests too, without pointing at the account menu", async () => {
    config.mockResolvedValue(limits(null) as never);
    await openApp({ signedIn: false });
    expect(screen.getByText("A new version of AreSocial is out.", HIDDEN)).toBeTruthy();
  });
});

describe("nothing to say", () => {
  const expectNormal = () => {
    expect(screen.getByLabelText("Draft")).toBeTruthy();
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(screen.queryByText(NEWER, HIDDEN)).toBeNull();
    expect(screen.queryByRole("button", { name: "Get the new version" })).toBeNull();
  };

  it("when up to date", async () => {
    config.mockResolvedValue(limits(900, 950) as never);
    await openApp();
    expectNormal();
  });

  it("when the config has no limits, or can't be loaded", async () => {
    await openApp();
    expectNormal();
    config.mockRejectedValue(new ApiRequestError("NETWORK", "", 0));
    await comeBack();
    expectNormal();
  });

  it("in the dev app, which doesn't even ask", async () => {
    mockRelease.on = false;
    config.mockResolvedValue(limits(960) as never);
    await openApp();
    await comeBack();
    expectNormal();
    expect(config).not.toHaveBeenCalled();
  });
});
