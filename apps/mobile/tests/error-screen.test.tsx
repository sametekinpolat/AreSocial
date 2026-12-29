import { Text } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Stack, router, usePathname } from "expo-router";
import { Tabs } from "expo-router/tabs";
import { renderRouter } from "expo-router/testing-library";
import { useQuery } from "@tanstack/react-query";
import { themeColors } from "@aresocial/shared/design";
import * as RootLayout from "@/app/_layout";
import AuthLayout from "@/app/(auth)/_layout";
import OnboardingLayout from "@/app/(onboarding)/_layout";
import { api } from "@/lib/api";
import { secureTokens } from "@/lib/secure-tokens";

/** The app's real root layout around small screens that fail to draw (#442). */

jest.mock("../global.css", () => ({}));
jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), useFonts: () => [true, null] }));
jest.mock("@/lib/push", () => ({ stopPushes: jest.fn(async () => {}) }));
let mockProviderFails = false;
jest.mock("@/providers/realtime", () => ({
  RealtimeProvider: ({ children }: { children: React.ReactNode }) => {
    if (mockProviderFails) throw new Error("secret provider detail");
    return children;
  },
}));
jest.mock("@/lib/api", () => ({
  api: { me: { get: jest.fn() }, auth: { signOut: jest.fn(), endSession: jest.fn(async () => true) } },
  onSignedOut: () => () => {},
}));

const TITLE = "Something went wrong";
const flush = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)));
const go = async (href: string) => {
  await act(async () => router.push(href as never));
  await flush();
};
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole("button", { name }));
  await flush();
};

let failing = new Set<string>();
const loadPost = jest.fn();
const loadHome = jest.fn();

/** A screen that reads loaded data without checking it. */
function Post() {
  const { data } = useQuery({ queryKey: ["post"], queryFn: loadPost, staleTime: Infinity });
  return <Text>{data ? data.author.name : "Loading"}</Text>;
}
function Home() {
  const { data } = useQuery({ queryKey: ["home"], queryFn: loadHome, staleTime: Infinity });
  if (failing.has("home")) throw new Error("secret home detail");
  return <Text>{data ?? "Loading home"}</Text>;
}
const page = (name: string) =>
  function Page() {
    if (failing.has(name)) throw new Error(`secret ${name} detail`);
    return <Text>{`${name} screen`}</Text>;
  };
/** The frame around the screens, which can't draw while Saved is open. */
function AppLayout() {
  if (usePathname() === "/saved") throw new Error("secret frame detail");
  return <Stack />;
}

async function renderApp(initialUrl = "/") {
  const app = await renderRouter(
    {
      _layout: RootLayout as never,
      "(app)/_layout": AppLayout,
      "(app)/(tabs)/_layout": () => (
        <Tabs screenOptions={{ headerShown: false }}>
          <Tabs.Screen name="index" options={{ title: "Home tab" }} />
          <Tabs.Screen name="communities" options={{ title: "Communities tab" }} />
        </Tabs>
      ),
      "(app)/(tabs)/index": Home,
      "(app)/(tabs)/communities": page("communities"),
      "(app)/posts/[id]": Post,
      "(app)/settings": page("settings"),
      "(app)/saved": page("saved"),
      "(auth)/_layout": AuthLayout,
      "(auth)/login": page("login"),
      "(onboarding)/_layout": OnboardingLayout,
      "(onboarding)/onboarding": page("onboarding"),
    },
    { initialUrl }
  );
  await flush();
  return app;
}

async function signIn(complete = true) {
  await secureTokens.set({ accessToken: "a", accessTokenExpiresAt: "2099-01-01T00:00:00.000Z", refreshToken: "r" });
  jest.mocked(api.me.get).mockResolvedValue({
    user: { id: "u1", username: "ada", name: null, email: null, image: null },
    onboarding: { complete, mustSetPassword: false, mustChooseUsername: false, needsUsername: false },
    deletion: null,
  } as never);
}

/** Every header title on screen, open or underneath. */
const headerTitles = () => [...JSON.stringify(screen.toJSON()).matchAll(/"title":"([^"]*)"/g)].map((match) => match[1]);

beforeEach(async () => {
  jest.clearAllMocks();
  // React reports caught errors there as well.
  jest.spyOn(console, "error").mockImplementation(() => {});
  // The root layout names screens this test leaves out.
  jest.spyOn(console, "warn").mockImplementation(() => {});
  failing = new Set();
  mockProviderFails = false;
  loadHome.mockResolvedValue("Home feed");
  loadPost.mockResolvedValue({ author: { name: "Ada" } });
  await secureTokens.clear();
});
afterEach(() => {
  jest.mocked(console.error).mockRestore();
  jest.mocked(console.warn).mockRestore();
});

describe("a screen that fails", () => {
  it.each(["guest", "member"])("shows the message in its place, without the error's text (%s)", async (who) => {
    if (who === "member") await signIn();
    failing.add("settings");
    await renderApp();
    await go("/settings");
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.getByText(/^Installed: /)).toBeTruthy();
    expect(screen.queryByText(/secret/)).toBeNull();
    // Failed before it set a title.
    expect(headerTitles()).not.toContain("settings");

    await act(async () => router.back());
    await flush();
    expect(screen.getByText("Home feed")).toBeTruthy();
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it("leaves the tab bar and the other tabs working", async () => {
    failing.add("home");
    await renderApp();
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Go home" })).toBeNull();
    await fireEvent.press(screen.getByText("Communities tab"));
    await flush();
    expect(screen.getByText("communities screen")).toBeTruthy();
  });

  it("loads fresh data on Try again, and keeps what open screens use", async () => {
    loadPost.mockResolvedValueOnce({ author: null });
    await renderApp();
    await go("/posts/1");
    expect(screen.getByText(TITLE)).toBeTruthy();
    await press("Try again");
    expect(screen.getByText("Ada")).toBeTruthy();
    expect(loadPost).toHaveBeenCalledTimes(2);
    expect(loadHome).toHaveBeenCalledTimes(1);
  });

  it.each(["/settings", "/communities", "/login"])("goes home from %s", async (href) => {
    failing.add(href.slice(1));
    const app = await renderApp();
    await go(href);
    await press("Go home");
    expect(app.getPathname()).toBe("/");
    expect(screen.getByText("Home feed")).toBeTruthy();
    expect(router.canGoBack()).toBe(false);
  });

  it("goes home when a link opened the app on the failed screen", async () => {
    failing.add("settings");
    const app = await renderApp("/settings");
    await press("Go home");
    expect(app.getPathname()).toBe("/");
    expect(screen.getByText("Home feed")).toBeTruthy();
  });

  it("offers no way home during onboarding", async () => {
    await signIn(false);
    failing.add("onboarding");
    await renderApp("/onboarding");
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Go home" })).toBeNull();
    failing.clear();
    await press("Try again");
    expect(screen.getByText("onboarding screen")).toBeTruthy();
  });
});

describe("the app's frame fails", () => {
  it.each(["light", "dark"] as const)("shows a full-screen message without the app's providers (%s)", async (scheme) => {
    const store = jest.requireMock("expo-secure-store").__store as Map<string, string>;
    store.set("aresocial.theme", scheme);
    mockProviderFails = true;
    await renderApp();
    expect(screen.getByText("AreSocial couldn't load. Try again in a moment.")).toBeTruthy();
    expect(screen.queryByText(/secret/)).toBeNull();
    expect(JSON.stringify(screen.toJSON())).toContain(themeColors(scheme).danger);

    mockProviderFails = false;
    await press("Try again");
    expect(screen.getByText("Home feed")).toBeTruthy();
    store.delete("aresocial.theme");
  });

  it.each(["Try again", "Go home"])("recovers at Home when the open screen breaks it (%s)", async (button) => {
    const app = await renderApp();
    await go("/saved");
    expect(screen.getByText(TITLE)).toBeTruthy();
    await press(button);
    expect(app.getPathname()).toBe("/");
    expect(screen.getByText("Home feed")).toBeTruthy();
    expect(screen.queryByText(TITLE)).toBeNull();
  });
});
