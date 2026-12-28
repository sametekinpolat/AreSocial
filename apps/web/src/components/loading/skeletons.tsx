import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 * Placeholders shaped like the real components, so the page doesn't jump
 * when content arrives. Keep these in step with the components they mirror.
 */

/** Mirrors PostCard. */
export function PostCardSkeleton({ detail = false }: { detail?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-surface p-4 pl-5 shadow-card sm:p-5 sm:pl-6">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-line" />
      <div className="flex items-center gap-2.5">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-3.5 w-28 rounded-full" />
          <Skeleton className="h-3 w-20 rounded-full" />
        </div>
      </div>
      <Skeleton className={cn("mt-4 rounded-full", detail ? "h-7 w-4/5" : "h-5 w-3/4")} />
      {detail && <Skeleton className="mt-2 h-7 w-1/2 rounded-full" />}
      <SkeletonText lines={detail ? 5 : 2} className="mt-4" />
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-10 w-28 rounded-chip" />
        <Skeleton className="h-10 w-16 rounded-chip" />
      </div>
    </div>
  );
}

export function FeedSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }, (_, i) => (
        <PostCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Mirrors CommunityCard. */
export function CommunityCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <Skeleton className="h-16 rounded-none sm:h-20" />
      <div className="px-4 pb-4">
        <div className="-mt-7 flex items-end justify-between">
          <Skeleton className="size-14 rounded-full ring-4 ring-surface" />
          <Skeleton className="h-9 w-16 rounded-chip" />
        </div>
        <Skeleton className="mt-3 h-5 w-32 rounded-full" />
        <SkeletonText lines={2} className="mt-3" />
        <Skeleton className="mt-4 h-6 w-24 rounded-chip" />
      </div>
    </div>
  );
}

/** Mirrors ItemList rows (notifications, mod queues). */
export function ItemListSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-3 p-4">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex-1">
            <SkeletonText lines={2} />
            <Skeleton className="mt-3 h-3 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Mirrors one row of the messages inbox. */
export function InboxRowSkeleton() {
  return (
    <div className="flex items-center gap-3 border-b border-line/60 px-4 py-3">
      <Skeleton className="size-10 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3.5 w-28 rounded-full" />
        <Skeleton className="h-3.5 w-4/5 rounded-full" />
      </div>
    </div>
  );
}

/** Mirrors one comment in the thread. */
export function CommentSkeleton({ reply = false }: { reply?: boolean }) {
  return (
    <div className={cn("flex gap-3 pt-3", reply && "ml-10")}>
      <Skeleton className={cn("shrink-0 rounded-full", reply ? "size-6" : "size-8")} />
      <div className="flex-1">
        <Skeleton className="h-3.5 w-32 rounded-full" />
        <SkeletonText lines={2} className="mt-2.5" />
        <Skeleton className="mt-3 h-8 w-40 rounded-chip" />
      </div>
    </div>
  );
}

/** Title + description block (PageHeader). */
export function PageHeaderSkeleton({ action = false }: { action?: boolean }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="flex-1 space-y-2.5">
        <Skeleton className="h-9 w-48 rounded-full" />
        <Skeleton className="h-4 w-64 max-w-full rounded-full" />
      </div>
      {action && <Skeleton className="h-11 w-36 rounded-chip max-sm:hidden" />}
    </div>
  );
}

/** Banner + avatar + name (community and profile headers). */
export function CoverHeaderSkeleton() {
  return (
    <div>
      <Skeleton className="h-32 rounded-none sm:h-44 md:rounded-b-card" />
      <div className="px-4 md:px-6">
        <Skeleton className="-mt-12 size-24 rounded-full ring-4 ring-canvas" />
        <Skeleton className="mt-4 h-8 w-56 rounded-full" />
        <Skeleton className="mt-2.5 h-4 w-40 rounded-full" />
      </div>
    </div>
  );
}

/** Generic side-column card (About, Rules…). */
export function SectionCardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rounded-card border border-line bg-surface p-5 shadow-card">
      <Skeleton className="h-5 w-32 rounded-full" />
      <SkeletonText lines={lines} className="mt-4" />
    </div>
  );
}

/** Row of StatTiles. */
export function StatTilesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-[4.5rem] rounded-card" />
      ))}
    </div>
  );
}
