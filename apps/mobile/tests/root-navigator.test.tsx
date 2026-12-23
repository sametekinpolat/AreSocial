import { useState } from "react";
import { TextInput } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Slot, router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { ApiRequestError } from "@aresocial/shared/client";
import RootLayout from "@/app/_layout";
import Offline from "@/app/offline";
import { api } from "@/lib/api";
import { secureTokens } from "@/lib/secure-tokens";
import { useSession } from "@/providers/session";

/** The app's own root navigator (#375): what a failed account refresh does to an open screen. */

jest.mock("../global.css", () => ({}));
jest.mock("expo-device", () => ({ deviceName: "Test phone", modelName: null }));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), useFonts: () => [true, null] }));
jest.mock("@/lib/push", () => ({ stopPushes: jest.fn(async () => {}) }));
jest.mock("@/providers/realtime", () => ({ RealtimeProvider: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("@/lib/api", () => ({
  api: { me: { get: jest.fn() }, auth: { signOut: jest.fn(), endSession: jest.fn(async () => true) } },
  onSignedOut: () => () => {},
}));

let session: ReturnType<typeof useSession>;
function Editing() {
  session = useSession();
  const [text, setText] = useState("");
  return <TextInput accessibilityLabel="Draft" value={text} onChangeText={setText} />;
}
const Home = () => null;
const flush = (ms = 50) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

it("a failed refresh keeps the open screen and what was typed", async () => {
  await secureTokens.set({ accessToken: "a", accessTokenExpiresAt: "2099-01-01T00:00:00.000Z", refreshToken: "r" });
  jest.mocked(api.me.get).mockResolvedValue({
    user: { id: "u1", username: "ada", name: null, email: null, image: null },
    onboarding: { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false },
    deletion: null,
  } as never);
  const app = await renderRouter({
    _layout: RootLayout,
    "(app)/_layout": () => <Slot />,
    "(app)/index": Home,
    "(app)/settings": Editing,
    offline: Offline,
  });
  await flush();
  await act(async () => router.push("/settings"));
  await flush();
  await fireEvent.changeText(screen.getByLabelText("Draft"), "half a sentence");

  for (const failure of [
    new ApiRequestError("NETWORK", "", 0),
    new ApiRequestError("INTERNAL", "", 500),
    new ApiRequestError("RATE_LIMITED", "", 429),
  ]) {
    jest.mocked(api.me.get).mockRejectedValueOnce(failure);
    await act(() => session.reload());
    await flush();
    expect(app.getPathname()).toBe("/settings");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.getByLabelText("Draft").props.value).toBe("half a sentence");
  }
});
