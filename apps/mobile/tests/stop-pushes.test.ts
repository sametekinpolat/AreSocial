import * as Notifications from "expo-notifications";
import { getPushToken, STOP_PUSHES_WAIT_MS, stopPushes } from "@/lib/push";

/** Signing out stops this phone's pushes (#372), in a build that has them. */

jest.mock("expo-device", () => ({ isDevice: true }));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: { eas: { projectId: "p-1" }, push: { firebase: true } } } } }));

const n = jest.mocked(Notifications);
const TOKEN = "ExponentPushToken[test]";

function later<T>() {
  let answer!: (value: T) => void;
  const promise = new Promise<T>((resolve) => (answer = resolve));
  return { promise, answer };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  jest.clearAllMocks();
  n.getPermissionsAsync.mockResolvedValue({ status: "granted" } as never);
  n.getExpoPushTokenAsync.mockResolvedValue({ data: TOKEN } as never);
  n.unregisterForNotificationsAsync.mockResolvedValue(undefined as never);
});

it("unregisters the phone, for later launches too, and clears old alerts", async () => {
  await stopPushes();
  expect(n.setAutoServerRegistrationEnabledAsync).toHaveBeenCalledWith(false);
  expect(n.unregisterForNotificationsAsync).toHaveBeenCalled();
  expect(n.dismissAllNotificationsAsync).toHaveBeenCalled();
});

it("does the rest, and never throws, when one step fails", async () => {
  n.unregisterForNotificationsAsync.mockRejectedValue(new Error("offline"));
  await expect(stopPushes()).resolves.toBeUndefined();
  expect(n.dismissAllNotificationsAsync).toHaveBeenCalled();
  expect(await getPushToken()).toBe(TOKEN);
});

it("the next account's token waits until the last one's is gone", async () => {
  const unregister = later<void>();
  n.unregisterForNotificationsAsync.mockReturnValue(unregister.promise as never);
  void stopPushes();
  const token = getPushToken();
  await settle();
  expect(n.getExpoPushTokenAsync).not.toHaveBeenCalled();
  unregister.answer();
  expect(await token).toBe(TOKEN);
});

it("doesn't wait for ever", async () => {
  jest.useFakeTimers();
  try {
    n.unregisterForNotificationsAsync.mockReturnValue(new Promise(() => {}) as never);
    void stopPushes();
    const token = getPushToken();
    await jest.advanceTimersByTimeAsync(STOP_PUSHES_WAIT_MS);
    expect(await token).toBe(TOKEN);
  } finally {
    jest.useRealTimers();
    n.unregisterForNotificationsAsync.mockResolvedValue(undefined as never);
    await stopPushes();
  }
});

it("a token that arrives after signing out is dropped, and the phone unregistered again", async () => {
  const late = later<{ data: string }>();
  n.getExpoPushTokenAsync.mockReturnValue(late.promise as never);
  const token = getPushToken();
  await settle();
  await stopPushes();
  late.answer({ data: TOKEN });
  expect(await token).toBeNull();
  expect(n.unregisterForNotificationsAsync).toHaveBeenCalledTimes(2);
});

it("a late token of the last account leaves the next one's registration alone", async () => {
  const late = later<{ data: string }>();
  n.getExpoPushTokenAsync.mockReturnValueOnce(late.promise as never);
  const old = getPushToken();
  await settle();
  await stopPushes();
  expect(await getPushToken()).toBe(TOKEN);
  late.answer({ data: TOKEN });
  expect(await old).toBeNull();
  expect(n.unregisterForNotificationsAsync).toHaveBeenCalledTimes(1);
});
