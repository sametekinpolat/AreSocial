"use client";

import { useEffect, useState } from "react";
import { getRemovedPostMediaAction } from "@/actions/moderation";
import { PhotoCarousel } from "@/components/post/media/post-media";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Skeleton } from "@/components/ui/skeleton";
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

  useEffect(() => {
    let live = true;
    getRemovedPostMediaAction(postId).then((result) => {
      if (!live) return;
      setState("error" in result ? { status: "error", error: result.error } : { status: "ready", ...result });
    });
    return () => {
      live = false;
    };
  }, [postId]);

  if (state.status === "loading") return <Skeleton className="aspect-video w-full" />;
  if (state.status === "error") return <InlineAlert tone="danger">{state.error}</InlineAlert>;

  const { items, withheld } = state;
  return (
    <div className="space-y-2">
      {items.length > 0 && <PhotoCarousel photos={items} />}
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
