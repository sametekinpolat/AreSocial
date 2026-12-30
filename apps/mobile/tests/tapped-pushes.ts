import * as Notifications from "expo-notifications";

/** Plays the phone's part in tapped pushes, like the native library: it keeps the last tap until it's cleared. */
type Response = Notifications.NotificationResponse;

export const response = (id: string, data?: Record<string, unknown>, date = 1) =>
  ({ notification: { date, request: { identifier: id, content: { data } } } }) as unknown as Response;

export function fakePhone() {
  const n = jest.mocked(Notifications);
  const listeners = new Set<(response: Response) => void>();
  let last: Response | null = null;
  n.getLastNotificationResponse.mockImplementation(() => last);
  n.clearLastNotificationResponse.mockImplementation(() => void (last = null));
  n.addNotificationResponseReceivedListener.mockImplementation((listener) => {
    listeners.add(listener);
    return { remove: () => void listeners.delete(listener) };
  });
  return {
    tap(response: Response) {
      last = response;
      listeners.forEach((listener) => listener(response));
    },
  };
}
