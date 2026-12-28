"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import { Dialog as DialogPrimitive } from "radix-ui";
import { ChevronLeft, ChevronRight, MessageCircle, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { RelativeTime } from "@/components/ui/relative-time";
import { VoteControl, type VoteValue } from "@/components/post/vote-control";
import { usePhotoTrack } from "@/hooks/use-photo-track";
import { useSwipeDown } from "@/hooks/use-swipe-down";
import { formatCount } from "@/lib/format";
import { UserLink } from "@/components/user/user-link";
import { cn } from "@/lib/utils";
import type { PostPhoto } from "@aresocial/shared/posts";

/**
 * What the full-screen viewer shows around the photos. The card passes its
 * own vote state and handler, so a vote here and on the card stay in step.
 */
export type PhotoViewerPost = {
  title: string;
  authorHandle: string;
  authorUsername: string | null;
  authorImage: string | null;
  communityName: string;
  createdAt: string | Date;
  score: number;
  myVote: VoteValue | null;
  onVote: (value: VoteValue) => void;
  voteDisabled?: boolean;
  /** Close the viewer before voting (guests: a sign-in prompt opens instead). */
  closeBeforeVote?: boolean;
  commentsHref: string;
  commentCount: number;
};

/**
 * Full-screen photo viewer (desktop and mobile). Swipe, the arrow buttons
 * or the arrow keys move between photos; Escape, ×, a swipe down or a click
 * anywhere outside the photo and controls closes it. The author
 * sits at the top; the caption, votes and comments at the bottom. Tapping
 * the photo hides and shows that chrome. Always dark, whatever the theme.
 *
 * Render it only while open (it starts at `startIndex` when mounted).
 */
export function PhotoLightbox({
  photos,
  startIndex,
  onClose,
  post,
}: {
  photos: PostPhoto[];
  startIndex: number;
  /** Called with the photo that was showing, so the carousel can follow. */
  onClose: (index: number) => void;
  post?: PhotoViewerPost;
}) {
  const count = photos.length;
  const { index, trackRef, trackHandlers, clickArrow, onKeyDown } = usePhotoTrack(count, startIndex);
  const [controls, setControls] = useState(true);
  const { drag, handlers: swipe } = useSwipeDown(close);
  const chrome = controls && drag === null;
  const photo = photos[Math.min(index, count - 1)];

  function close() {
    onClose(index);
  }

  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          data-slot="photo-lightbox"
          aria-describedby={undefined}
          // The carousel puts focus back on the photo itself.
          onCloseAutoFocus={(e) => e.preventDefault()}
          onKeyDown={onKeyDown}
          // The page behind shows through while the photo is pulled down.
          style={drag ? { backgroundColor: `color-mix(in oklab, var(--canvas) ${Math.max(30, 100 - drag / 4)}%, transparent)` } : undefined}
          className="dark fixed inset-0 z-50 flex h-dvh flex-col bg-canvas text-fg outline-none duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"
        >
          <DialogPrimitive.Title className="sr-only">
            {post ? `Photos: ${post.title}` : "Photos"}
          </DialogPrimitive.Title>

          {/* Photos */}
          <div
            ref={trackRef}
            {...trackHandlers}
            onTouchStart={(e) => {
              trackHandlers.onTouchStart();
              swipe.onTouchStart(e);
            }}
            onTouchMove={swipe.onTouchMove}
            onTouchEnd={swipe.onTouchEnd}
            onTouchCancel={swipe.onTouchCancel}
            style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}
            className="flex min-h-0 flex-1 touch-pan-x touch-pinch-zoom snap-x snap-mandatory overflow-x-auto overscroll-contain transition-transform duration-200 scrollbar-none"
          >
            {photos.map((p, i) => (
              <div
                key={p.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                className="flex size-full shrink-0 snap-center items-center justify-center"
                // Empty space around the photo closes the viewer.
                onClick={(e) => e.target === e.currentTarget && close()}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.url}
                  srcSet={p.srcSet ?? undefined}
                  sizes="100vw"
                  alt={p.alt || p.caption || `Photo ${i + 1} of ${count}`}
                  width={p.width ?? undefined}
                  height={p.height ?? undefined}
                  loading={Math.abs(i - startIndex) <= 1 ? "eager" : "lazy"}
                  draggable={false}
                  // Tapping the photo itself hides or shows the controls.
                  onClick={() => setControls((c) => !c)}
                  className="max-h-full max-w-full select-none object-contain"
                />
              </div>
            ))}
          </div>

          {/* Top: author and close */}
          <header
            className={cn(
              "pointer-events-none absolute inset-x-0 top-0 flex items-center gap-3 bg-gradient-to-b from-canvas/90 via-canvas/50 to-transparent px-4 pb-8 pt-[max(0.75rem,env(safe-area-inset-top))] transition-opacity duration-200",
              !chrome && "opacity-0"
            )}
          >
            {post && (
              <div className={cn("flex min-w-0 items-center gap-2.5", chrome && "pointer-events-auto")}>
                <UserLink username={post.authorUsername} label={post.authorHandle} onClick={close} className="shrink-0">
                  <Avatar name={post.authorHandle} src={post.authorImage} size="md" />
                </UserLink>
                <div className="min-w-0 leading-tight">
                  <UserLink
                    username={post.authorUsername}
                    label={post.authorHandle}
                    onClick={close}
                    className="block truncate text-sm font-bold hover:underline"
                  />
                  <p className="truncate text-xs text-fg-muted">
                    <Link href={`/communities/${post.communityName}`} onClick={close} className="hover:text-fg">
                      c/{post.communityName}
                    </Link>
                    <span className="mx-1.5 text-fg-subtle">•</span>
                    <RelativeTime date={post.createdAt} />
                  </p>
                </div>
              </div>
            )}
            <div className={cn("ml-auto flex shrink-0 items-center gap-2", chrome && "pointer-events-auto")}>
              {count > 1 && (
                <Chip tone="overlay" className="tabular-nums" aria-live="polite">
                  {index + 1}/{count}
                </Chip>
              )}
              <DialogPrimitive.Close asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="Close" className="rounded-full bg-overlay">
                  <X className="size-5" />
                </Button>
              </DialogPrimitive.Close>
            </div>
          </header>

          {/* Previous / next (touch users swipe) */}
          {count > 1 && chrome && (
            <>
              {index > 0 && <ViewerArrow side="left" onClick={clickArrow(-1)} />}
              {index < count - 1 && <ViewerArrow side="right" onClick={clickArrow(1)} />}
            </>
          )}

          {/* Bottom: caption and actions */}
          <footer
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 space-y-3 bg-gradient-to-t from-canvas/95 via-canvas/70 to-transparent px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10 transition-opacity duration-200",
              !chrome && "opacity-0"
            )}
          >
            {photo?.caption && (
              <p className="mx-auto max-w-2xl whitespace-pre-wrap break-words text-[15px] leading-relaxed text-fg">
                {photo.caption}
              </p>
            )}
            {post && (
              <div className={cn("mx-auto flex max-w-2xl items-center gap-2", chrome && "[&>*]:pointer-events-auto")}>
                <VoteControl
                  score={post.score}
                  myVote={post.myVote}
                  disabled={post.voteDisabled}
                  onVote={(value) => {
                    if (post.closeBeforeVote) close();
                    post.onVote(value);
                  }}
                />
                <Link
                  href={post.commentsHref}
                  onClick={close}
                  className="flex h-10 items-center gap-2 rounded-chip bg-surface-2 px-4 text-sm font-semibold text-fg-muted transition-colors hover:bg-surface-3 hover:text-fg"
                >
                  <MessageCircle className="size-[18px]" />
                  <span className="tabular-nums">{formatCount(post.commentCount)}</span>
                  <span className="sr-only">comments</span>
                </Link>
              </div>
            )}
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ViewerArrow({ side, onClick }: { side: "left" | "right"; onClick: (e: MouseEvent) => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={side === "left" ? "Previous photo" : "Next photo"}
      onClick={onClick}
      className={cn(
        // Pressed, a button moves 1px down instead: it would jump away from the mouse, and the click would miss it.
        "absolute top-1/2 -translate-y-1/2 active:-translate-y-1/2 rounded-full bg-overlay backdrop-blur max-sm:hidden",
        side === "left" ? "left-4" : "right-4"
      )}
    >
      <Icon className="size-6" />
    </Button>
  );
}
