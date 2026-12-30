import Redis from "ioredis";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { redisAvailable } from "./api-helpers";
import { redisProxy } from "../helpers/redis-proxy";

/**
 * The first live update of a new process (#477), as from a media worker that
 * just started: a separate subscriber stands in for the web server. The bus
 * reaches Redis through a proxy, so a test can take it away.
 */
const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

const direct = process.env.REDIS_URL!;
type Shared = { realtimeBus?: { pub: Redis | null; sub: Redis | null } };
const shared = globalThis as unknown as Shared;

/** The bus as a process that just started has it: not connected yet. */
async function newProcess() {
  shared.realtimeBus?.pub?.disconnect();
  shared.realtimeBus?.sub?.disconnect();
  delete shared.realtimeBus;
  vi.resetModules();
  return import("@/lib/realtime/bus");
}

describe.skipIf(!hasRedis)("the first live update of a new process (#477)", () => {
  let proxy: Awaited<ReturnType<typeof redisProxy>>;

  beforeEach(async () => {
    proxy = await redisProxy(direct);
    vi.stubEnv("REDIS_URL", proxy.url);
    return async () => {
      vi.unstubAllEnvs();
      await proxy.stop();
    };
  });
  afterAll(() => {
    shared.realtimeBus?.pub?.disconnect();
    shared.realtimeBus?.sub?.disconnect();
  });

  it("reaches a subscriber in another process", async () => {
    const subscriber = new Redis(direct);
    try {
      const received: string[] = [];
      subscriber.on("message", (channel, raw) => void received.push(`${channel} ${raw}`));
      await subscriber.subscribe("rt:user:elif");

      const { signalUnread } = await newProcess();
      await signalUnread(["elif"]);
      await vi.waitFor(() => expect(received).toEqual(['rt:user:elif {"unreadChanged":true}']));
    } finally {
      subscriber.disconnect();
    }
  });

  it.each([
    ["refuses connections", () => proxy.stop(), 0, 900],
    ["doesn't answer", async () => proxy.freeze(), 900, 2_000],
  ])("falls back to this process when Redis %s", async (_name, outage, atLeast, below) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await outage();
    const { listen, signalUnread } = await newProcess();
    const heard = vi.fn();
    const stop = listen("elif", heard);

    const started = performance.now();
    await signalUnread(["elif"]);
    const first = performance.now() - started;
    expect(first).toBeGreaterThanOrEqual(atLeast);
    expect(first).toBeLessThan(below);
    expect(heard).toHaveBeenCalledTimes(1);

    const again = performance.now();
    await signalUnread(["elif"]);
    expect(performance.now() - again).toBeLessThan(500);
    expect(heard).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledTimes(2);
    stop();
    log.mockRestore();
  });
});
