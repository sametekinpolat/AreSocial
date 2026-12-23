import { AppState, Text } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { MySettingsResponse } from "@aresocial/shared/api";
import { signedOutMessage } from "@aresocial/shared/sessions";
import ChooseUsername from "@/app/(onboarding)/choose-username";
import AccountDeletionScreen from "@/app/account-deletion";
import Offline from "@/app/offline";
import { ProfileSection } from "@/components/settings/profile-section";
import { useEmailActions, useMySettings, useSaveProfileImages } from "@/hooks/use-settings";
import { createQueryClient } from "@/lib/query-client";
import { secureTokens } from "@/lib/secure-tokens";
import { uploader } from "@/lib/uploads";
import { SessionProvider, useSession } from "@/providers/session";
import { TestProviders } from "./providers";

/** A failed read of the account (#375), and why someone was signed out (#371): the real API client against a fake network. */

type Init = { method: string; headers: Record<string, string>; body?: string };
const mockNetwork = jest.fn();
jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn() },
  useNavigation: () => ({ getParent: () => undefined }),
}));
jest.mock("@/lib/push", () => ({ stopPushes: jest.fn(async () => {}) }));
jest.mock("@/lib/uploads", () => ({ uploader: { upload: jest.fn() }, pickProfileImage: jest.fn() }));
jest.mock("@/hooks/use-app-config", () => ({
  useUploadSwitches: () => ({ switches: jest.requireActual("@aresocial/shared/upload-switches").DEFAULT_UPLOAD_SWITCHES, refresh: jest.fn() }),
}));
jest.mock("@/lib/api", () => {
  globalThis.fetch = ((...args: unknown[]) => mockNetwork(...args)) as never;
  return jest.requireActual("@/lib/api");
});
const secureStore = jest.requireMock("expo-secure-store") as { __store: Map<string, string>; deleteItemAsync: jest.Mock };

const tokensOf = (name: string, minutes = 15) => ({
  accessToken: `access-${name}`,
  accessTokenExpiresAt: new Date(Date.now() + minutes * 60_000).toISOString(),
  refreshToken: `refresh-${name}`,
});
const onboarding = { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false };
const meOf = (name: string, user = {}) => ({
  user: { id: name, username: name, name: "Old name", email: `${name}@example.com`, image: null, ...user },
  onboarding,
  deletion: null as null | { scheduledAt: string; removesContent: boolean },
  preferences: { theme: "light" },
});
const mySettings: MySettingsResponse = {
  username: "ada",
  name: "Old name",
  email: "ada@example.com",
  emailVerified: true,
  pendingEmail: null,
  image: null,
  bannerImageUrl: null,
  createdAt: "2026-03-01T10:00:00.000Z",
  postKarma: 0,
  commentKarma: 0,
  hasPassword: true,
  theme: "light",
};

const reply = (status: number, body?: unknown) => ({ status, ok: status < 400, json: async () => body });
const noConnection = () => Promise.reject(new TypeError("offline"));
const serverError = () => reply(500, {});
const rateLimited = () => reply(429, { error: { code: "RATE_LIMITED", message: "Too many requests." } });
const REASON = "You've been signed out because your password was changed. Log in again to continue.";
const refused = () => reply(401, { error: { code: "UNAUTHORIZED", message: REASON } });
/** An answer the test gives when it wants to. */
function later() {
  let answer!: (response: unknown) => void;
  const promise = new Promise((resolve) => (answer = resolve));
  return { promise, answer };
}
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

let routes: Record<string, (init: Init) => unknown>;
const count = (key: string) => mockNetwork.mock.calls.filter(([url, init]) => `${init.method} ${String(url).split("/api/v1")[1]}` === key).length;

let session: ReturnType<typeof useSession>;
let client: QueryClient;
function Probe({ children }: { children?: React.ReactNode }) {
  session = useSession();
  const { status, user, notice } = session;
  return (
    <>
      <Text testID="session">{`${status}|${user?.username ?? ""}|${notice ?? ""}`}</Text>
      {children}
    </>
  );
}
const shown = () => screen.getByTestId("session");

/** Opens the app with a saved session, and `children` on screen once it is known. */
async function open(children?: React.ReactNode, tokens = tokensOf("ada")) {
  await secureTokens.set(tokens);
  client = createQueryClient();
  await render(
    <TestProviders client={client}>
      <SessionProvider>
        <Probe>{children}</Probe>
      </SessionProvider>
    </TestProviders>
  );
  await waitFor(() => expect(session.status).not.toBe("loading"));
}
const openSignedIn = async (children?: React.ReactNode) => {
  await open(children);
  expect(shown()).toHaveTextContent("signed-in|ada|");
};
const reload = () => act(() => session.reload());

let appState: ((state: string) => void)[];
const returnToApp = () => act(async () => appState.forEach((listener) => listener("active")));

beforeEach(async () => {
  await secureTokens.clear();
  secureStore.__store.clear();
  jest.mocked(router.replace).mockClear();
  appState = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appState.push(listener as never);
    return { remove: () => void (appState = appState.filter((l) => l !== listener)) } as never;
  });
  routes = {
    "GET /me": ({ headers }) => reply(200, meOf(headers.authorization.replace("Bearer access-", ""))),
    "GET /me/settings": () => reply(200, mySettings),
    "POST /auth/refresh": refused,
    "POST /auth/logout": () => reply(204),
  };
  mockNetwork.mockReset();
  mockNetwork.mockImplementation(async (url: string, init: Init) => {
    const key = `${init.method} ${url.split("/api/v1")[1]}`;
    if (!routes[key]) throw new Error(`No route for ${key}`);
    return routes[key](init);
  });
});
afterEach(async () => {
  await settle();
  jest.restoreAllMocks();
});

describe("a failed refresh of the account (#375)", () => {
  it.each([
    ["no connection", noConnection],
    ["a server error", serverError],
    ["a rate limit", rateLimited],
  ])("keeps a signed-in user signed in: %s", async (_name, failure) => {
    await openSignedIn();
    routes["GET /me"] = failure;
    await reload();
    expect(count("GET /me")).toBe(2);
    expect(shown()).toHaveTextContent("signed-in|ada|");
    expect(session.user?.name).toBe("Old name");
  });

  it("shows the offline screen when it fails right after logging in, and Try again finishes the sign-in", async () => {
    routes["POST /auth/login"] = () => reply(200, { status: "signed_in", ...meOf("ada"), ...tokensOf("ada") });
    await open();
    await act(() => session.signOut());
    routes["GET /me"] = serverError;
    await act(async () => void (await session.signIn("ada", "pw")));
    expect(shown()).toHaveTextContent("offline||");
    expect(session.offlineReason).toBe("server");

    routes["GET /me"] = () => reply(200, meOf("ada"));
    await reload();
    expect(shown()).toHaveTextContent("signed-in|ada|");
  });

  it("keeps nothing of the last account when a sign-up link signs in another one", async () => {
    await openSignedIn();
    client.setQueryData(["inbox"], "ada's messages");
    routes["GET /me"] = noConnection;
    await secureTokens.set(tokensOf("bob"));
    await act(() => session.adoptSignIn({ status: "signed_in", ...meOf("bob"), ...tokensOf("bob") } as never));
    expect(shown()).toHaveTextContent("offline||");
    expect(client.getQueryData(["inbox"])).toBeUndefined();
  });

  it("an older answer never undoes a newer save", async () => {
    await openSignedIn();
    const slow = later();
    routes["GET /me"] = () => slow.promise;
    await act(async () => void session.reload());
    await act(async () => session.updateAccount({ user: { name: "New name" } }));
    routes["GET /me"] = noConnection;
    await reload();
    await act(async () => slow.answer(reply(200, meOf("ada"))));
    expect(session.user?.name).toBe("New name");
  });

  it("signs out when the server ended the session", async () => {
    await openSignedIn();
    routes["GET /me"] = refused;
    await reload();
    expect(shown()).toHaveTextContent(`signed-out||${REASON}`);
  });

  it("signs out, with the reason, even when the phone can't delete the tokens", async () => {
    await openSignedIn();
    routes["GET /me"] = refused;
    secureStore.deleteItemAsync.mockRejectedValueOnce(new Error("keychain locked"));
    await reload();
    expect(shown()).toHaveTextContent(`signed-out||${REASON}`);
  });
});

describe("why you were signed out (#371)", () => {
  it.each([
    ["an expired access token", -1],
    ["a valid access token", 15],
  ])("shows at launch: %s", async (_name, minutes) => {
    routes["GET /me"] = refused;
    await open(null, tokensOf("ada", minutes));
    await waitFor(() => expect(shown()).toHaveTextContent(`signed-out||${REASON}`));
  });

  it("shows after Try again on the offline screen", async () => {
    routes["GET /me"] = noConnection;
    await open(<Offline />);
    expect(shown()).toHaveTextContent("offline||");
    routes["GET /me"] = refused;
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(shown()).toHaveTextContent(`signed-out||${REASON}`));
  });

  it("shows the general message when the token refresh works but the account is refused", async () => {
    routes["GET /me"] = refused;
    routes["POST /auth/refresh"] = () => reply(200, tokensOf("ada"));
    await open();
    await waitFor(() => expect(shown()).toHaveTextContent(`signed-out||${signedOutMessage()}`));
  });

  it("says nothing after signing out yourself, and nothing is left after logging in", async () => {
    routes["GET /me"] = refused;
    await open();
    await waitFor(() => expect(shown()).toHaveTextContent(`signed-out||${REASON}`));
    routes["GET /me"] = () => reply(200, meOf("ada"));
    routes["POST /auth/login"] = () => reply(200, { status: "signed_in", ...meOf("ada"), ...tokensOf("ada") });
    await act(async () => void (await session.signIn("ada", "pw")));
    expect(session.notice).toBeNull();
    await act(() => session.signOut());
    expect(session.status).toBe("signed-out");
    expect(session.notice).toBeNull();
  });
});

describe("a saved change shows at once, while the refresh fails or hangs", () => {
  const Settings = () => {
    const { data } = useMySettings();
    return data ? <ProfileSection settings={data} /> : null;
  };

  it.each([
    ["fails", noConnection],
    ["hangs", () => new Promise(() => {})],
  ])("display name, when the refresh %s", async (_name, failure) => {
    routes["PATCH /me/profile"] = () => reply(200, { user: { id: "ada", username: "ada", name: "New name" } });
    await openSignedIn(<Settings />);
    const input = await screen.findByLabelText("Display name");
    client.setQueryData(["profile", "ada"], { user: { name: "Old name", image: null } });
    routes["GET /me"] = failure;
    routes["GET /me/settings"] = failure;
    routes["GET /users/ada"] = failure;
    await fireEvent.changeText(input, "New name");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Profile saved")).toBeOnTheScreen();
    expect(session.user?.name).toBe("New name");
    expect(client.getQueryData(["profile", "ada"])).toMatchObject({ user: { name: "New name" } });
    // Settings knows the new name too, so there is nothing left to save.
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(shown()).toHaveTextContent("signed-in|ada|");
  });

  it("photo and banner", async () => {
    let save!: ReturnType<typeof useSaveProfileImages>;
    const Images = () => {
      save = useSaveProfileImages(() => {});
      return <Settings />;
    };
    jest.mocked(uploader.upload).mockResolvedValue({ mediaId: "m1", url: null } as never);
    routes["PUT /me/images"] = () => reply(200, { image: "https://media.test/a.webp", bannerImageUrl: "https://media.test/b.webp", message: "Saved" });
    await openSignedIn(<Images />);
    await screen.findByLabelText("Display name");
    routes["GET /me"] = serverError;
    routes["GET /me/settings"] = serverError;
    const file = { uri: "file:///a.jpg", name: "a.jpg", type: "image/jpeg", size: 1 };
    await act(async () => void (await save.mutateAsync({ avatar: file, banner: null })));

    expect(session.user?.image).toBe("https://media.test/a.webp");
    expect(session.user).not.toHaveProperty("bannerImageUrl");
    expect(client.getQueryData(["me", "settings"])).toMatchObject({ image: "https://media.test/a.webp", bannerImageUrl: "https://media.test/b.webp" });
    expect(session.status).toBe("signed-in");
  });

  it("university email", async () => {
    let actions!: ReturnType<typeof useEmailActions>;
    const Emails = () => {
      actions = useEmailActions();
      return null;
    };
    routes["POST /me/email/use-university"] = () => reply(200, { email: "ada@uni.edu.tr" });
    await openSignedIn(<Emails />);
    routes["GET /me"] = noConnection;
    await act(async () => void (await actions.useUniversity.mutateAsync()));
    expect(session.user?.email).toBe("ada@uni.edu.tr");
    expect(session.status).toBe("signed-in");
  });

  it("username", async () => {
    routes["GET /me"] = () => reply(200, { ...meOf("ada"), onboarding: { ...onboarding, complete: false, mustChooseUsername: true } });
    routes["GET /auth/username-available?username=ada_new"] = () => reply(200, { status: "available" });
    routes["POST /me/username"] = () => reply(200, { onboarding, username: "ada_new" });
    await openSignedIn(<ChooseUsername />);
    routes["GET /me"] = noConnection;
    await fireEvent.changeText(screen.getByLabelText("Username"), "ada_new");
    await fireEvent.press(screen.getByRole("button", { name: "Save username" }));
    await waitFor(() => expect(shown()).toHaveTextContent("signed-in|ada_new|"));
    expect(session.onboarding?.complete).toBe(true);
  });

  it("cancelled deletion", async () => {
    routes["GET /me"] = () => reply(200, { ...meOf("ada"), deletion: { scheduledAt: "2027-01-14T10:00:00.000Z", removesContent: true } });
    routes["DELETE /me/deletion"] = () => reply(204);
    await openSignedIn(<AccountDeletionScreen />);
    routes["GET /me"] = noConnection;
    await fireEvent.press(screen.getByRole("button", { name: "Cancel deletion" }));
    expect(await screen.findByText("Deletion cancelled. Welcome back!")).toBeOnTheScreen();
    expect(session.deletion).toBeNull();
    expect(session.status).toBe("signed-in");
  });
});

describe("the offline screen", () => {
  it.each([
    ["no connection", noConnection, "Can't reach AreSocial"],
    ["a server error", serverError, "Something went wrong on our side"],
    ["a rate limit", rateLimited, "Something went wrong on our side"],
  ])("says what is wrong: %s", async (_name, failure, title) => {
    routes["GET /me"] = failure;
    await open(<Offline />);
    expect(shown()).toHaveTextContent("offline||");
    expect(screen.getByText(title)).toBeOnTheScreen();
  });

  it("checks again on return to the app, one check at a time", async () => {
    routes["GET /me"] = noConnection;
    await open(<Offline />);
    const before = count("GET /me");
    const slow = later();
    routes["GET /me"] = () => slow.promise;
    await returnToApp();
    await returnToApp();
    expect(count("GET /me")).toBe(before + 1);
    await act(async () => slow.answer(reply(200, meOf("ada"))));
    await waitFor(() => expect(shown()).toHaveTextContent("signed-in|ada|"));
  });
});
