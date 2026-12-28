"use client";

import { useEffect, useState } from "react";
import { getRemovedPostMediaAction } from "@/actions/moderation";
import { PhotoCarousel } from "@/components/post/media/post-media";
import { InlineAlert } from "@/components/ui/inline-alert";
import { RetryAlert } from "@/components/ui/retry-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { callAction } from "@/lib/call-action";
import type { HiddenMediaItem } from "@/lib/services/media";

type State =
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "ready"; items: HiddenMediaItem[]; withheld: number };

/**
 * Photos of a removed post, for moderators. They are no longer public: the
 * server checks the viewer's permission and returns links that expire after
 * a few minutes. Photos the author deleted, or a global moderator removed,
 * are only shown to global moderators; others see how many were withheld.
 */
export function HiddenPhotos({ postId }: { postId: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    callAction(() => getRemovedPostMediaAction(postId)).then((result) => {
      if (!live) return;
      setState("error" in result ? { status: "error", error: result.error } : { status: "ready", ...result });
    });
    return () => {
      live = false;
    };
  }, [postId, attempt]);

  if (state.status === "loading") return <Skeleton className="aspect-video w-full" />;
  if (state.status === "error") {
    return (
      <RetryAlert
        onRetry={() => {
          setState({ status: "loading" });
          setAttempt((n) => n + 1);
        }}
      >
        {state.error}
      </RetryAlert>
    );
  }

  const { items, withheld } = state;
  return (
    <div className="space-y-2">
      {/* All at once: a link could expire before its photo is swiped to. */}
      {items.length > 0 && <PhotoCarousel photos={items} loadAtOnce="all" />}
      {withheld > 0 && (
        <InlineAlert>
          {withheld === 1 ? "1 photo is" : `${withheld} photos are`} only visible to global moderators.
        </InlineAlert>
      )}
      {items.length > 0 && (
        <p className="text-xs text-fg-subtle">Hidden from the public. These links expire in a few minutes.</p>
      )}
    </div>
  );
}
