import type { DirectMessage } from "./api";

/**
 * Decides when an open chat speaks about new messages (#424), the same on the
 * web and in the app. Messages that come together are passed on together, and
 * those that come in while nobody can hear them wait for `flush`.
 */

/** From the first message of a group until it is spoken. */
export const GROUP_MS = 1_000;

type Options = {
  speak: (messages: DirectMessage[]) => void;
  /** False in the background. */
  canSpeak: () => boolean;
};

export function createMessageAnnouncer({ speak, canSpeak }: Options) {
  /** Also those already spoken: the stream and a catch-up can bring the same one. */
  const heard = new Set<string>();
  let waiting: DirectMessage[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    if (waiting.length === 0 || !canSpeak()) return;
    const messages = waiting;
    waiting = [];
    speak(messages);
  };
  /** Deleted or removed: what isn't spoken yet never is. */
  const drop = (id: string) => {
    waiting = waiting.filter((m) => m.id !== id);
  };

  return {
    /** New messages from the other person. One whose text is gone is not spoken. */
    hear(messages: DirectMessage[]) {
      for (const m of messages) {
        if (m.state !== "visible") drop(m.id);
        else if (!heard.has(m.id)) waiting.push(m);
        heard.add(m.id);
      }
      if (waiting.length > 0) timer ??= setTimeout(flush, GROUP_MS);
    },
    drop,
    /** Speaks what waited, e.g. on return to the tab. */
    flush,
    stop() {
      clearTimeout(timer);
      timer = undefined;
      waiting = [];
    },
  };
}
