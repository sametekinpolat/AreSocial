import { createEventStreamParser } from "@aresocial/shared/event-stream";
import type { StreamEvent } from "@aresocial/shared/api";

/**
 * The live stream (#341): `GET /api/v1/stream` read as it arrives, with a
 * streaming `fetch` (`expo/fetch` in the app). It reconnects on its own
 * while running: right away after the server ends a stream normally (every
 * 30 minutes), and with a growing delay (1 s, 2 s, … up to a minute) after
 * errors. A connection that has gone silent (after a change of network, the
 * phone may not notice) is dropped and opened again (#378). `onStatus` says
 * when it's connected, so the caller can stop its fallback checks. `stop()`
 * ends it, without another `onStatus`.
 */

export const STREAM_EVENTS: readonly StreamEvent["type"][] = ["message", "message-deleted", "read", "unread"];
export const MIN_BACKOFF_MS = 1_000;
export const MAX_BACKOFF_MS = 60_000;
/** Two of the server's 25 s heartbeats missed, with some room. */
export const SILENCE_MS = 60_000;

type StreamResponse = { ok: boolean; status: number; body: ReadableStream<Uint8Array> | null };
export type StreamFetch = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<StreamResponse>;

export type LiveStreamOptions = {
  fetch: StreamFetch;
  url: string;
  /** Sent with the token, such as the app's build (#432). */
  headers?: Record<string, string>;
  /** The server refused this build as too old (#432): the stream has stopped for good. */
  onUpdateRequired?: () => void;
  /** A current access token, or null when signed out (then it stops). */
  token: () => Promise<string | null>;
  onEvent: (event: StreamEvent) => void;
  onStatus: (connected: boolean) => void;
  /** For tests. */
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
};

const defaultSleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    });
  });

export function startLiveStream({ fetch, url, headers, token, onUpdateRequired, onEvent, onStatus, sleep = defaultSleep }: LiveStreamOptions) {
  const stopper = new AbortController();
  const parser = createEventStreamParser(({ event, data }) => {
    if (!STREAM_EVENTS.includes(event as StreamEvent["type"])) return;
    try {
      onEvent(JSON.parse(data) as StreamEvent);
    } catch {
      // A broken event: skip it, keep the stream.
    }
  });

  let backoff = MIN_BACKOFF_MS;

  /** One connection; true when the server ended it normally. */
  async function readOnce(accessToken: string): Promise<boolean> {
    const connection = new AbortController();
    const drop = () => connection.abort();
    stopper.signal.addEventListener("abort", drop);
    // Ends a wait at once, also where the native side is slow to notice the abort.
    const dropped = new Promise<never>((_, reject) => {
      connection.signal.addEventListener("abort", () => reject(new Error("Stream dropped")));
    });
    dropped.catch(() => {});
    let silence = setTimeout(drop, SILENCE_MS);
    try {
      const response = await Promise.race([
        fetch(url, {
          headers: { ...headers, Authorization: `Bearer ${accessToken}`, Accept: "text/event-stream" },
          signal: connection.signal,
        }),
        dropped,
      ]);
      if (response.status === 426) {
        stopper.abort();
        onStatus(false);
        onUpdateRequired?.();
        return false;
      }
      if (!response.ok || !response.body) return false;
      backoff = MIN_BACKOFF_MS;
      onStatus(true);
      parser.reset();
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      try {
        for (;;) {
          const { done, value } = await Promise.race([reader.read(), dropped]);
          if (done) return true;
          clearTimeout(silence);
          silence = setTimeout(drop, SILENCE_MS);
          parser.push(decoder.decode(value, { stream: true }));
        }
      } finally {
        reader.releaseLock?.();
      }
    } finally {
      clearTimeout(silence);
      stopper.signal.removeEventListener("abort", drop);
    }
  }

  void (async () => {
    while (!stopper.signal.aborted) {
      let ended = false;
      try {
        const accessToken = await token();
        if (!accessToken) break;
        ended = await readOnce(accessToken);
      } catch {
        // Network error or stopped: below.
      }
      if (stopper.signal.aborted) break;
      onStatus(false);
      if (ended) {
        // The server closed a healthy stream: reconnect after a beat.
        await sleep(MIN_BACKOFF_MS, stopper.signal);
      } else {
        await sleep(backoff, stopper.signal);
        backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
      }
    }
  })();

  return { stop: () => stopper.abort() };
}
