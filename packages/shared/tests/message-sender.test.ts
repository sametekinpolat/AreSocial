import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMessageSender, deliveries } from "../src/message-sender";

/** Sending over a connection that comes and goes (#539). */

const LOST = new Error("lost");
const REFUSED = new Error("refused");
const setup = (reachable = false) => {
  const net = { reachable };
  return { net, sender: createMessageSender({ isLost: (e) => e === LOST, isReachable: async () => net.reachable }) };
};
const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("message sender", () => {
  it("waits without a limit while the server can't be reached, and sends when woken", async () => {
    const { sender } = setup();
    const attempt = vi.fn().mockRejectedValue(LOST);
    const sent = sender.send("a", attempt, () => true);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(attempt.mock.calls.length).toBeGreaterThan(5);
    expect([...sender.waiting()]).toEqual(["a"]);
    attempt.mockResolvedValue("ok");
    sender.wake();
    await expect(sent).resolves.toBe("ok");
    expect(sender.waiting().size).toBe(0);
  });

  it("tries again by itself, without being woken", async () => {
    const { sender } = setup();
    const attempt = vi.fn().mockRejectedValueOnce(LOST).mockResolvedValue("ok");
    const sent = sender.send("a", attempt, () => true);
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(sent).resolves.toBe("ok");
  });

  it("fails a refused message at once, and never tries it again", async () => {
    const { sender } = setup();
    const attempt = vi.fn().mockRejectedValue(REFUSED);
    await expect(sender.send("a", attempt, () => true)).rejects.toBe(REFUSED);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("gives up on a message that keeps getting lost while the server answers", async () => {
    const { sender } = setup(true);
    const attempt = vi.fn().mockRejectedValue(LOST);
    const failed = expect(sender.send("a", attempt, () => true)).rejects.toBe(LOST);
    await vi.advanceTimersByTimeAsync(10_000);
    await failed;
    expect(attempt).toHaveBeenCalledTimes(3);
    expect(sender.waiting().size).toBe(0);
  });

  it("never sends a message that was removed while it waited", async () => {
    const { sender } = setup();
    let wanted = true;
    const attempt = vi.fn().mockRejectedValue(LOST);
    const dropped = expect(sender.send("a", attempt, () => wanted)).rejects.toBe(LOST);
    await flush();
    wanted = false;
    sender.wake();
    await dropped;
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("tells listeners when a message starts and stops waiting", async () => {
    const { sender } = setup();
    const seen: string[][] = [];
    const stop = sender.subscribe(() => seen.push([...sender.waiting()]));
    const sent = sender.send("a", vi.fn().mockRejectedValueOnce(LOST).mockResolvedValue("ok"), () => true);
    await flush();
    sender.wake();
    await sent;
    expect(seen).toEqual([["a"], []]);
    stop();
  });
});

describe("deliveries", () => {
  const item = (clientKey: string, error: string | null = null) => ({ clientKey, error });
  it("shows those behind a waiting message as waiting too", () => {
    expect(deliveries([item("a"), item("b", "No"), item("c"), item("d")], new Set(["c"]))).toEqual(["sending", "failed", "waiting", "waiting"]);
  });
});
