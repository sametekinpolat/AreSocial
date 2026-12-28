import { Text } from "react-native";
// Before the router's test library, which would replace the mock in setup.ts.
import "react-native-reanimated";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router, Slot, Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import type { MobileSignedIn } from "@aresocial/shared/api";
import RootLayout from "@/app/_layout";
import SearchScreen from "@/app/(app)/search";
import Offline from "@/app/offline";
import { SearchOverlay } from "@/components/search/search-overlay";
import { finishForgetting, forgetRecentSearches } from "@/lib/recent-searches";
import { secureTokens } from "@/lib/secure-tokens";
import { useSession } from "@/providers/session";

/** What the next person on this phone sees (#430): the app's own layout, session and API client, on a fake network. */

type Init = { method: string; headers: Record<string, string>; body?: string };
const mockNetwork = jest.fn();
jest.mock("../global.css", () => ({}));
jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), loadAsync: async () => {} }));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(async () => true), hideAsync: jest.fn(async () => {}) }));
jest.mock("@/lib/push", () => ({ stopPushes: jest.fn(async () => {}) }));
jest.mock("@/providers/realtime", () => ({ RealtimeProvider: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("@/lib/api", () => {
  globalThis.fetch = ((...args: unknown[]) => mockNetwork(...args)) as never;
  return jest.requireActual("@/lib/api");
});

const RECENT = "aresocial.recent-searches";
const phone = jest.requireMock("expo-secure-store") as {
  deleteItemAsync: jest.Mock<Promise<void>, [string]>;
  __store: Map<string, string>;
};
const storage = phone.__store;
const deletes = phone.deleteItemAsync.getMockImplementation()!;
/** From now on the phone answers like this when the list is deleted. */
const deletingTheList = (answer: () => Promise<void>) =>
  phone.deleteItemAsync.mockImplementation((key) => (key === RECENT ? answer() : deletes(key)));
const saved = () => JSON.parse(storage.get(RECENT) ?? "[]") as string[];

const tokensOf = (name: string, minutes = 15) => ({
  accessToken: `access-${name}`,
  accessTokenExpiresAt: new Date(Date.now() + minutes * 60_000).toISOString(),
  refreshToken: `refresh-${name}`,
});
const onboarding = { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false };
const meOf = (name: string) => ({ user: { id: name, username: name, name: null, email: null, image: null }, onboarding, deletion: null });
const reply = (status: number, body?: unknown) => ({ status, ok: status < 400, json: async () => body });
const refused = () => reply(401, { error: { code: "UNAUTHORIZED", message: "Session ended." } });
let routes: Record<string, (init: Init) => unknown>;

let session: ReturnType<typeof useSession>;
function Home() {
  session = useSession();
  return <Text testID="home">{`${session.status}|${session.user?.username ?? ""}`}</Text>;
}
const AppLayout = () => <Stack />;
const Panel = () => <SearchOverlay open onClose={() => router.back()} />;
const Front = () => <Text>In front</Text>;

async function launch(state: string) {
  await renderRouter({
    _layout: RootLayout,
    "(app)/_layout": AppLayout,
    "(app)/index": Home,
    "(app)/search": SearchScreen,
    "(app)/panel": Panel,
    "(app)/front": Front,
    "(auth)/_layout": () => <Slot />,
    "(auth)/login": () => <Text>Log in</Text>,
    offline: Offline,
  });
  await waitFor(() => expect(screen.getByTestId("home", { includeHiddenElements: true })).toHaveTextContent(state));
}
const go = (action: () => void) => act(async () => action());
const logIn = (name: string) => act(async () => void (await session.signIn(name, "pw")));
const searchFor = async (q: string) => {
  await fireEvent.changeText(screen.getByLabelText("Search"), q);
  await fireEvent(screen.getByLabelText("Search"), "submitEditing");
};

beforeEach(async () => {
  phone.deleteItemAsync.mockImplementation(deletes);
  await finishForgetting();
  await secureTokens.clear();
  storage.clear();
  storage.set(RECENT, JSON.stringify(["exam anxiety", "maya"]));
  routes = {
    "GET /me": ({ headers }) => reply(200, meOf(headers.authorization.replace("Bearer access-", ""))),
    "GET /search": () =>
      reply(200, { query: "", sort: "relevance", counts: { posts: 0, comments: 0, communities: 0, users: 0 }, community: null, operators: [], type: "posts", items: [], total: 0, page: 1, pageCount: 1 }),
    "POST /auth/login": ({ body }) => {
      const name = JSON.parse(body!).identifier;
      return reply(200, { status: "signed_in", ...meOf(name), ...tokensOf(name) });
    },
    "POST /auth/logout": () => reply(204),
    "POST /auth/refresh": refused,
  };
  mockNetwork.mockReset();
  mockNetwork.mockImplementation(async (url: string, init: Init) => {
    const route = routes[`${init.method} ${url.split("/api/v1")[1].split("?")[0]}`];
    return route ? route(init) : reply(404, { error: { code: "NOT_FOUND", message: "Not found." } });
  });
});

describe("recent searches are deleted", () => {
  const signedIn = async () => {
    await secureTokens.set(tokensOf("ada"));
    await launch("signed-in|ada");
  };

  it("after signing out", async () => {
    await signedIn();
    expect(saved()).toHaveLength(2);
    await act(() => session.signOut());
    await waitFor(() => expect(storage.has(RECENT)).toBe(false));
  });

  it("when the app forgets the session", async () => {
    await signedIn();
    await act(() => session.forget("Scheduled."));
    await waitFor(() => expect(storage.has(RECENT)).toBe(false));
  });

  it("when the server ends the session", async () => {
    await signedIn();
    await secureTokens.set(tokensOf("ada", -1));
    await act(() => session.reload());
    expect(session.status).toBe("signed-out");
    await waitFor(() => expect(storage.has(RECENT)).toBe(false));
  });

  it("when the session ended while the app was closed", async () => {
    await secureTokens.set(tokensOf("ada", -1));
    await launch("signed-out|");
    await waitFor(() => expect(storage.has(RECENT)).toBe(false));
  });

  it("when the account is refused at launch", async () => {
    routes["GET /me"] = refused;
    await secureTokens.set(tokensOf("ada"));
    await launch("signed-out|");
    await waitFor(() => expect(storage.has(RECENT)).toBe(false));
  });

  it("when signing out offline, before the account loaded", async () => {
    routes["GET /me"] = () => Promise.reject(new TypeError("offline"));
    await secureTokens.set(tokensOf("ada"));
    await renderRouter({ _layout: RootLayout, "(app)/_layout": AppLayout, "(app)/index": Home, offline: Offline });
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(storage.has(RECENT)).toBe(false));
  });

  it("when a sign-up link signs in another account", async () => {
    await signedIn();
    await secureTokens.set(tokensOf("bob"));
    await act(() => session.adoptSignIn({ ...meOf("bob"), ...tokensOf("bob") } as unknown as MobileSignedIn));
    expect(session.user?.id).toBe("bob");
    await waitFor(() => expect(storage.has(RECENT)).toBe(false));
  });
});

it("a guest's recent searches stay after opening the app and after signing in", async () => {
  await launch("signed-out|");
  await logIn("ada");
  expect(session.user?.id).toBe("ada");
  await go(() => router.push("/panel"));
  expect(await screen.findByRole("button", { name: "Search for maya" })).toBeOnTheScreen();
  expect(saved()).toEqual(["exam anxiety", "maya"]);
});

it("signing out keeps the theme and the remembered device", async () => {
  await secureTokens.set(tokensOf("ada"));
  storage.set("aresocial.theme", "dark");
  storage.set("aresocial.trusted-device", "token");
  await launch("signed-in|ada");
  await act(() => session.signOut());
  await waitFor(() => expect(storage.has(RECENT)).toBe(false));
  expect(storage.get("aresocial.theme")).toBe("dark");
  expect(storage.get("aresocial.trusted-device")).toBe("token");
});

describe("search screens that stay open at sign-out", () => {
  beforeEach(async () => {
    await secureTokens.set(tokensOf("ada"));
    await launch("signed-in|ada");
  });

  it("an open panel shows no old searches", async () => {
    await go(() => router.push("/panel"));
    expect(await screen.findByRole("button", { name: "Search for maya" })).toBeOnTheScreen();
    await act(() => session.signOut());
    await waitFor(() => expect(screen.queryByRole("button", { name: "Search for maya" })).toBeNull());
  });

  it("results behind another screen are emptied, and a new search doesn't bring the old ones back", async () => {
    await go(() => router.push("/search?q=exam anxiety"));
    expect(await screen.findByDisplayValue("exam anxiety")).toBeOnTheScreen();
    await go(() => router.push("/front"));
    await act(() => session.signOut());
    // The screen in front is left alone.
    expect(screen.getByText("In front")).toBeOnTheScreen();
    await go(() => router.back());
    await waitFor(() => expect(screen.getByLabelText("Search")).toHaveProp("value", ""));
    expect(screen.queryByText(/exam anxiety/)).toBeNull();

    await searchFor("club fair");
    await waitFor(() => expect(saved()).toEqual(["club fair"]));
  });
});

describe("a phone that doesn't delete the list", () => {
  beforeEach(async () => {
    await secureTokens.set(tokensOf("ada"));
    await launch("signed-in|ada");
  });

  it("still signs out, hides the list, and deletes it later", async () => {
    deletingTheList(async () => Promise.reject(new Error("keystore error")));
    await act(() => session.signOut());
    expect(session.status).toBe("signed-out");
    await go(() => router.push("/panel"));
    await act(async () => {});
    expect(storage.has(RECENT)).toBe(true);
    expect(screen.queryByRole("button", { name: "Search for maya" })).toBeNull();

    deletingTheList(() => deletes(RECENT));
    await act(() => finishForgetting());
    expect(storage.has(RECENT)).toBe(false);
  });

  it("signs out at once while the delete hangs", async () => {
    let answer!: () => void;
    deletingTheList(() => new Promise<void>((resolve) => (answer = resolve)).then(() => deletes(RECENT)));
    await act(() => session.signOut());
    expect(session.status).toBe("signed-out");
    // Two deletes wait in line: one from the start of the sign-out, one from its end.
    deletingTheList(() => deletes(RECENT));
    await act(async () => answer());
    await act(() => forgetRecentSearches());
    expect(storage.has(RECENT)).toBe(false);
  });
});
