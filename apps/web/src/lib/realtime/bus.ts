import Redis from "ioredis";
import type { StreamEvent } from "@aresocial/shared/api";
import { buildRedisOptions } from "@/lib/redis-options";

/**
 * The live event bus (#59). Services publish small events for a user; every
 * server process passes them to that user's open streams (`stream.ts`).
 *
 * Events go through Redis pub/sub, one channel per user. Each process keeps
 * one subscriber connection and subscribes only to the channels of users
 * with a stream open on it, so nothing runs for users who aren't connected
 * and idle streams cost no database work.
 *
 * Without Redis, events reach streams on the same process only. Other
 * streams stay open and don't notice, so their unread counts can be old
 * until the next event or until the stream reopens (at most STREAM_MAX_MS,
 * 30 minutes). Clients only check every 60 s while their stream is down.
 */

/** What goes over the wire: an event to forward, or "your unread counts changed". */
export type BusMessage = { event: StreamEvent } | { unreadChanged: true };
type Listener = (message: BusMessage) => void;

const CHANNEL = "rt:user:";

/** How long a process's first send waits for Redis (#477). */
const FIRST_CONNECT_MS = 1_000;

type Bus = { pub: Redis | null; firstConnect?: Promise<void>; sub: Redis | null; listeners: Map<string, Set<Listener>> };
const globalForBus = globalThis as unknown as { realtimeBus?: Bus };
const bus: Bus = (globalForBus.realtimeBus ??= { pub: null, sub: null, listeners: new Map() });

function publisher(): Redis {
  if (!bus.pub) {
    const pub = new Redis(buildRedisOptions());
    // `send` checks the status and each result, and falls back to this process.
    pub.on("error", () => {});
    // Settles once, so sends never wait for a reconnect.
    bus.firstConnect = new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        pub.off("ready", done);
        pub.off("close", done);
        resolve();
      };
      const timer = setTimeout(done, FIRST_CONNECT_MS);
      pub.once("ready", done);
      pub.once("close", done);
    });
    bus.pub = pub;
  }
  return bus.pub;
}

function subscriber(): Redis {
  if (!bus.sub) {
    // Queue SUBSCRIBE until connected, and resubscribe after a reconnect.
    const sub = new Redis({
      ...buildRedisOptions(),
      enableOfflineQueue: true,
      maxRetriesPerRequest: null,
      commandTimeout: undefined,
    });
    sub.on("error", () => {});
    sub.on("message", (channel: string, raw: string) => {
      if (!channel.startsWith(CHANNEL)) return;
      try {
        deliver(channel.slice(CHANNEL.length), JSON.parse(raw) as BusMessage);
      } catch {
        // Not ours, or malformed: ignore.
      }
    });
    bus.sub = sub;
  }
  return bus.sub;
}

function deliver(userId: string, message: BusMessage) {
  for (const listener of bus.listeners.get(userId) ?? []) {
    try {
      listener(message);
    } catch (error) {
      console.error("[realtime] listener failed", error);
    }
  }
}

/** Sends `message` to each user's open streams, on every server process. */
async function send(userIds: string[], message: BusMessage): Promise<void> {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  const raw = JSON.stringify(message);
  const pub = publisher();
  await bus.firstConnect;
  let failed = ids;
  if (pub.status === "ready") {
    try {
      const pipeline = pub.pipeline();
      for (const id of ids) pipeline.publish(CHANNEL + id, raw);
      // Each command reports its own error, such as a timeout.
      const results = await pipeline.exec();
      if (results) failed = ids.filter((_, i) => results[i]?.[0]);
    } catch {
      // None of them went out.
    }
  }
  if (!failed.length) return;
  console.error(`[realtime] Redis publish failed for ${failed.length} user(s); only streams on this process get the update`);
  for (const id of failed) deliver(id, message);
}

/** An event for these users' open streams. Never throws: live updates are best-effort. */
export async function publishEvent(userIds: string[], event: StreamEvent): Promise<void> {
  await send(userIds, { event }).catch((error) => console.error("[realtime] publish failed", error));
}

/**
 * Tells these users' streams that their unread counts changed. Each open
 * stream counts for itself, so a notification to a whole community costs
 * nothing for members who aren't connected.
 */
export async function signalUnread(userIds: string[]): Promise<void> {
  await send(userIds, { unreadChanged: true }).catch((error) => console.error("[realtime] publish failed", error));
}

/** Listens to one user's events on this process. Returns the function that stops listening. */
export function listen(userId: string, listener: Listener): () => void {
  let set = bus.listeners.get(userId);
  if (!set) {
    set = new Set();
    bus.listeners.set(userId, set);
    subscriber().subscribe(CHANNEL + userId).catch(() => {});
  }
  set.add(listener);
  return () => {
    const current = bus.listeners.get(userId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      bus.listeners.delete(userId);
      subscriber().unsubscribe(CHANNEL + userId).catch(() => {});
    }
  };
}

/** Streams open on this process for a user, for the per-user cap. */
export function listenerCount(userId: string): number {
  return bus.listeners.get(userId)?.size ?? 0;
}
