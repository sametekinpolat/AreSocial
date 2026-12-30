"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useRealtime } from "@/components/realtime-provider";
import { softTone } from "@/components/ui/tones";
import { cn } from "@/lib/utils";

type Notice = "offline" | "unreachable" | "back";

const TEXT: Record<Notice, string> = {
  offline: "You're offline. Reconnecting…",
  unreachable: "Can't reach AreSocial. Reconnecting…",
  back: "Back online",
};

/** A problem that is over sooner is never shown. */
const SETTLE_MS = 5_000;
const BACK_MS = 3_000;

function subscribeOnline(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/** What to say about the connection (#604), or null. "Back online" only follows a problem that was shown. */
export function useConnectionNotice(): Notice | null {
  const { unreachable } = useRealtime();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const problem = unreachable ? (online ? "unreachable" : "offline") : null;

  if (!problem && notice && notice !== "back") setNotice("back");
  if (problem && notice === "back") setNotice(null);

  useEffect(() => {
    if (problem === notice || (!problem && notice !== "back")) return;
    const timer = setTimeout(() => setNotice(problem), problem ? SETTLE_MS : BACK_MS);
    return () => clearTimeout(timer);
  }, [problem, notice]);

  return notice;
}

/** A thin bar that slides out above the top bar. `--notice-h`, set by the shell, is its height. */
export function ConnectionBar({ notice }: { notice: Notice | null }) {
  // Keeps its words while it slides away.
  const [last, setLast] = useState<Notice>("back");
  if (notice && notice !== last) setLast(notice);
  const Icon = last === "back" ? CheckCircle2 : Loader2;

  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {notice && TEXT[notice]}
        {notice && notice !== "back" && " This page may be out of date."}
      </p>
      <div
        aria-hidden
        data-slot="connection-bar"
        className={cn(
          "flex h-(--notice-h) items-end overflow-hidden transition-[visibility,background-color] duration-300",
          softTone[last === "back" ? "success" : "neutral"],
          !notice && "invisible"
        )}
      >
        <p className="flex h-6 w-full shrink-0 items-center justify-center gap-1.5 text-xs font-semibold">
          <Icon className={cn("size-3.5", last !== "back" && "animate-spin")} />
          {TEXT[last]}
        </p>
      </div>
    </>
  );
}
