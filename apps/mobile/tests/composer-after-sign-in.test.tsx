import { act, fireEvent, screen } from "@testing-library/react-native";
import { Stack, router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { Text } from "react-native";
import RootLayout from "@/app/_layout";
import { useComposerAfterSignIn, useCreatePost } from "@/components/layout/nav-items";
import { api } from "@/lib/api";
import { secureTokens } from "@/lib/secure-tokens";
import { useSession } from "@/providers/session";

/** "Create post" as a guest opens the composer after login (#485), with the app's own root navigator. */

jest.mock("../global.css", () => ({}));
jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), useFonts: () => [true, null] }));
jest.mock("@/lib/push", () => ({ stopPushes: jest.fn(async () => {}) }));
jest.mock("@/providers/realtime", () => ({ RealtimeProvider: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("@/lib/api", () => ({
  api: { me: { get: jest.fn() }, auth: { login: jest.fn(), signOut: jest.fn(), endSession: jest.fn(async () => true) } },
  onSignedOut: () => () => {},
}));

const TOKENS = { accessToken: "a", accessTokenExpiresAt: "2099-01-01T00:00:00.000Z", refreshToken: "r" };

let session: ReturnType<typeof useSession>;
function AppLayout() {
  session = useSession();
  useComposerAfterSignIn();
  return <Stack />;
}
const Empty = () => null;
function Community() {
  return <Text onPress={useCreatePost()}>Create post</Text>;
}
beforeEach(() => secureTokens.clear());
const flush = (ms = 50) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

async function openLoginFromCreatePost() {
  const app = await renderRouter(
    {
      _layout: RootLayout,
      "(app)/_layout": AppLayout,
      "(app)/communities/[name]": Community,
      "(app)/compose": Empty,
      "(auth)/_layout": () => <Stack />,
      "(auth)/login": Empty,
    },
    { initialUrl: "/communities/chess" }
  );
  await flush();
  await fireEvent.press(screen.getByText("Create post"));
  await flush();
  expect(app.getPathname()).toBe("/login");
  return app;
}

async function signIn() {
  const user = { id: "u1", username: "ada", name: null, email: null, image: null };
  const onboarding = { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false };
  jest.mocked(api.me.get).mockResolvedValue({ user, onboarding, deletion: null } as never);
  jest.mocked(api.auth.login).mockResolvedValue({ status: "signed_in", user, onboarding, ...TOKENS });
  // The real client stores the session it gets.
  await secureTokens.set(TOKENS);
  await act(async () => void (await session.signIn("ada", "password")));
  await flush();
}

it("opens the composer for the same community, over the page they were on", async () => {
  const app = await openLoginFromCreatePost();
  await signIn();
  expect(app.getPathname()).toBe("/compose");
  expect(app.getSearchParams()).toMatchObject({ community: "chess" });
  await act(async () => router.back());
  await flush();
  expect(app.getPathname()).toBe("/communities/chess");
});

it("forgets it when they leave the login screen", async () => {
  const app = await openLoginFromCreatePost();
  await act(async () => router.back());
  await flush();
  await act(async () => router.push("/login"));
  await flush();
  await signIn();
  expect(app.getPathname()).toBe("/communities/chess");
});
