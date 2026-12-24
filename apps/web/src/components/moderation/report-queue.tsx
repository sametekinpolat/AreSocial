"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ActionAlert, type ActionMessage } from "@/components/ui/inline-alert";
import { RetryAlert } from "@/components/ui/retry-alert";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { callAction } from "@/lib/call-action";
import type { ModerationReportCounts, ModerationReportStatus, Page } from "@aresocial/shared/api";
import type { ServiceResult } from "@aresocial/shared/result";
import { REPORT_STATUSES } from "@aresocial/shared/validations/api";

export const REPORT_STATUS_LABEL: Record<ModerationReportStatus, string> = {
  PENDING: "Pending",
  RESOLVED: "Resolved",
  DISMISSED: "Dismissed",
};

/** A page of a queue's reports of one status, with the counts of all its reports. */
export type ReportPage<T> = Page<T> & { counts: ModerationReportCounts };

/** The loaded reports of one status; `items` is null until the first page is there. */
type Loaded<T> = { items: T[] | null; nextCursor: string | null; pages: number };

/**
 * A moderation queue (#410): one status at a time, a page at a time. `first`
 * is the first page of pending reports, `load` fetches any other.
 */
export function useReportQueue<T extends { id: string }>(
  first: ReportPage<T>,
  load: (status: ModerationReportStatus, cursor: string | null) => Promise<ServiceResult<ReportPage<T>>>
) {
  const router = useRouter();
  const [status, setStatus] = useState<ModerationReportStatus>("PENDING");
  const [counts, setCounts] = useState(first.counts);
  const [loaded, setLoaded] = useState<Loaded<T>>({ items: first.items, nextCursor: first.nextCursor, pages: 1 });
  const [isLoading, setIsLoading] = useState(false);
  const [failure, setFailure] = useState<{ error: string; retry: () => void } | null>(null);
  /** Only the latest request may change the list. */
  const latest = useRef(0);

  /** Loads `count` pages after `from`; the list changes once all of them are there. */
  async function read(next: ModerationReportStatus, count: number, from?: Loaded<T>) {
    const request = ++latest.current;
    setIsLoading(true);
    setFailure(null);
    let items = from?.items ?? [];
    let cursor = from?.nextCursor ?? null;
    let pages = from?.pages ?? 0;
    for (let i = 0; i < count && (i === 0 || cursor); i++) {
      const after = cursor;
      const result = await callAction(() => load(next, after));
      if (request !== latest.current) return;
      if (!result.ok) {
        setIsLoading(false);
        setFailure({ error: result.error, retry: () => void read(next, count, from) });
        return;
      }
      items = [...items, ...result.data.items];
      cursor = result.data.nextCursor;
      pages += 1;
      setCounts(result.data.counts);
    }
    setLoaded({ items, nextCursor: cursor, pages });
    setIsLoading(false);
  }

  return {
    status,
    counts,
    ...loaded,
    isLoading,
    failure,
    show: (next: ModerationReportStatus) => {
      setStatus(next);
      setLoaded({ items: null, nextCursor: null, pages: 0 });
      void read(next, 1);
    },
    more: () => void read(status, 1, loaded),
    /**
     * After a decision on report `id`: it leaves the list, and the loaded
     * pages are read again, since one decision can close other reports and
     * change the counts. A refused one is read again too: someone else may
     * have handled the report. Then the page's own counts are refreshed.
     */
    decided: async (id: string, result: { error?: string }) => {
      if ("requestFailed" in result) return;
      if (result.error) router.refresh();
      else setLoaded((prev) => ({ ...prev, items: prev.items?.filter((r) => r.id !== id) ?? null }));
      await read(status, Math.max(1, loaded.pages));
    },
  };
}

/** The filters, empty and loading states and "Load more" around a queue's rows. */
export function ReportQueue<T extends { id: string }>({
  queue,
  message,
  emptyHint,
  onStatusChange,
  children,
}: {
  queue: ReturnType<typeof useReportQueue<T>>;
  message: ActionMessage;
  /** Under "All caught up". */
  emptyHint: string;
  onStatusChange: () => void;
  /** The rows, shown when there are any. */
  children: ReactNode;
}) {
  const { status, counts, items, failure, isLoading } = queue;
  const isPending = status === "PENDING";
  const isEmpty = items?.length === 0;
  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label="Report status"
        value={status}
        onChange={(next) => {
          onStatusChange();
          queue.show(next);
        }}
        options={REPORT_STATUSES.map((s) => ({ value: s, label: REPORT_STATUS_LABEL[s], count: counts[s] }))}
      />

      <ActionAlert message={message} />

      {items && !isEmpty ? (
        children
      ) : isLoading ? (
        <LoadingRegion label="Loading reports" className="space-y-3">
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="h-24 rounded-card" />
        </LoadingRegion>
      ) : isEmpty && counts[status] === 0 ? (
        <EmptyState
          size="sm"
          icon={<Flag />}
          title={isPending ? "All caught up" : `No ${REPORT_STATUS_LABEL[status].toLowerCase()} reports`}
          description={isPending ? emptyHint : undefined}
        />
      ) : (
        !failure && <RetryAlert onRetry={() => queue.show(status)}>This list has changed.</RetryAlert>
      )}

      {isPending && counts.aboutYou > 0 && (
        <p className="text-center text-sm text-fg-muted">{counts.aboutYou} about you, handled by others</p>
      )}
      {failure && <RetryAlert onRetry={failure.retry}>{failure.error}</RetryAlert>}
      {queue.nextCursor && !failure && (
        <div className="flex justify-center">
          <Button variant="soft" disabled={isLoading} onClick={queue.more}>
            {isLoading ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}
