import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import {
  CommentSkeleton,
  CommunityCardSkeleton,
  CoverHeaderSkeleton,
  FeedSkeleton,
  InboxRowSkeleton,
  ItemListSkeleton,
  PageHeaderSkeleton,
  PostCardSkeleton,
  SectionCardSkeleton,
  StatTilesSkeleton,
} from "./skeletons";

/*
 * Whole-page loading screens used by the route `loading.tsx` files.
 * Each mirrors the container and columns of the real page.
 */

/** For pages without a loading screen of their own. */
export function PageLoading() {
  return (
    <LoadingRegion className="mx-auto w-full max-w-2xl px-4 pb-12 pt-4 sm:px-6 md:pt-8">
      <PageHeaderSkeleton />
      <div className="space-y-4">
        <SectionCardSkeleton />
        <SectionCardSkeleton />
      </div>
    </LoadingRegion>
  );
}

export function HomeLoading() {
  return (
    <LoadingRegion label="Loading your feed" className="mx-auto flex w-full max-w-[1080px] gap-8 px-3 pt-4 sm:px-6 md:pt-8">
      <div className="mx-auto w-full min-w-0 max-w-[640px] space-y-4">
        <div className="space-y-2 px-1">
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="h-9 w-44 rounded-full" />
        </div>
        <Skeleton className="h-14 rounded-card" />
        <FeedSkeleton />
      </div>
      <div className="hidden w-[320px] shrink-0 space-y-4 xl:block">
        <SectionCardSkeleton />
        <SectionCardSkeleton lines={4} />
      </div>
    </LoadingRegion>
  );
}

export function CommunitiesLoading() {
  return (
    <LoadingRegion label="Loading communities" className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
      <PageHeaderSkeleton action />
      <Skeleton className="h-12 rounded-control" />
      <div className="mt-3 flex gap-2">
        <Skeleton className="h-10 w-24 rounded-chip" />
        <Skeleton className="h-10 w-20 rounded-chip" />
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <CommunityCardSkeleton key={i} />
        ))}
      </div>
    </LoadingRegion>
  );
}

export function SearchLoading() {
  return (
    <LoadingRegion label="Searching" className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-8">
      <PageHeaderSkeleton />
      <Skeleton className="h-12 rounded-control" />
      <div className="mt-3 flex gap-2">
        <Skeleton className="h-9 w-24 rounded-chip" />
        <Skeleton className="h-9 w-32 rounded-chip" />
        <Skeleton className="h-9 w-24 rounded-chip" />
      </div>
      <div className="mt-5">
        <FeedSkeleton />
      </div>
    </LoadingRegion>
  );
}

export function CommunityLoading() {
  return (
    <LoadingRegion label="Loading community" className="mx-auto w-full max-w-[1080px] md:px-6">
      <CoverHeaderSkeleton />
      <div className="grid grid-cols-1 gap-6 px-3 pt-6 sm:px-4 md:px-0 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <div className="flex gap-2">
            <Skeleton className="h-10 w-20 rounded-chip" />
            <Skeleton className="h-10 w-20 rounded-chip" />
            <Skeleton className="h-10 w-28 rounded-chip" />
          </div>
          <FeedSkeleton />
        </div>
        <div className="hidden space-y-4 lg:block">
          <SectionCardSkeleton />
          <SectionCardSkeleton lines={4} />
        </div>
      </div>
    </LoadingRegion>
  );
}

export function PostLoading() {
  return (
    <LoadingRegion
      label="Loading post"
      className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-3 pb-10 pt-3 sm:px-4 md:pt-5 lg:grid-cols-[minmax(0,1fr)_320px]"
    >
      <div className="min-w-0 space-y-4">
        <div className="flex items-center gap-2.5 py-1">
          <Skeleton className="size-5 rounded-full" />
          <Skeleton className="size-6 rounded-full" />
          <Skeleton className="h-4 w-24 rounded-full" />
        </div>
        <PostCardSkeleton detail />
        <Skeleton className="mt-2 h-7 w-36 rounded-full" />
        <Skeleton className="h-12 rounded-control" />
        <div className="rounded-card border border-line bg-surface px-4 pb-4 shadow-card">
          <CommentSkeleton />
          <CommentSkeleton reply />
          <CommentSkeleton />
        </div>
      </div>
      <div className="hidden space-y-4 lg:block">
        <SectionCardSkeleton />
        <SectionCardSkeleton lines={2} />
      </div>
    </LoadingRegion>
  );
}

export function ProfileLoading() {
  return (
    <LoadingRegion label="Loading profile" className="mx-auto w-full max-w-[1080px] md:px-6">
      <CoverHeaderSkeleton />
      <div className="mt-4 px-3 md:px-0">
        <StatTilesSkeleton />
      </div>
      <div className="mt-6 grid gap-6 px-3 md:px-0 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <div className="flex gap-2">
            <Skeleton className="h-10 w-24 rounded-chip" />
            <Skeleton className="h-10 w-28 rounded-chip" />
            <Skeleton className="h-10 w-32 rounded-chip" />
          </div>
          <FeedSkeleton count={2} />
        </div>
        <div className="hidden space-y-4 lg:block">
          <SectionCardSkeleton />
        </div>
      </div>
    </LoadingRegion>
  );
}

export function NotificationsLoading() {
  return (
    <LoadingRegion label="Loading notifications" className="mx-auto max-w-2xl px-4 pb-12 pt-4 sm:px-6 md:pt-8">
      <PageHeaderSkeleton />
      <div className="mb-4 flex gap-2 overflow-hidden">
        <Skeleton className="h-10 w-16 shrink-0 rounded-chip" />
        <Skeleton className="h-10 w-24 shrink-0 rounded-chip" />
        <Skeleton className="h-10 w-24 shrink-0 rounded-chip" />
        <Skeleton className="h-10 w-24 shrink-0 rounded-chip" />
        <Skeleton className="h-10 w-24 shrink-0 rounded-chip" />
      </div>
      <Skeleton className="mb-2 h-3 w-24 rounded-full" />
      <ItemListSkeleton rows={5} />
    </LoadingRegion>
  );
}

export function SavedLoading() {
  return (
    <LoadingRegion label="Loading saved items" className="mx-auto max-w-2xl px-4 pb-12 pt-4 sm:px-6 md:pt-8">
      <PageHeaderSkeleton />
      <div className="mb-4 flex gap-2">
        <Skeleton className="h-10 w-24 rounded-chip" />
        <Skeleton className="h-10 w-28 rounded-chip" />
      </div>
      <FeedSkeleton />
    </LoadingRegion>
  );
}

export function ModerationLoading() {
  return (
    <LoadingRegion label="Loading moderation tools" className="mx-auto w-full max-w-4xl px-4 py-5 sm:py-8">
      <PageHeaderSkeleton />
      <StatTilesSkeleton />
      <div className="mt-5 flex gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-24 rounded-chip" />
        ))}
      </div>
      <ItemListSkeleton rows={4} className="mt-4" />
    </LoadingRegion>
  );
}

export function CommunitySettingsLoading() {
  return (
    <LoadingRegion label="Loading community settings" className="mx-auto w-full max-w-2xl px-4 py-5 sm:py-8">
      <PageHeaderSkeleton />
      <div className="space-y-4">
        <SectionCardSkeleton lines={5} />
        <SectionCardSkeleton lines={4} />
      </div>
    </LoadingRegion>
  );
}

/** Any settings section. The settings layout shows the title and tabs above it. */
export function SettingsLoading() {
  return (
    <LoadingRegion label="Loading settings" className="space-y-4">
      <SectionCardSkeleton lines={4} />
      <SectionCardSkeleton lines={4} />
      <SectionCardSkeleton />
    </LoadingRegion>
  );
}

/** The inbox's rows. MessagesShell shows its header. */
export function InboxLoading() {
  return (
    <LoadingRegion label="Loading conversations" className="min-h-0 flex-1 overflow-hidden">
      {Array.from({ length: 6 }, (_, i) => (
        <InboxRowSkeleton key={i} />
      ))}
    </LoadingRegion>
  );
}

/** Mirrors ConversationView, inside MessagesShell. */
export function ConversationLoading() {
  return (
    <LoadingRegion label="Loading conversation" className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-4 w-32 rounded-full" />
      </div>
      {/* The newest messages are at the bottom. */}
      <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden px-3 py-3 md:px-5">
        <Skeleton className="h-9 w-2/5 rounded-2xl" />
        <Skeleton className="h-9 w-1/2 self-end rounded-2xl" />
        <Skeleton className="h-14 w-3/5 rounded-2xl" />
        <Skeleton className="h-9 w-1/3 self-end rounded-2xl" />
      </div>
      <div className="flex shrink-0 items-end gap-2 border-t border-line p-3 pb-[calc(0.75rem+var(--safe-bottom))] md:pb-3">
        <Skeleton className="h-11 flex-1" />
        <Skeleton className="size-11 rounded-full" />
      </div>
    </LoadingRegion>
  );
}
