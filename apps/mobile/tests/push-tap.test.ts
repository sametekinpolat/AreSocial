import { response } from "./tapped-pushes";

/** What a tapped push hands to the app, once each (#273, #457, #488), in a build that has pushes. */

type Phone = ReturnType<typeof import("./tapped-pushes").fakePhone>;
type Storage = { __store: Map<string, string>; getItemAsync: jest.Mock; setItemAsync: jest.Mock };

let storage: Storage;
let phone: Phone;
let onPushTapped: typeof import("@/lib/push").onPushTapped;

/** The app starts: only what it stored on the phone is still there. */
function start({ keep = true } = {}) {
  const saved = keep ? [...storage.__store] : [];
  jest.resetModules();
  storage = require("expo-secure-store");
  saved.forEach(([key, value]) => storage.__store.set(key, value));
  phone = require("./tapped-pushes").fakePhone();
  ({ onPushTapped } = require("@/lib/push"));
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Listens like the signed-in app does. */
function listen() {
  const opened = jest.fn();
  const stop = onPushTapped(opened);
  return { opened, stop };
}
async function tap(...args: Parameters<typeof response>) {
  phone.tap(response(...args));
  await settle();
}

beforeEach(() => start({ keep: false }));

it("passes on the path and the notification, once per push, also for the push that started the app", async () => {
  const started = response("p1", { url: "/posts/abc", notificationId: "n1" });
  phone.tap(started);
  const { opened } = listen();
  // The same tap, as an event.
  phone.tap(started);
  // From an older server, or one that opens the list.
  phone.tap(response("p2", { url: "/notifications" }));
  phone.tap(response("p3", { url: "/posts/def", notificationId: 7 }));
  phone.tap(response("p4"));
  await settle();
  expect(opened.mock.calls).toEqual([
    ["/posts/abc", "n1"],
    ["/notifications", undefined],
    ["/posts/def", undefined],
  ]);
});

it("doesn't open a push again when the app starts listening again (#488)", async () => {
  const first = listen();
  await tap("p1", { url: "/messages/a" });
  expect(first.opened).toHaveBeenCalledTimes(1);
  first.stop();
  const next = listen();
  await settle();
  expect(next.opened).not.toHaveBeenCalled();
  await tap("p2", { url: "/messages/b" });
  expect(next.opened.mock.calls).toEqual([["/messages/b", undefined]]);
  expect(first.opened).toHaveBeenCalledTimes(1);
});

it("doesn't open a push again when Android brings it back after closing the app (#488)", async () => {
  const again = ["p1", { url: "/messages/a" }, 5] as const;
  phone.tap(response(...again));
  const { opened } = listen();
  await settle();
  expect(opened).toHaveBeenCalledTimes(1);

  start();
  phone.tap(response(...again));
  const next = listen();
  await settle();
  expect(next.opened).not.toHaveBeenCalled();
});

it("opens a later push with the same id, like the next message in a chat (#488)", async () => {
  const { opened } = listen();
  await tap("chat", { url: "/messages/a" }, 1);
  await tap("chat", { url: "/messages/a" }, 2);
  expect(opened).toHaveBeenCalledTimes(2);
});

it("leaves a push for the next listener when it stops before opening it (#488)", async () => {
  phone.tap(response("p1", { url: "/posts/abc" }));
  const first = listen();
  first.stop();
  const next = listen();
  await settle();
  expect(first.opened).not.toHaveBeenCalled();
  expect(next.opened).toHaveBeenCalledTimes(1);
});

it("keeps only ids and times on the phone, of the last 20 pushes (#488)", async () => {
  listen();
  for (let i = 1; i <= 25; i++) await tap(`p${i}`, { url: "/posts/abc", notificationId: "n1" }, i);
  const saved = [...storage.__store.values()].map((value) => JSON.parse(value));
  expect(saved).toEqual([Array.from({ length: 20 }, (_, i) => `p${i + 6}:${i + 6}`)]);
});

it.each(["getItemAsync", "setItemAsync"] as const)("still opens pushes, once, when the phone's storage fails (%s)", async (call) => {
  storage[call].mockRejectedValue(new Error("keystore error"));
  const first = listen();
  await tap("p1", { url: "/posts/abc" });
  first.stop();
  const next = listen();
  await settle();
  expect(first.opened).toHaveBeenCalledTimes(1);
  expect(next.opened).not.toHaveBeenCalled();
});

it("ignores a saved list it can't read", async () => {
  await tap("p0");
  storage.__store.set("aresocial.tapped-pushes", "{not json");
  const { opened } = listen();
  await tap("p1", { url: "/posts/abc" });
  expect(opened).toHaveBeenCalledTimes(1);
});
