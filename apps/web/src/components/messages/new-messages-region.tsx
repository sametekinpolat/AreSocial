"use client";

import { useEffect, useState } from "react";
import type { DirectMessage, MessagePerson } from "@aresocial/shared/api";
import { createMessageAnnouncer } from "@aresocial/shared/message-announcer";
import { newMessagesText, personName } from "@aresocial/shared/message-format";

/** Cleared after this: by then it's read, and the text may be deleted or read twice while browsing the page. */
const CLEAR_MS = 10_000;

/** Speaks new messages of the open chat (#424). Put `spoken` in a `NewMessagesRegion`. */
export function useMessageAnnouncer() {
  const [spoken, setSpoken] = useState<DirectMessage[]>([]);
  const [announcer] = useState(() =>
    createMessageAnnouncer({ speak: setSpoken, canSpeak: () => document.visibilityState === "visible" })
  );
  useEffect(() => {
    document.addEventListener("visibilitychange", announcer.flush);
    return () => {
      document.removeEventListener("visibilitychange", announcer.flush);
      announcer.stop();
    };
  }, [announcer]);
  useEffect(() => {
    if (spoken.length === 0) return;
    const timer = setTimeout(() => setSpoken([]), CLEAR_MS);
    return () => clearTimeout(timer);
  }, [spoken]);
  return { spoken, hear: announcer.hear, drop: announcer.drop };
}

export function NewMessagesRegion({ spoken, other }: { spoken: DirectMessage[]; other: MessagePerson }) {
  return (
    <div role="status" aria-label="New messages" className="sr-only">
      {/* A new element each time, so the same text twice is spoken twice. */}
      {spoken.length > 0 && <p key={spoken[0]!.id}>{newMessagesText(spoken, personName(other))}</p>}
    </div>
  );
}
