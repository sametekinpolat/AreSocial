import { act, render, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { usePushSetup } from "@/hooks/use-push";
import { api } from "@/lib/api";
import { getPushToken, stopPushes } from "@/lib/push";
import { TestProviders, testQueryClient } from "./providers";

/** The real push code on a phone like Android, where asking for the token also reports it as changed (#629). */

jest.mock("expo-device", () => ({ isDevice: true }));
jest.mock("expo-constants", () => {
  const actual = jest.requireActual("expo-constants");
  const expoConfig = { extra: { eas: { projectId: "p-1" }, push: { firebase: true } } };
  return { ...actual, __esModule: true, default: Object.create(actual.default, { expoConfig: { value: expoConfig } }) };
});
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, useSegments: () => ["(app)", "(tabs)"] }));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-in" }) }));
jest.mock("@/lib/api", () => ({
  api: {
    me: {
      push: { get: jest.fn(), register: jest.fn(async () => ({ registered: true, mutedTypes: [] })) },
      notifications: { unread: jest.fn(async () => ({ unread: 0 })) },
    },
  },
}));

const n = jest.mocked(Notifications);
const register = jest.mocked(api.me.push.register);
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Listener = Parameters<typeof Notifications.addPushTokenListener>[0];
const listeners = new Set<Listener>();
let deviceToken: string;
/** Goes quiet after this many requests, so a loop fails the test instead of never ending. */
const MAX_REQUESTS = 10;
let requests: number;
const report = () => listeners.forEach((listener) => listener({ type: "android", data: deviceToken }));

function Setup() {
  usePushSetup();
  return null;
}
const openApp = () =>
  render(
    <TestProviders client={testQueryClient()}>
      <Setup />
    </TestProviders>
  );
/** Long enough for a loop to use up its requests. */
const settle = () => act(() => wait(150));

beforeEach(async () => {
  listeners.clear();
  n.getPermissionsAsync.mockResolvedValue({ status: "granted" } as never);
  n.addPushTokenListener.mockImplementation((listener) => {
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) } as never;
  });
  n.getExpoPushTokenAsync.mockImplementation(async () => {
    await wait(1);
    if (++requests < MAX_REQUESTS) report();
    // Expo's server answers after that.
    await wait(5);
    return { type: "expo", data: `ExponentPushToken[${deviceToken}]` };
  });
  await stopPushes();
  deviceToken = "one";
  requests = 0;
  register.mockClear();
});

it("registers once when the app opens", async () => {
  await openApp();
  await settle();
  expect(register.mock.calls).toEqual([["ExponentPushToken[one]"]]);
});

it("ignores the same token, also when something else asks for it", async () => {
  await openApp();
  await settle();
  await act(async () => report());
  await act(() => getPushToken());
  await settle();
  expect(register).toHaveBeenCalledTimes(1);
});

it("registers a token that really changed, once", async () => {
  await openApp();
  await settle();
  deviceToken = "two";
  await act(async () => report());
  await settle();
  expect(register.mock.calls).toEqual([["ExponentPushToken[one]"], ["ExponentPushToken[two]"]]);
});

it("registers once a token arrives when the phone had none at launch", async () => {
  n.getExpoPushTokenAsync.mockRejectedValueOnce(new Error("offline"));
  await openApp();
  await settle();
  expect(register).not.toHaveBeenCalled();
  await act(async () => report());
  await waitFor(() => expect(register).toHaveBeenCalled());
  await settle();
  expect(register).toHaveBeenCalledTimes(1);
});

it("registers once for the next account after signing out", async () => {
  const first = await openApp();
  await settle();
  await first.unmount();
  await stopPushes();
  deviceToken = "two";
  register.mockClear();
  await openApp();
  await settle();
  expect(register.mock.calls).toEqual([["ExponentPushToken[two]"]]);
});
