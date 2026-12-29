"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Page } from "@aresocial/shared/api";
import type { ServiceResult } from "@aresocial/shared/result";
import { LoadMore } from "@/components/ui/load-more";
import { RetryAlert } from "@/components/ui/retry-alert";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { callAction } from "@/lib/call-action";

type Load<P> = (communityId: string, cursor: string | null) => Promise<ServiceResult<P>>;

/**
 * A list of the mod tools that loads a page at a time (#454, #463). It loads
 * when it opens, and again whenever the page is sent anew (`version`): then
 * every page loaded so far is read again, so nothing in the list is older than
 * the rest. `load` names the list, so it must be the same function on every
 * render; null loads nothing.
 */
export function useModList<T extends { id: string }, P extends Page<T>>(communityId: string, load: Load<P> | null, version: unknown) {
  /** The last page read, with the items of all of them. */
  const [loaded, setLoaded] = useState<{ load: Load<P>; version: unknown; page: P } | null>(null);
  const [failure, setFailure] = useState<{ load: Load<P>; error: string } | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  /** How many pages were asked for, so a refresh reads as many again. */
  const asked = useRef<{ load: Load<P> | null; pages: number }>({ load: null, pages: 1 });
  /** Only the latest request may change the list. */
  const latest = useRef(0);

  /** Reads `count` pages after `from`; the list changes once all of them are there. */
  const read = useCallback(
    async (count: number, from: P | null) => {
      if (!load) return;
      const request = ++latest.current;
      let page = from;
      for (let i = 0; i < count && (i === 0 || page?.nextCursor); i++) {
        const after: string | null = page?.nextCursor ?? null;
        const result = await callAction(() => load(communityId, after));
        if (request !== latest.current) return;
        if (!result.ok) {
          setIsLoadingMore(false);
          setFailure({ load, error: result.error });
          return;
        }
        page = { ...result.data, items: [...(page?.items ?? []), ...result.data.items] };
      }
      setLoaded({ load, version, page: page! });
      setFailure(null);
      setIsLoadingMore(false);
    },
    [communityId, load, version]
  );

  useEffect(() => {
    if (asked.current.load !== load) asked.current = { load, pages: 1 };
    void read(asked.current.pages, null);
    const requests = latest;
    return () => {
      requests.current++;
    };
  }, [load, read]);

  const page = loaded?.load === load ? loaded.page : null;
  const failed = failure?.load === load ? failure : null;
  /** Reads what was asked for and isn't there. The next page only follows pages of this version; older ones are all read again. */
  const readRest = () => {
    setFailure(null);
    setIsLoadingMore(page !== null);
    void (page && loaded?.version === version ? read(1, page) : read(asked.current.pages, null));
  };
  return {
    /** Null until the first page is there. */
    items: page?.items ?? null,
    page,
    hasMore: page?.nextCursor != null,
    isLoadingMore,
    error: failed?.error ?? null,
    /** Reads again what failed. */
    retry: readRest,
    /** The page was sent anew, and the list still shows what it had before. */
    isRefreshing: page !== null && loaded?.version !== version && !failed,
    more: () => {
      if (!page) return;
      asked.current.pages += 1;
      readRest();
    },
    /** Takes an item out before the list is read again. */
    drop: (id: string) => setLoaded((prev) => prev && { ...prev, page: { ...prev.page, items: prev.page.items.filter((i) => i.id !== id) } }),
  };
}

/** The loading, empty and error states and "Show older" around a list's rows. */
export function ModList<T extends { id: string }, P extends Page<T>>({
  list,
  label,
  empty,
  children,
}: {
  list: ReturnType<typeof useModList<T, P>>;
  /** What is loading, for screen readers. */
  label: string;
  empty: ReactNode;
  /** The rows, shown when there are any. */
  children: ReactNode;
}) {
  const { items } = list;
  const error = list.error && <RetryAlert onRetry={list.retry}>{list.error}</RetryAlert>;
  if (!items) {
    return (
      error || (
        <LoadingRegion label={label} className="space-y-3">
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="h-24 rounded-card" />
        </LoadingRegion>
      )
    );
  }
  return (
    <div className="space-y-4">
      {items.length === 0 ? empty : children}
      {error || <LoadMore show={list.hasMore} pending={list.isLoadingMore} onClick={list.more} />}
    </div>
  );
}
