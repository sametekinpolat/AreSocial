import { Text } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import * as SplashScreen from "expo-splash-screen";
import RootLayout from "@/app/_layout";
import Offline from "@/app/offline";
import { api } from "@/lib/api";
import { STORAGE_TIMEOUT_MS } from "@/lib/secure-tokens";
import { useSession } from "@/providers/session";

/**
 * A phone whose secure storage or fonts fail (#373): the app's own root
 * layout, session and API client, against a fake network and storage.
 */

type Init = { method: string; headers: Record<string, string>; body?: string };
const mockNetwork = jest.fn();
let mockLoadFonts: () => Promise<void>;
jest.mock("../global.css", () => ({}));
jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), loadAsync: () => mockLoadFonts() }));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(async () => true), hideAsync: jest.fn(async () => {}) }));
jest.mock("@/lib/push", () => ({ stopPushes: jest.fn(async () => {}) }));
jest.mock("@/providers/realtime", () => ({ RealtimeProvider: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("@/lib/api", () => {
  globalThis.fetch = ((...args: unknown[]) => mockNetwork(...args)) as never;
  return jest.requireActual("@/lib/api");
});
// The app keeps the tokens in memory; `__relaunch` empties it, as closing the app does.
jest.mock("@aresocial/shared/client", () => {
  const actual = jest.requireActual("@aresocial/shared/client");
  const mocked = {
    ...actual,
    __relaunch: () => {},
    cachedTokenStore: (...args: unknown[]) => {
      let store = actual.cachedTokenStore(...args);
      mocked.__relaunch = () => void (store = actual.cachedTokenStore(...args));
      return { get: () => store.get(), set: (t: unknown) => store.set(t), clear: () => store.clear() };
    },
  };
  return mocked;
});

const SESSION = "aresocial.session";
const PENDING = "aresocial.pending-sign-outs";
type Call = (key: string, value?: string) => Promise<unknown>;
const phone = jest.requireMock("expo-secure-store") as Record<"getItemAsync" | "setItemAsync" | "deleteItemAsync", jest.Mock<ReturnType<Call>, Parameters<Call>>> & {
  __store: Map<string, string>;
};
const storage = phone.__store;
const works = {
  getItemAsync: phone.getItemAsync.getMockImplementation()!,
  setItemAsync: phone.setItemAsync.getMockImplementation()!,
  deleteItemAsync: phone.deleteItemAsync.getMockImplementation()!,
};
type Operation = keyof typeof works;
/** From now on this call fails for the saved session; every other value still works. */
const breaks = (operation: Operation, failure: () => Promise<never> = async () => Promise.reject(new Error("keystore error"))) =>
  phone[operation].mockImplementation((key, value) => (key === SESSION ? failure() : works[operation](key, value)));
const repair = () => (Object.keys(works) as Operation[]).forEach((operation) => phone[operation].mockImplementation(works[operation]));
const hangs = () => new Promise<never>(() => {});
const readsOfSession = () => phone.getItemAsync.mock.calls.filter(([key]) => key === SESSION).length;

const tokensOf = (name: string, minutes = 15) => ({
  accessToken: `access-${name}`,
  accessTokenExpiresAt: new Date(Date.now() + minutes * 60_000).toISOString(),
  refreshToken: `refresh-${name}`,
});
const onboarding = { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false };
const meOf = (name: string) => ({ user: { id: name, username: name, name: null, email: null, image: null }, onboarding, deletion: null });
const reply = (status: number, body?: unknown) => ({ status, ok: status < 400, json: async () => body });
let routes: Record<string, (init: Init) => unknown>;
const calls = (key: string) => mockNetwork.mock.calls.filter(([url, init]) => `${init.method} ${String(url).split("/api/v1")[1].split("?")[0]}` === key);

let session: ReturnType<typeof useSession>;
function Home() {
  session = useSession();
  return <Text testID="home">{`${session.status}|${session.user?.username ?? ""}|${session.notice ?? ""}`}</Text>;
}
const home = () => screen.getByTestId("home");
const flush = (ms = 50) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const press = async (name: string, ms = 50) => {
  const button = screen.getByRole("button", { name });
  await act(async () => {
    // Waits for the handler, which can itself wait for a timer.
    const pressed = fireEvent.press(button);
    await jest.advanceTimersByTimeAsync(ms);
    await pressed;
  });
};
const TITLE = "Can't open your saved session";
const LEFT_OPEN = /old session may still be listed in Settings → Account → Devices/;
const NOT_SAVED = /couldn't save your session/;

async function launch(ms = 2_000) {
  (jest.requireMock("@aresocial/shared/client") as { __relaunch: () => void }).__relaunch();
  await renderRouter({ _layout: RootLayout, "(app)/_layout": () => <Slot />, "(app)/index": Home, offline: Offline });
  await flush(ms);
}

beforeEach(() => {
  jest.useFakeTimers();
  repair();
  storage.clear();
  phone.getItemAsync.mockClear();
  jest.mocked(SplashScreen.hideAsync).mockClear();
  mockLoadFonts = async () => {};
  storage.set(SESSION, JSON.stringify(tokensOf("ada")));
  routes = {
    "GET /me": ({ headers }) => reply(200, meOf(headers.authorization.replace(/Bearer access-(\w+).*/, "$1"))),
    "GET /communities": () => reply(200, { items: [], nextCursor: null }),
    "POST /auth/login": () => reply(200, { status: "signed_in", ...meOf("bob"), ...tokensOf("bob") }),
    "POST /auth/logout": () => reply(204),
  };
  mockNetwork.mockReset();
  mockNetwork.mockImplementation(async (url: string, init: Init) => {
    const key = `${init.method} ${url.split("/api/v1")[1].split("?")[0]}`;
    if (!routes[key]) throw new Error(`No route for ${key}`);
    return routes[key](init);
  });
});

describe("a saved session that can't be read", () => {
  it("opens signed in when a read fails only for a moment", async () => {
    phone.getItemAsync.mockImplementation((key) =>
      key === SESSION && readsOfSession() < 3 ? Promise.reject(new Error("keystore error")) : works.getItemAsync(key)
    );
    await launch();
    expect(home()).toHaveTextContent("signed-in|ada|");
    expect(readsOfSession()).toBe(3);
  });

  it.each([
    ["keeps failing", undefined, 2_000, 4],
    ["never answers", hangs, STORAGE_TIMEOUT_MS + 100, 1],
  ])("hides the splash, says so and keeps the session when the read %s", async (_name, failure, wait, reads) => {
    breaks("getItemAsync", failure);
    await launch(wait);
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
    expect(readsOfSession()).toBe(reads);
    expect(storage.has(SESSION)).toBe(true);
    expect(mockNetwork).not.toHaveBeenCalled();
  });

  it("Try again stops when it fails again, and signs in once storage works", async () => {
    breaks("getItemAsync");
    await launch();
    await press("Try again", 2_000);
    expect(screen.getByRole("button", { name: "Try again" })).not.toBeDisabled();
    repair();
    await press("Try again");
    expect(home()).toHaveTextContent("signed-in|ada|");
  });

  it("Try again finishes a sign-out that the app was closed in", async () => {
    storage.set(PENDING, JSON.stringify(["refresh-ada"]));
    routes["POST /auth/logout"] = () => reply(500, {});
    breaks("getItemAsync");
    await launch();
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    repair();
    await press("Try again");
    expect(home()).toHaveTextContent("signed-out||");
    expect(calls("GET /me")).toEqual([]);
    expect(storage.has(SESSION)).toBe(false);
  });

  it.each([
    ["works", () => {}],
    ["fails", () => breaks("deleteItemAsync")],
    ["never answers", () => breaks("deleteItemAsync", hangs)],
  ])("Sign out opens the app as a guest, with a notice, when deleting %s", async (_name, setUp) => {
    breaks("getItemAsync");
    setUp();
    await launch();
    await press("Sign out", STORAGE_TIMEOUT_MS + 100);
    expect(home()).toHaveTextContent(/^signed-out\|\|/);
    expect(home()).toHaveTextContent(LEFT_OPEN);
    await act(async () => void (await api.communities.list()));
    expect(calls("GET /communities")[0][1].headers.authorization).toBeUndefined();
  });

  it("Sign out works, with the notice, while Try again is still running", async () => {
    breaks("getItemAsync");
    await launch();
    const [retry, out] = ["Try again", "Sign out"].map((name) => screen.getByRole("button", { name }));
    await act(async () => {
      const pressed = [fireEvent.press(retry), fireEvent.press(out)];
      await jest.advanceTimersByTimeAsync(2_000);
      await Promise.all(pressed);
    });
    expect(home()).toHaveTextContent(/^signed-out\|\|/);
    expect(home()).toHaveTextContent(LEFT_OPEN);
  });

  it("Sign out ends the server session, without the notice, when the token can be read after all", async () => {
    breaks("getItemAsync");
    await launch();
    repair();
    await press("Sign out");
    expect(home()).toHaveTextContent("signed-out||");
    expect(calls("POST /auth/logout")).toHaveLength(1);
  });
});

describe("a session that can't be saved", () => {
  it("still logs in, says it may not last, and doesn't bring the last account back", async () => {
    await launch();
    breaks("setItemAsync");
    await act(async () => void (await session.signIn("bob", "pw")));
    await flush();
    expect(home()).toHaveTextContent(/^signed-in\|bob\|/);
    expect(home()).toHaveTextContent(NOT_SAVED);
    expect(storage.has(SESSION)).toBe(false);
  });

  it("goes on with the refreshed token, and drops the notice once saving works", async () => {
    storage.set(SESSION, JSON.stringify(tokensOf("ada", -1)));
    const used: string[] = [];
    routes["POST /auth/refresh"] = ({ body }) => {
      used.push(JSON.parse(body!).refreshToken);
      return reply(200, { ...tokensOf(`ada-${used.length}`, used.length === 1 ? -1 : 15), onboarding });
    };
    breaks("setItemAsync");
    await launch();
    expect(home()).toHaveTextContent(/^signed-in\|ada\|/);
    expect(home()).toHaveTextContent(NOT_SAVED);

    repair();
    await act(() => session.reload());
    expect(used).toEqual(["refresh-ada", "refresh-ada-1"]);
    expect(home()).toHaveTextContent("signed-in|ada|");
    expect(storage.get(SESSION)).toContain("refresh-ada-2");
  });
});

describe("fonts", () => {
  it("opens the app when one can't be loaded", async () => {
    mockLoadFonts = async () => Promise.reject(new Error("font missing"));
    await launch();
    expect(home()).toHaveTextContent("signed-in|ada|");
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
  });

  it("waits while they load", async () => {
    mockLoadFonts = hangs;
    await launch();
    expect(screen.queryByTestId("home")).toBeNull();
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  });
});
