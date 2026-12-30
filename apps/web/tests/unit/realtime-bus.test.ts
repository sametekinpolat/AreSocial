import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The live event bus (#477): the first send of a process, and failed sends. */

type Result = [Error | null, unknown];
class FakeRedis extends EventEmitter {
  status = "connecting";
  published: string[] = [];
  /** Answers to a pipeline, given its channels. */
  exec = (channels: string[]): Promise<Result[] | null> => Promise.resolve(channels.map(() => [null, 1]));
  constructor() {
    super();
    clients.push(this);
  }
  become(status: "ready" | "close") {
    this.status = status;
    this.emit(status);
  }
  subscribe = async () => {};
  unsubscribe = async () => {};
  pipeline() {
    const channels: string[] = [];
    return {
      publish: (channel: string) => channels.push(channel),
      exec: () => {
        this.published.push(...channels);
        return this.exec(channels);
      },
    };
  }
}
const clients: FakeRedis[] = [];
vi.mock("ioredis", () => ({ default: FakeRedis }));

const { listen, signalUnread } = await import("@/lib/realtime/bus");
const bus = (globalThis as unknown as { realtimeBus: { pub: unknown; firstConnect?: Promise<void> } }).realtimeBus;

const stops: (() => void)[] = [];
function hear(userId: string) {
  const heard = vi.fn();
  stops.push(listen(userId, heard));
  return heard;
}
/** Starts a send and tells when it's done. */
function start(...userIds: string[]) {
  const send = { done: false, finished: Promise.resolve() };
  send.finished = signalUnread(userIds).then(() => void (send.done = true));
  return send;
}
const publisher = () => clients.at(-1)!;

describe("the live event bus", () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    log = vi.spyOn(console, "error").mockImplementation(() => {});
    // As in a new process.
    bus.pub = null;
    bus.firstConnect = undefined;
  });
  afterEach(() => {
    stops.splice(0).forEach((stop) => stop());
    vi.useRealTimers();
  });

  it("publishes the first updates once Redis is ready, and leaves no timer behind", async () => {
    const heard = hear("u1");
    const first = start("u1");
    const second = start("u2");
    await vi.advanceTimersByTimeAsync(900);
    expect(first.done).toBe(false);
    expect(publisher().published).toEqual([]);

    publisher().become("ready");
    await Promise.all([first.finished, second.finished]);
    expect(publisher().published).toEqual(["rt:user:u1", "rt:user:u2"]);
    // It comes back through Redis, so it isn't delivered here as well.
    expect(heard).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("goes on at once when Redis refuses the connection", async () => {
    const heard = hear("u1");
    const send = start("u1");
    publisher().become("close");
    await send.finished;
    expect(heard).toHaveBeenCalledExactlyOnceWith({ unreadChanged: true });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("waits 1 second at most, and only the first time", async () => {
    const heard = hear("u1");
    const first = start("u1");
    await vi.advanceTimersByTimeAsync(999);
    expect(first.done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(first.done).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);

    // Fake time stands still, so this would hang if it waited.
    await signalUnread(["u1"]);
    expect(heard).toHaveBeenCalledTimes(2);

    // Connected after all: updates go through Redis again.
    publisher().become("ready");
    await signalUnread(["u1"]);
    expect(publisher().published).toEqual(["rt:user:u1"]);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it("delivers here only to the people whose publish failed, and logs how many", async () => {
    const [heard1, heard2, heard3] = [hear("person-1"), hear("person-2"), hear("person-3")];
    const send = start("person-1", "person-2", "person-3");
    publisher().exec = async (channels) =>
      channels.map((channel) => [channel.endsWith("person-1") ? null : new Error("Command timed out"), null]);
    publisher().become("ready");
    await send.finished;
    expect(heard1).not.toHaveBeenCalled();
    expect(heard2).toHaveBeenCalledTimes(1);
    expect(heard3).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledTimes(1);
    const line = log.mock.calls[0]!.join(" ");
    expect(line).toContain("2 user(s)");
    expect(line).not.toContain("person-");
  });

  it.each([
    ["rejects", () => Promise.reject(new Error("Connection is closed."))],
    ["gives no result", () => Promise.resolve(null)],
  ])("delivers here when the whole send %s", async (_name, exec) => {
    const heard = hear("u1");
    const send = start("u1");
    publisher().exec = exec;
    publisher().become("ready");
    await send.finished;
    expect(heard).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledTimes(1);
  });
});
