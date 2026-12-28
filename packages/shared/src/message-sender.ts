/**
 * Sends messages over a connection that comes and goes (#539), the same on
 * the web and in the app. A request that got no answer is tried again: at
 * once when the connection returns (`wake`), and otherwise after a growing
 * delay. When the server can be reached but the message still doesn't get
 * through, it fails like one the server refused.
 */

const DELAYS_MS = [2_000, 5_000, 15_000, 30_000, 60_000];
/** Lost requests that count as a failure once the server can be reached. */
const MAX_LOST_WHILE_REACHABLE = 3;

type Rules = {
  /** The request got no answer, unlike a refusal. */
  isLost: (error: unknown) => boolean;
  /** Whether the server answers anything at all right now. */
  isReachable: () => Promise<boolean>;
};

export type MessageSender = ReturnType<typeof createMessageSender>;

export function createMessageSender({ isLost, isReachable }: Rules) {
  let waiting: ReadonlySet<string> = new Set();
  const listeners = new Set<() => void>();
  const sleepers = new Set<() => void>();

  const setWaiting = (key: string, waits: boolean) => {
    if (waiting.has(key) === waits) return;
    const next = new Set(waiting);
    if (waits) next.add(key);
    else next.delete(key);
    waiting = next;
    listeners.forEach((listener) => listener());
  };
  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        sleepers.delete(done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      sleepers.add(done);
    });

  return {
    /** The keys of the messages that wait for the connection. A new set on every change. */
    waiting: () => waiting,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Tries the waiting messages again now: the connection may be back, or one of them was removed. */
    wake: () => [...sleepers].forEach((done) => done()),
    /** Runs `attempt` until it is answered. Rejects with its error once it's refused, given up or no longer `wanted`. */
    async send<T>(key: string, attempt: () => Promise<T>, wanted: () => boolean): Promise<T> {
      let lostWhileReachable = 0;
      try {
        for (let tries = 0; ; tries++) {
          try {
            return await attempt();
          } catch (error) {
            if (!isLost(error) || !wanted()) throw error;
            setWaiting(key, true);
            if (await isReachable()) lostWhileReachable++;
            if (lostWhileReachable >= MAX_LOST_WHILE_REACHABLE) throw error;
            if (wanted()) await sleep(DELAYS_MS[Math.min(tries, DELAYS_MS.length - 1)]!);
            if (!wanted()) throw error;
          }
        }
      } finally {
        setWaiting(key, false);
      }
    },
  };
}

export type Delivery = "sending" | "waiting" | "failed";

/** How each unsent message to one person shows. They go in order, so those behind a waiting one wait too. */
export function deliveries(unsent: { clientKey: string; error: string | null }[], waiting: ReadonlySet<string>): Delivery[] {
  let held = false;
  return unsent.map((m) => {
    if (m.error !== null) return "failed";
    held ||= waiting.has(m.clientKey);
    return held ? "waiting" : "sending";
  });
}

export const WAITING_LABEL = "Not sent. Waiting for connection";
export const FAILED_LABEL = "Couldn't send.";
