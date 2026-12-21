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

const { HEARTBEAT_MS, MAX_STREAMS_PER_USER, SESSION_CHECK_MS, STREAM_MAX_MS, openStream, tooManyStreams } = await import(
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

  it("sends a heartbeat comment while idle", async () => {
    const s = open();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);
    expect(s.text()).toContain(": ping\n\n");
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
