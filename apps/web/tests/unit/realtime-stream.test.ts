import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BusMessage } from "@/lib/realtime/bus";

/** The live event stream (#59): what it sends, and when it stops. */

const listeners = new Map<string, Set<(m: BusMessage) => void>>();
vi.mock("@/lib/realtime/bus", () => ({
  listen: (userId: string, listener: (m: BusMessage) => void) => {
    const set = listeners.get(userId) ?? new Set();
    set.add(listener);
    listeners.set(userId, set);
    return () => set.delete(listener);
  },
  listenerCount: (userId: string) => listeners.get(userId)?.size ?? 0,
}));
const counts = { messages: 2, notifications: 5 };
vi.mock("@/lib/services/messages", () => ({ countUnreadConversations: vi.fn(async () => counts.messages) }));
vi.mock("@/lib/services/notifications", () => ({ countUnreadNotifications: vi.fn(async () => counts.notifications) }));

const { HEARTBEAT_MS, MAX_STREAMS_PER_USER, SESSION_CHECK_MS, SESSION_CHECK_TIMEOUT_MS, STREAM_MAX_MS, openStream, tooManyStreams } = await import(
  "@/lib/realtime/stream"
);

const emit = (userId: string, m: BusMessage) => listeners.get(userId)?.forEach((l) => l(m));

/** Opens a stream and collects what it writes. */
function open(stillSignedIn = async () => true) {
  const abort = new AbortController();
  const response = openStream("u1", { signal: abort.signal, stillSignedIn });
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let closed = false;
  void (async () => {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return void (closed = true);
      text += decoder.decode(value);
    }
  })();
  return { response, abort, text: () => text, closed: () => closed };
}

/** A `message` event and how the stream writes it. */
const messageEvent = (id: string) => ({
  type: "message" as const,
  message: { id, conversationId: "c1", senderId: "u2", body: `Body ${id}`, createdAt: "x", state: "visible" as const },
});
const sentIds = (text: string) => [...text.matchAll(/"id":"(\w+)"/g)].map((m) => m[1]);

const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  listeners.clear();
});
afterEach(() => vi.useRealTimers());

describe("openStream", () => {
  it("sends SSE headers that proxies won't buffer, and the unread counts on open", async () => {
    const s = open();
    await flush();
    expect(s.response.headers.get("content-type")).toContain("text/event-stream");
    expect(s.response.headers.get("cache-control")).toContain("no-transform");
    expect(s.response.headers.get("x-accel-buffering")).toBe("no");
    expect(s.text()).toContain("retry: 5000\n\n");
    expect(s.text()).toContain(`event: unread\ndata: {"type":"unread","counts":{"messages":2,"notifications":5}}\n\n`);
    s.abort.abort();
  });

  it("forwards events and counts once for a burst of unread changes", async () => {
    const s = open();
    await flush();
    const before = s.text().split("event: unread").length;
    const message = { id: "m1", conversationId: "c1", senderId: "u2", body: "Hi", createdAt: "x", state: "visible" as const };
    emit("u1", { event: { type: "message", message } });
    for (let i = 0; i < 5; i++) emit("u1", { unreadChanged: true });
    await flush();
    expect(s.text()).toContain(`event: message\ndata: ${JSON.stringify({ type: "message", message })}\n\n`);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(s.text().split("event: unread").length).toBe(before + 1);
    s.abort.abort();
  });

  it("sends a heartbeat while idle, as an event that browsers pass on", async () => {
    const s = open();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);
    expect(s.text()).toContain("event: ping\ndata: {}\n\n");
    s.abort.abort();
  });

  it("ends when the client leaves, the session ends, or after the maximum age", async () => {
    const left = open();
    await flush();
    left.abort.abort();
    await flush();
    expect(left.closed()).toBe(true);
    expect(listeners.get("u1")?.size ?? 0).toBe(0);

    let signedIn = true;
    const signedOut = open(async () => signedIn);
    await vi.advanceTimersByTimeAsync(SESSION_CHECK_MS);
    expect(signedOut.closed()).toBe(false);
    signedIn = false;
    await vi.advanceTimersByTimeAsync(SESSION_CHECK_MS);
    expect(signedOut.closed()).toBe(true);

    const old = open();
    await vi.advanceTimersByTimeAsync(STREAM_MAX_MS);
    expect(old.closed()).toBe(true);
  });

  it("caps open streams per user", async () => {
    const streams = Array.from({ length: MAX_STREAMS_PER_USER }, () => open());
    await flush();
    expect(tooManyStreams("u1")).toBe(true);
    streams[0]!.abort.abort();
    await flush();
    expect(tooManyStreams("u1")).toBe(false);
    streams.forEach((s) => s.abort.abort());
  });
});

describe("the session is checked before anything is sent (#458)", () => {
  it("sends no event after the session ended, and closes", async () => {
    let signedIn = true;
    const s = open(async () => signedIn);
    await flush();
    emit("u1", { event: messageEvent("m1") });
    await flush();
    expect(sentIds(s.text())).toEqual(["m1"]);

    signedIn = false;
    const before = s.text();
    emit("u1", { event: messageEvent("m2") });
    emit("u1", { event: messageEvent("m3") });
    await flush();
    expect(s.closed()).toBe(true);
    expect(s.text()).toBe(before);
    expect(listeners.get("u1")?.size ?? 0).toBe(0);
  });

  it("sends no unread counts after the session ended, also not the first ones", async () => {
    let signedIn = true;
    const s = open(async () => signedIn);
    await flush();
    const before = s.text();
    signedIn = false;
    emit("u1", { unreadChanged: true });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(s.closed()).toBe(true);
    expect(s.text()).toBe(before);

    const ended = open(async () => false);
    await flush();
    expect(ended.closed()).toBe(true);
    expect(ended.text()).not.toContain("event:");
  });

  it("closes without sending when the check fails or doesn't answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const checks = { failing: () => Promise.reject(new Error("no database")), hanging: () => new Promise<boolean>(() => {}) };
    for (const check of Object.values(checks)) {
      let current: () => Promise<boolean> = async () => true;
      const s = open(() => current());
      await flush();
      current = check;
      emit("u1", { event: messageEvent("m1") });
      await vi.advanceTimersByTimeAsync(SESSION_CHECK_TIMEOUT_MS);
      expect(s.closed()).toBe(true);
      expect(sentIds(s.text())).toEqual([]);
    }
  });

  it("keeps the order, and checks again for events that arrive during a check", async () => {
    const answers: ((signedIn: boolean) => void)[] = [];
    let slow = false;
    const s = open(() => (slow ? new Promise<boolean>((resolve) => answers.push(resolve)) : Promise.resolve(true)));
    await flush();
    slow = true;
    emit("u1", { event: messageEvent("m1") });
    emit("u1", { event: messageEvent("m2") });
    emit("u1", { event: messageEvent("m3") });
    await flush();
    expect(sentIds(s.text())).toEqual([]);

    // Only m1 was there when the first check started; the other two share the second.
    answers[0]!(true);
    await flush();
    expect(sentIds(s.text())).toEqual(["m1"]);
    expect(answers).toHaveLength(2);
    answers[1]!(true);
    await flush();
    expect(sentIds(s.text())).toEqual(["m1", "m2", "m3"]);

    emit("u1", { event: messageEvent("m4") });
    emit("u1", { event: messageEvent("m5") });
    answers[2]!(true);
    await flush();
    answers[3]!(false);
    await flush();
    expect(sentIds(s.text())).toEqual(["m1", "m2", "m3", "m4"]);
    expect(s.closed()).toBe(true);
  });

  it("sends nothing when the client left during the check", async () => {
    let answer: (signedIn: boolean) => void = () => {};
    let slow = false;
    const s = open(() => (slow ? new Promise<boolean>((resolve) => (answer = resolve)) : Promise.resolve(true)));
    await flush();
    slow = true;
    emit("u1", { event: messageEvent("m1") });
    s.abort.abort();
    answer(true);
    await flush();
    expect(sentIds(s.text())).toEqual([]);
  });

  it("keeps an idle stream open when the timed check fails", async () => {
    let failing = false;
    const s = open(async () => {
      if (failing) throw new Error("no database");
      return true;
    });
    await flush();
    failing = true;
    await vi.advanceTimersByTimeAsync(SESSION_CHECK_MS);
    expect(s.closed()).toBe(false);
    s.abort.abort();
  });
});
