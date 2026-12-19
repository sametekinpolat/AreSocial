import { Text } from "react-native";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiRequestError } from "@aresocial/shared/client";
import { api, onSignedOut } from "@/lib/api";
import { secureTokens } from "@/lib/secure-tokens";
import { SessionProvider, useSession } from "@/providers/session";
import { ThemeProvider, useTheme } from "@/theme/theme-provider";

jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("@/lib/api", () => {
  const listeners = new Set<(mockMessage: string) => void>();
  return {
    api: { me: { get: jest.fn() }, auth: { login: jest.fn(), logout: jest.fn() } },
    onSignedOut: (listener: (mockMessage: string) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    __signOut: (mockMessage: string) => listeners.forEach((l) => l(mockMessage)),
  };
});
const { __signOut } = jest.requireMock("@/lib/api") as { __signOut: (message: string) => void };
void onSignedOut;

const me = {
  user: { id: "u1", username: "ada", name: null, email: "ada@example.com", image: null },
  onboarding: { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false },
};
const tokens = { accessToken: "a", accessTokenExpiresAt: "2026-12-12T12:15:00.000Z", refreshToken: "r" };

let session: ReturnType<typeof useSession>;
function Probe() {
  session = useSession();
  const { scheme } = useTheme();
  return (
    <>
      <Text testID="status">{`${session.status}|${session.notice ?? ""}`}</Text>
      <Text testID="scheme">{scheme}</Text>
    </>
  );
}
const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
      <ThemeProvider>
        <SessionProvider>
          <Probe />
        </SessionProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
const status = () => screen.getByTestId("status");

describe("SessionProvider", () => {
  beforeEach(async () => {
    jest.mocked(api.me.get).mockReset();
    jest.mocked(api.auth.logout).mockReset();
    await secureTokens.clear();
    (jest.requireMock("expo-secure-store") as { __store: Map<string, string> }).__store.delete("aresocial.theme");
  });

  it("starts signed out with no saved tokens, without calling the server", async () => {
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("signed-out|"));
    expect(api.me.get).not.toHaveBeenCalled();
  });

  it("restores a saved session", async () => {
    await secureTokens.set(tokens);
    jest.mocked(api.me.get).mockResolvedValue(me as never);
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("signed-in|"));
  });

  it("opens in the theme saved to the account, and keeps it on the phone (#269)", async () => {
    await secureTokens.set(tokens);
    jest.mocked(api.me.get).mockResolvedValue({ ...me, preferences: { theme: "dark" } } as never);
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("signed-in|"));
    expect(screen.getByTestId("scheme")).toHaveTextContent("dark");
    const store = (jest.requireMock("expo-secure-store") as { __store: Map<string, string> }).__store;
    await waitFor(() => expect(store.get("aresocial.theme")).toBe("dark"));
  });

  it("knows when the account waits for deletion, and forgets it on sign-out (#144)", async () => {
    await secureTokens.set(tokens);
    const deletion = { scheduledAt: "2027-01-14T10:00:00.000Z", removesContent: true };
    jest.mocked(api.me.get).mockResolvedValue({ ...me, deletion } as never);
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("signed-in|"));
    expect(session.deletion).toEqual(deletion);
    await act(async () => session.forget("Scheduled."));
    expect(status()).toHaveTextContent("signed-out|Scheduled.");
    expect(session.deletion).toBeNull();
  });

  it("stays signed in, offline, when the server can't be reached", async () => {
    await secureTokens.set(tokens);
    jest.mocked(api.me.get).mockRejectedValue(new ApiRequestError("NETWORK", "offline", 0));
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("offline|"));
    expect(await secureTokens.get()).toEqual(tokens);
  });

  it("signs out cleanly, with a notice, when the server refuses the refresh", async () => {
    await secureTokens.set(tokens);
    jest.mocked(api.me.get).mockResolvedValue(me as never);
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("signed-in|"));
    await act(async () => __signOut("You've been signed out because your password was changed. Log in again to continue."));
    expect(status()).toHaveTextContent(
      "signed-out|You've been signed out because your password was changed. Log in again to continue."
    );
  });

  it("signs out locally even when the logout call fails offline", async () => {
    await secureTokens.set(tokens);
    jest.mocked(api.me.get).mockResolvedValue(me as never);
    jest.mocked(api.auth.logout).mockRejectedValue(new ApiRequestError("NETWORK", "offline", 0));
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("signed-in|"));
    await act(async () => session.signOut());
    expect(status()).toHaveTextContent("signed-out|");
  });
});
