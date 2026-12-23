import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTimeout } from "@/lib/with-timeout";

describe("withTimeout", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("passes on the result or the error, and leaves no timer behind", async () => {
    await expect(withTimeout(Promise.resolve("done"), 1_000)).resolves.toBe("done");
    await expect(withTimeout(Promise.reject(new Error("refused")), 1_000)).rejects.toThrow("refused");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rejects after the limit, and a later failure of the work is handled", async () => {
    let failLate!: (error: Error) => void;
    const work = new Promise((_, reject) => (failLate = reject));
    const result = expect(withTimeout(work, 1_000)).rejects.toThrow("Timed out after 1000 ms");
    await vi.advanceTimersByTimeAsync(1_000);
    await result;
    // Vitest fails the run on an unhandled rejection.
    failLate(new Error("too late"));
    await vi.advanceTimersByTimeAsync(0);
  });
});
