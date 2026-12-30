import type { StreamEvent, UnreadCounts } from "@aresocial/shared/api";
import { listen, listenerCount, type BusMessage } from "@/lib/realtime/bus";
import { countUnreadConversations } from "@/lib/services/messages";
import { countUnreadNotifications } from "@/lib/services/notifications";
import { withTimeout } from "@/lib/with-timeout";

/**
 * One server-sent event stream (#59), for `GET /api/stream` (web, cookie)
 * and `GET /api/v1/stream` (app, bearer token). It sends:
 *
 * - `unread` with the counts when it opens, and again when they change;
 * - `message`, `message-deleted` and `read` as they happen.
 *
 * Nothing runs while nothing happens, except a `ping` event every 25 s so
 * Cloudflare (which closes idle connections after about 100 s) and other
 * proxies keep it open, and so clients notice a connection that has gone
 * silent. It has data because browsers drop events without any (#604). The stream ends after STREAM_MAX_MS so clients
 * reconnect with fresh credentials, with a growing delay when it drops.
 *
 * The session is checked right before anything is sent, like on every
 * request (#458): once it has ended, however it ended, nothing more goes out
 * and the stream closes. A timer also closes idle streams of ended sessions.
 */

export const HEARTBEAT_MS = 25_000;
/** How often an idle stream checks its session; events check it themselves. */
export const SESSION_CHECK_MS = 5 * 60_000;
/** A check before sending that takes longer counts as failed. */
export const SESSION_CHECK_TIMEOUT_MS = 5_000;
export const STREAM_MAX_MS = 30 * 60_000;
/** Unread changes within this window are counted once. */
const UNREAD_COALESCE_MS = 1_000;
/** Open streams per user on one process: a few tabs and a phone, not a script holding hundreds. */
export const MAX_STREAMS_PER_USER = 10;

export const STREAM_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  // no-transform: proxies must not compress or buffer it.
  "Cache-Control": "private, no-cache, no-store, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
} as const;

export async function unreadCounts(userId: string): Promise<UnreadCounts> {
  const [messages, notifications] = await Promise.all([
    countUnreadConversations(userId),
    countUnreadNotifications(userId),
  ]);
  return { messages, notifications };
}

/** One event in SSE format. */
export function formatEvent(event: StreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

type StreamOptions = {
  /** Ends with the request (the client went away). */
  signal: AbortSignal;
  /** Whether the session that opened the stream is still signed in. */
  stillSignedIn: () => Promise<boolean>;
};

/** Too many streams already: a 429 the client retries later. */
export function tooManyStreams(userId: string): boolean {
  return listenerCount(userId) >= MAX_STREAMS_PER_USER;
}

export function openStream(userId: string, { signal, stillSignedIn }: StreamOptions): Response {
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let unreadTimer: ReturnType<typeof setTimeout> | undefined;

      const write = (text: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          close();
        }
      };

      /** Events waiting for a session check, in order. */
      let waiting: StreamEvent[] = [];
      let sending = false;
      /**
       * The only way events go out. Events that arrive during a check wait
       * for the next one: the session may have ended before they were sent.
       */
      const send = async (event: StreamEvent) => {
        if (closed) return;
        waiting.push(event);
        if (sending) return;
        sending = true;
        while (waiting.length && !closed) {
          const batch = waiting;
          waiting = [];
          if (!(await maySend())) return close();
          for (const next of batch) write(formatEvent(next));
        }
        sending = false;
      };
      /** When the check fails, the client reconnects and catches up, and the route checks again. */
      const maySend = async () => {
        try {
          return await withTimeout(stillSignedIn(), SESSION_CHECK_TIMEOUT_MS);
        } catch (error) {
          console.error("[realtime] session check failed", error);
          return false;
        }
      };
      const sendUnread = async () => {
        try {
          await send({ type: "unread", counts: await unreadCounts(userId) });
        } catch (error) {
          console.error("[realtime] unread count failed", error);
        }
      };

      const stop = listen(userId, (message: BusMessage) => {
        if ("event" in message) return void send(message.event);
        if (unreadTimer) return;
        unreadTimer = setTimeout(() => {
          unreadTimer = undefined;
          void sendUnread();
        }, UNREAD_COALESCE_MS);
      });
      const heartbeat = setInterval(() => write("event: ping\ndata: {}\n\n"), HEARTBEAT_MS);
      // Nothing private is sent on its word, so a failed check can wait for the next one.
      const sessionCheck = setInterval(async () => {
        if (!(await stillSignedIn().catch(() => true))) close();
      }, SESSION_CHECK_MS);
      const maxAge = setTimeout(() => close(), STREAM_MAX_MS);

      function close() {
        if (closed) return;
        closed = true;
        stop();
        clearInterval(heartbeat);
        clearInterval(sessionCheck);
        clearTimeout(maxAge);
        clearTimeout(unreadTimer);
        signal.removeEventListener("abort", close);
        try {
          controller.close();
        } catch {
          // Already closed by the client.
        }
      }
      cleanup = close;
      signal.addEventListener("abort", close);

      // Reconnect after 5 s by default; clients add their own backoff.
      write("retry: 5000\n\n");
      void sendUnread();
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(body, { headers: STREAM_HEADERS });
}
