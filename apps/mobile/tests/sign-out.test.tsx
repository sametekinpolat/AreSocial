import { AppState, Text } from "react-native";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClientProvider, useMutation } from "@tanstack/react-query";
import { ToastProvider, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { pendingSignOuts, SIGN_OUT_RETRY_MS } from "@/lib/pending-sign-outs";
import { stopPushes } from "@/lib/push";
import { createQueryClient } from "@/lib/query-client";
import { secureTokens } from "@/lib/secure-tokens";
import { SessionProvider, useSession } from "@/providers/session";
import { ThemeProvider } from "@/theme/theme-provider";

/** Signing out on a bad connection (#372), with the real API client against a fake network. */

type Init = { method: string; headers: Record<string, string>; body?: string };
const mockNetwork = jest.fn();
jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("@/lib/push", () => ({ stopPushes: jest.fn(async () => {}) }));
jest.mock("@/lib/api", () => {
  globalThis.fetch = ((...args: unknown[]) => mockNetwork(...args)) as never;
  return jest.requireActual("@/lib/api");
});

const storage = (jest.requireMock("expo-secure-store") as { __store: Map<string, string> }).__store;
const SESSION = "aresocial.session";
const PENDING = "aresocial.pending-sign-outs";
const pending = () => JSON.parse(storage.get(PENDING) ?? "[]") as string[];

const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
const tokensOf = (name: string, minutes = 15) => ({
  accessToken: `access-${name}`,
  accessTokenExpiresAt: inMinutes(minutes),
  refreshToken: `refresh-${name}`,
});
const onboarding = { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false };
const meOf = (name: string) => ({ user: { id: name, username: name, name: null, email: `${name}@example.com`, image: null }, onboarding });

const reply = (status: number, body?: unknown) => ({ status, ok: status < 400, json: async () => body });
const refused = () => reply(401, { error: { code: "UNAUTHORIZED", message: "Session ended." } });
const offline = async () => Promise.reject(new TypeError("offline"));
/** No answer for as long as the test runs. */
let hangUp: (() => void)[] = [];
const hanging = () => new Promise<never>((_, reject) => hangUp.push(() => reject(new TypeError("closed"))));
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
/** An answer the test gives when it wants to. */
function later() {
  let answer!: (response: ReturnType<typeof reply>) => void;
  const promise = new Promise<ReturnType<typeof reply>>((resolve) => (answer = resolve));
  return { promise, answer };
}

let routes: Record<string, (init: Init) => unknown>;
const calls = (key: string) =>
  mockNetwork.mock.calls
    .map(([url, init]) => ({ key: `${init.method} ${String(url).split("/api/v1")[1]}`, auth: init.headers.authorization, body: init.body && JSON.parse(init.body) }))
    .filter((call) => call.key === key);

let session: ReturnType<typeof useSession>;
let rename: (name: string) => void;
let rolledBack: jest.Mock;
function Probe() {
  session = useSession();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: (name: string) => api.me.updateProfile({ name }),
    onSuccess: () => toast("Profile saved"),
    onError: (error) => {
      rolledBack();
      toast(errorMessage(error));
    },
  });
  rename = (name) => mutation.mutate(name, { onError: (error) => toast(errorMessage(error)) });
  return <Text testID="status">{`${session.status}|${session.user?.username ?? ""}|${session.notice ?? ""}`}</Text>;
}
const mount = () =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ThemeProvider>
        <SessionProvider>
          <ToastProvider>
            <Probe />
          </ToastProvider>
        </SessionProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
const status = () => screen.getByTestId("status");
const showsSignedIn = (name: string) => waitFor(() => expect(status()).toHaveTextContent(`signed-in|${name}|`));

async function openAs(name: string, minutes = 15) {
  await secureTokens.set(tokensOf(name, minutes));
  const view = await mount();
  await showsSignedIn(name);
  return view;
}
const logIn = (name: string) => act(async () => void (await session.signIn(name, "pw")));

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

let appState: ((state: string) => void)[];

beforeEach(async () => {
  await secureTokens.clear();
  storage.clear();
  rolledBack = jest.fn();
  appState = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appState.push(listener as never);
    return { remove: () => void (appState = appState.filter((l) => l !== listener)) } as never;
  });
  jest.mocked(stopPushes).mockClear();
  routes = {
    "GET /me": ({ headers }) => reply(200, meOf(headers.authorization.replace("Bearer access-", ""))),
    "POST /auth/login": ({ body }) => {
      const name = JSON.parse(body!).identifier;
      return reply(200, { status: "signed_in", ...meOf(name), ...tokensOf(name) });
    },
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
  hangUp.forEach((end) => end());
  hangUp = [];
  await settle();
  jest.restoreAllMocks();
});

describe("signing out", () => {
  it("ends the server session and keeps nothing on the phone", async () => {
    await openAs("ada");
    await act(() => session.signOut());
    expect(status()).toHaveTextContent("signed-out||");
    await waitFor(() => expect(pending()).toEqual([]));
    expect(calls("POST /auth/logout").map((c) => c.body)).toEqual([{ refreshToken: "refresh-ada" }]);
    expect(storage.has(SESSION)).toBe(false);
    expect(stopPushes).toHaveBeenCalledTimes(1);
  });

  it("is immediate while the connection hangs", async () => {
    routes["POST /auth/logout"] = hanging;
    await openAs("ada");
    await act(() => session.signOut());
    expect(status()).toHaveTextContent("signed-out||");
    expect(await secureTokens.get()).toBeNull();
    expect(storage.has(SESSION)).toBe(false);
    expect(pending()).toEqual(["refresh-ada"]);
  });

  it("offline, ends the server session after a restart", async () => {
    routes["POST /auth/logout"] = offline;
    const view = await openAs("ada");
    await act(() => session.signOut());
    expect(status()).toHaveTextContent("signed-out||");
    await waitFor(() => expect(calls("POST /auth/logout")).toHaveLength(1));
    expect(pending()).toEqual(["refresh-ada"]);

    await view.unmount();
    routes["POST /auth/logout"] = () => reply(204);
    await mount();
    await waitFor(() => expect(pending()).toEqual([]));
    expect(status()).toHaveTextContent("signed-out||");
    expect(calls("POST /auth/logout")).toHaveLength(2);
  });

  it("tries again on return to the app, until the API itself answers", async () => {
    // A Wi-Fi login page, a busy server, then the real answer.
    const answers = [reply(200, {}), reply(429, {}), reply(500, {}), reply(204)];
    routes["POST /auth/logout"] = () => answers.shift();
    await openAs("ada");
    await act(() => session.signOut());
    for (let tries = 1; tries < 4; tries++) {
      await settle();
      expect(calls("POST /auth/logout")).toHaveLength(tries);
      expect(pending()).toEqual(["refresh-ada"]);
      await act(async () => appState.forEach((tell) => tell("active")));
    }
    await waitFor(() => expect(pending()).toEqual([]));
  });

  it("tries again every minute while the app is open", async () => {
    const every = jest.spyOn(globalThis, "setInterval");
    routes["POST /auth/logout"] = offline;
    await openAs("ada");
    const retry = every.mock.calls.find(([, ms]) => ms === SIGN_OUT_RETRY_MS)![0] as () => void;
    await act(() => session.signOut());
    await act(() => pendingSignOuts.finish());
    routes["POST /auth/logout"] = () => reply(204);
    await act(async () => retry());
    await waitFor(() => expect(pending()).toEqual([]));
  });

  it("finishes a sign-out that the app was closed in, instead of signing in", async () => {
    await secureTokens.set(tokensOf("ada"));
    await pendingSignOuts.add("refresh-ada");
    routes["POST /auth/logout"] = offline;
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("signed-out||"));
    expect(calls("GET /me")).toEqual([]);
    expect(storage.has(SESSION)).toBe(false);
    expect(pending()).toEqual(["refresh-ada"]);
  });

  it("goes on when stopping pushes fails", async () => {
    jest.mocked(stopPushes).mockReturnValueOnce(new Promise(() => {}));
    await openAs("ada");
    await act(() => session.signOut());
    expect(status()).toHaveTextContent("signed-out||");
    await waitFor(() => expect(pending()).toEqual([]));
  });

  it("takes the same path when the app forgets the session, with its message", async () => {
    await openAs("ada");
    await act(() => session.forget("Scheduled."));
    expect(status()).toHaveTextContent("signed-out||Scheduled.");
    await waitFor(() => expect(calls("POST /auth/logout")).toHaveLength(1));
  });
});

describe("requests still running at sign-out", () => {
  it.each([
    ["succeeds", () => reply(200, { ...tokensOf("ada-new"), onboarding })],
    ["is refused", refused],
  ])("a token refresh that %s can't bring the account back", async (_name, answer) => {
    const refresh = later();
    routes["POST /auth/refresh"] = () => refresh.promise;
    routes["POST /auth/logout"] = offline;
    await openAs("ada");
    await secureTokens.set(tokensOf("ada", 0.5));
    const late = api.me.get().catch(() => "failed");
    await waitFor(() => expect(calls("POST /auth/refresh")).toHaveLength(1));

    await act(() => session.signOut());
    await act(async () => refresh.answer(answer()));
    expect(await late).toBe("failed");
    expect(status()).toHaveTextContent("signed-out||");
    expect(await secureTokens.get()).toBeNull();
    expect(storage.has(SESSION)).toBe(false);
  });

  it.each([
    ["an answer", () => reply(200, meOf("ada"))],
    ["a refusal", refused],
    ["a server error", () => reply(500, {})],
  ])("a slow account reload changes nothing for the next person: %s", async (_name, answer) => {
    const reload = later();
    routes["POST /auth/refresh"] = refused;
    await openAs("ada");
    const me = routes["GET /me"];
    routes["GET /me"] = () => reload.promise;
    await act(async () => void session.reload());
    await act(() => session.signOut());
    routes["GET /me"] = me;
    await logIn("bob");
    await showsSignedIn("bob");

    await act(async () => reload.answer(answer()));
    expect(status()).toHaveTextContent("signed-in|bob|");
    expect((await secureTokens.get())?.refreshToken).toBe("refresh-bob");
  });

  it("the next person can log in at once, while a refresh and the sign-out both hang", async () => {
    routes["POST /auth/refresh"] = hanging;
    routes["POST /auth/logout"] = hanging;
    await openAs("ada");
    await secureTokens.set(tokensOf("ada", 0.5));
    void api.me.get().catch(() => {});
    await act(() => session.signOut());
    await logIn("bob");
    await showsSignedIn("bob");
    expect(calls("GET /me").at(-1)?.auth).toBe("Bearer access-bob");
    expect(pending()).toEqual(["refresh-ada"]);
  });

  it("a late failure undoes nothing and shows nothing to the next person", async () => {
    const save = later();
    routes["PATCH /me/profile"] = () => save.promise;
    await openAs("ada");
    await act(async () => rename("Ada"));
    await act(() => session.signOut());
    await logIn("bob");
    await act(async () => save.answer(refused()));
    expect(calls("PATCH /me/profile")).toHaveLength(1);
    expect(rolledBack).not.toHaveBeenCalled();
    expect(screen.queryByText(/sign in|signed out|session/i)).toBeNull();
    expect(status()).toHaveTextContent("signed-in|bob|");
  });

  it("still shows and undoes a failure of the account that is signed in", async () => {
    routes["PATCH /me/profile"] = () => reply(400, { error: { code: "INVALID", message: "That name is too long." } });
    await openAs("ada");
    await act(async () => rename("Ada"));
    expect(rolledBack).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText("That name is too long.").length).toBeGreaterThan(0);
  });
});
