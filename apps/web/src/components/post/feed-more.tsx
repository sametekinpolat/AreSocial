"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { RetryAlert } from "@/components/ui/retry-alert";
import { FeedSkeleton } from "@/components/loading/skeletons";

/** How far below the screen the next batch starts loading. */
const PRELOAD_MARGIN = "800px 0px";

/**
 * The end of an infinitely scrolling feed (#167): loads the next batch as
 * the reader nears it, with a button for keyboards and browsers where the
 * observer doesn't fire, a skeleton while loading, an error with a retry,
 * and a note at the end. New posts are announced politely; focus stays put.
 * Lists of something else name their items and bring their own skeleton (#362).
 */
export function FeedMore({
  hasMore,
  isPending,
  error,
  added,
  count,
  onMore,
  noun = { one: "post", many: "posts" },
  skeleton = <FeedSkeleton count={2} />,
  end = "You're all caught up.",
}: {
  hasMore: boolean;
  isPending: boolean;
  error: string | null;
  /** Items the last batch added. */
  added: number;
  /** Items shown now; nothing is shown for an empty feed. */
  count: number;
  onMore: () => void;
  noun?: { one: string; many: string };
  skeleton?: ReactNode;
  /** Shown after the last batch; `null` for nothing. */
  end?: string | null;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const auto = hasMore && !isPending && !error;
  const latestOnMore = useRef(onMore);
  useEffect(() => {
    latestOnMore.current = onMore;
  });

  // A fresh observer after every batch reports at once, so a short batch
  // that leaves the sentinel in view loads the next one too.
  useEffect(() => {
    const node = sentinel.current;
    if (!auto || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && latestOnMore.current(), {
      rootMargin: PRELOAD_MARGIN,
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [auto, count]);

  if (count === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      <div ref={sentinel} aria-hidden />
      <p className="sr-only" aria-live="polite">
        {isPending ? `Loading more ${noun.many}` : added > 0 ? `${added} more ${added === 1 ? noun.one : noun.many} loaded` : ""}
      </p>
      {isPending && skeleton}
      {error && !isPending && <RetryAlert onRetry={onMore}>{error}</RetryAlert>}
      {auto && (
        <div className="flex justify-center">
          <Button variant="ghost" size="sm" onClick={onMore}>
            Load more {noun.many}
          </Button>
        </div>
      )}
      {!hasMore && end && <p className="py-4 text-center text-sm text-fg-muted">{end}</p>}
    </div>
  );
}
