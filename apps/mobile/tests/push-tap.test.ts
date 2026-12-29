import * as Notifications from "expo-notifications";
import { onPushTapped } from "@/lib/push";

/** What a tapped push hands to the app (#273, #457), in a build that has pushes. */

const n = jest.mocked(Notifications);
const response = (identifier: string, data?: Record<string, unknown>) =>
  ({ notification: { request: { identifier, content: { data } } } }) as unknown as Notifications.NotificationResponse;

it("passes on the path and the notification, once per push, also for the push that started the app", () => {
  const started = response("p1", { url: "/posts/abc", notificationId: "n1" });
  n.getLastNotificationResponse.mockReturnValueOnce(started);
  const tapped = jest.fn();
  onPushTapped(tapped);
  const tap = n.addNotificationResponseReceivedListener.mock.lastCall![0];
  tap(started);
  // From an older server, or one that opens the list.
  tap(response("p2", { url: "/notifications" }));
  tap(response("p3", { url: "/posts/def", notificationId: 7 }));
  tap(response("p4"));
  expect(tapped.mock.calls).toEqual([
    ["/posts/abc", "n1"],
    ["/notifications", undefined],
    ["/posts/def", undefined],
  ]);
});
