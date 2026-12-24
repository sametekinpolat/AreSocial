import { Text } from "react-native";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiRequestError } from "@aresocial/shared/client";
import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";
import { api, onSignedOut } from "@/lib/api";
import { secureTokens } from "@/lib/secure-tokens";
import { trustedDeviceStore } from "@/lib/trusted-device";
import { SessionProvider, useSession } from "@/providers/session";
import { ThemeProvider, useTheme } from "@/theme/theme-provider";

jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("@/lib/api", () => {
  const listeners = new Set<(mockMessage: string) => void>();
  return {
    api: { me: { get: jest.fn() }, auth: { login: jest.fn(), signOut: jest.fn(), endSession: jest.fn(async () => true), loginTwoFactor: jest.fn(), emailLoginCode: jest.fn() } },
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
    jest.mocked(api.auth.signOut).mockReset();
    jest.mocked(api.auth.signOut).mockImplementation(() => secureTokens.clear());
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

  it.each([
    ["the server can't be reached", new ApiRequestError("NETWORK", "offline", 0)],
    ["its database can't answer (#388)", new ApiRequestError("UNAVAILABLE", UNAVAILABLE_MESSAGE, 503)],
  ])("stays signed in, offline, when %s", async (_, failure) => {
    await secureTokens.set(tokens);
    jest.mocked(api.me.get).mockRejectedValue(failure);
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

  it("shows the signed-out app even when the phone can't delete the tokens", async () => {
    await secureTokens.set(tokens);
    jest.mocked(api.me.get).mockResolvedValue(me as never);
    jest.mocked(api.auth.signOut).mockRejectedValue(new Error("keychain locked"));
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("signed-in|"));
    await act(async () => session.signOut());
    expect(status()).toHaveTextContent("signed-out|");
  });
});

describe("two-factor sign-in (#350)", () => {
  const required = (methods: string[]) => ({ status: "two_factor_required", challenge: "challenge-1", challengeExpiresAt: "", methods });
  const signedIn = { status: "signed_in", ...me, ...tokens };
  const start = async (methods = ["totp"]) => {
    await mount();
    await waitFor(() => expect(status()).toHaveTextContent("signed-out|"));
    jest.mocked(api.auth.login).mockResolvedValue(required(methods) as never);
    let outcome: string | undefined;
    await act(async () => {
      outcome = await session.signIn("ada", "pw");
    });
    expect(outcome).toBe("two_factor");
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.mocked(api.me.get).mockResolvedValue(me as never);
    await secureTokens.clear();
    await trustedDeviceStore.clear();
  });

  it("asks for a code, then signs in and keeps the remembered-device token", async () => {
    await start();
    expect(status()).toHaveTextContent("signed-out|");
    expect(session.secondStep).toMatchObject({ challenge: "challenge-1", methods: ["totp"], notice: null });
    expect(api.auth.emailLoginCode).not.toHaveBeenCalled();

    jest.mocked(api.auth.loginTwoFactor).mockImplementation(async () => {
      await secureTokens.set(tokens);
      return { ...signedIn, trustedDeviceToken: "remembered-token" } as never;
    });
    await act(() => session.finishSecondStep("123456", true));
    expect(api.auth.loginTwoFactor).toHaveBeenCalledWith({ challenge: "challenge-1", code: "123456", rememberDevice: true });
    await waitFor(() => expect(status()).toHaveTextContent("signed-in|"));
    expect(session.secondStep).toBeNull();
    expect(await trustedDeviceStore.get()).toBe("remembered-token");

    // Signing out keeps it, and the next login sends it.
    await act(() => session.signOut());
    jest.mocked(api.auth.login).mockResolvedValue(signedIn as never);
    await act(async () => void (await session.signIn("ada", "pw")));
    expect(api.auth.login).toHaveBeenLastCalledWith(expect.objectContaining({ trustedDeviceToken: "remembered-token" }));
  });

  it("drops the remembered-device token when the server asks for a code anyway", async () => {
    await trustedDeviceStore.set("old-token");
    await start();
    expect(api.auth.login).toHaveBeenCalledWith(expect.objectContaining({ trustedDeviceToken: "old-token" }));
    expect(await trustedDeviceStore.get()).toBeNull();
  });

  it("emails the first code at once when that is the only method", async () => {
    jest.mocked(api.auth.emailLoginCode).mockResolvedValue({ message: "We sent a code to a•••@example.com." });
    await start(["email"]);
    expect(api.auth.emailLoginCode).toHaveBeenCalledWith("challenge-1");
    expect(session.secondStep?.notice).toBe("We sent a code to a•••@example.com.");
  });

  it("throws a wrong code, and goes back to the password when the sign-in has expired", async () => {
    await start();
    jest.mocked(api.auth.loginTwoFactor).mockRejectedValueOnce(new ApiRequestError("INVALID", "That code isn't right.", 400));
    await act(async () => {
      await expect(session.finishSecondStep("000000", false)).rejects.toThrow("That code isn't right.");
    });
    expect(session.secondStep).not.toBeNull();

    jest.mocked(api.auth.loginTwoFactor).mockRejectedValueOnce(new ApiRequestError("UNAUTHORIZED", "This sign-in has expired.", 401));
    await act(() => session.finishSecondStep("123456", false));
    expect(session.secondStep).toBeNull();
    expect(session.secondStepEnded).toBe("This sign-in has expired.");
    expect(status()).toHaveTextContent("signed-out|");
  });
});
