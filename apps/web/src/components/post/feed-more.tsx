"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { FeedSkeleton } from "@/components/loading/skeletons";

/** How far below the screen the next batch starts loading. */
const PRELOAD_MARGIN = "800px 0px";

/**
 * The end of an infinitely scrolling feed (#167): loads the next batch as
 * the reader nears it, with a button for keyboards and browsers where the
 * observer doesn't fire, a skeleton while loading, an error with a retry,
 * and a note at the end. New posts are announced politely; focus stays put.
 */
export function FeedMore({
  hasMore,
  isPending,
  error,
  added,
  count,
  onMore,
}: {
  hasMore: boolean;
  isPending: boolean;
  error: string | null;
  /** Posts the last batch added. */
  added: number;
  /** Posts shown now; nothing is shown for an empty feed. */
  count: number;
  onMore: () => void;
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
        {isPending ? "Loading more posts" : added > 0 ? `${added} more ${added === 1 ? "post" : "posts"} loaded` : ""}
      </p>
      {isPending && <FeedSkeleton count={2} />}
      {error && !isPending && (
        <InlineAlert tone="danger" className="items-center">
          <span className="flex flex-wrap items-center justify-between gap-2">
            {error}
            <Button variant="ghost" size="sm" onClick={onMore}>
              Try again
            </Button>
          </span>
        </InlineAlert>
      )}
      {auto && (
        <div className="flex justify-center">
          <Button variant="ghost" size="sm" onClick={onMore}>
            Load more posts
          </Button>
        </div>
      )}
      {!hasMore && <p className="py-4 text-center text-sm text-fg-muted">You&apos;re all caught up.</p>}
    </div>
  );
}
