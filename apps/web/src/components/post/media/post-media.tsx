"use client";

import { useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Link2, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { IconBadge } from "@/components/ui/icon-badge";
import { cn } from "@/lib/utils";
import { PhotoLightbox, type PhotoViewerPost } from "@/components/post/media/photo-lightbox";
import { useDoubleTapUpvote } from "@/components/post/double-tap-upvote";
import type { LinkPreview, PostMedia, PostPhoto, PostVideo } from "@aresocial/shared/posts";

/*
 * Reader-side media for post cards and the post page. Photos are WebP
 * renditions the media worker already resized (with a srcset), and link
 * embeds come from arbitrary hosts, so plain <img> and <video> are used
 * instead of next/image's optimiser.
 */

const EXTERNAL = { target: "_blank", rel: "noopener noreferrer nofollow ugc" } as const;

export function PostMediaView({
  media,
  className,
  viewer,
  onUpvote,
  loadAtOnce,
}: {
  media: PostMedia;
  className?: string;
  /** Post details for the full-screen photo viewer (author, votes, comments). */
  viewer?: PhotoViewerPost;
  /** Double-clicking or double-tapping a photo upvotes the post (#109). Videos and links already act on the first click. */
  onUpvote?: () => void;
  loadAtOnce?: LoadAtOnce;
}) {
  switch (media.kind) {
    case "photos":
      return <PhotoCarousel photos={media.photos} className={className} viewer={viewer} onUpvote={onUpvote} loadAtOnce={loadAtOnce} />;
    case "video":
      return <PostVideoPlayer video={media.video} className={className} />;
    case "link":
      return <LinkEmbed url={media.url} preview={media.preview} className={className} />;
  }
}

/* ── Photos ─────────────────────────────────────────────────────────────── */

/** Photos that load with the page (#366): the first one, or all of them. The others wait until they are near the screen. */
type LoadAtOnce = "first" | "all";

/**
 * Swipeable photo strip (scroll-snap). Arrows appear only when there is a
 * photo in that direction; a counter and dots show the position. The
 * current photo's caption sits under it. Clicking a photo opens it full
 * screen (PhotoLightbox). With `onUpvote`, a double-click or double-tap
 * upvotes instead (#109), so a single click waits a moment for a second one.
 */
export function PhotoCarousel({
  photos,
  className,
  viewer,
  onUpvote,
  loadAtOnce,
}: {
  photos: PostPhoto[];
  className?: string;
  viewer?: PhotoViewerPost;
  onUpvote?: () => void;
  loadAtOnce?: LoadAtOnce;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [fullScreenAt, setFullScreenAt] = useState<number | null>(null);
  const count = photos.length;
  const hasCaptions = photos.some((p) => p.caption);
  const caption = photos[index]?.caption;

  function go(to: number, behavior: ScrollBehavior = "smooth") {
    const track = trackRef.current;
    if (!track) return;
    const next = Math.max(0, Math.min(count - 1, to));
    setIndex(next); // arrows and counter respond before the scroll finishes
    track.scrollTo({ left: next * track.clientWidth, behavior });
  }

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={count > 1 ? `${count} photos` : "Photo"}
      data-slot="photo-carousel"
      className={cn("overflow-hidden rounded-control border border-line bg-surface-2", className)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(index - 1);
        if (e.key === "ArrowRight") go(index + 1);
      }}
    >
      <div className="relative">
        <div
          ref={trackRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
          }}
          className="flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto overscroll-x-contain scrollbar-none sm:aspect-[16/10]"
        >
          {photos.map((photo, i) => {
            // The backdrop and the photo must ask for the same file at the same time, or each photo
            // downloads twice (#366). `loading` comes first: some browsers start on `src` as soon as it's set.
            const file = {
              loading: loadAtOnce === "all" || (loadAtOnce === "first" && i === 0) ? "eager" : "lazy",
              sizes: "(min-width: 768px) 720px, 100vw",
              srcSet: photo.srcSet ?? undefined,
              src: photo.url,
            } as const;
            return (
              <div
                key={photo.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                className="relative size-full shrink-0 snap-center overflow-hidden"
              >
                <PhotoButton index={i} onOpen={() => setFullScreenAt(i)} onUpvote={onUpvote} />
                {/* Soft backdrop from the photo itself, so any aspect ratio fills the frame. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img {...file} alt="" aria-hidden className="absolute inset-0 size-full scale-110 object-cover opacity-40 blur-2xl" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  {...file}
                  alt={photo.alt || photo.caption || `Photo ${i + 1} of ${count}`}
                  width={photo.width ?? undefined}
                  height={photo.height ?? undefined}
                  draggable={false}
                  className="relative size-full object-contain"
                />
              </div>
            );
          })}
        </div>

        {count > 1 && (
          <>
            <Chip tone="overlay" className="pointer-events-none absolute right-3 top-3 z-[2] tabular-nums" aria-live="polite">
              {index + 1}/{count}
            </Chip>
            {index > 0 && <CarouselArrow side="left" onClick={() => go(index - 1)} />}
            {index < count - 1 && <CarouselArrow side="right" onClick={() => go(index + 1)} />}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-2.5 z-[2] flex justify-center gap-1">
              {photos.map((p, i) => (
                <span
                  key={p.id}
                  className={cn(
                    "size-1.5 rounded-full bg-white/55 shadow-press transition-[width,background-color] duration-200",
                    i === index && "w-3.5 bg-white"
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {hasCaptions && (
        // Fixed two-line height, so swiping between photos with and without a
        // caption doesn't make the card jump. The full text is in the viewer.
        <div className="border-t border-line bg-surface px-3.5 py-2 text-sm leading-snug text-fg-muted">
          <p className="line-clamp-2 min-h-[2lh] [overflow-wrap:anywhere]">
            {caption ?? <span className="sr-only">No caption</span>}
          </p>
        </div>
      )}

      {fullScreenAt !== null && (
        <PhotoLightbox
          photos={photos}
          startIndex={fullScreenAt}
          post={viewer}
          onClose={(at) => {
            setFullScreenAt(null);
            go(at, "instant");
            // Give keyboard focus back to the photo that was showing.
            requestAnimationFrame(() =>
              trackRef.current?.querySelectorAll<HTMLButtonElement>("button[aria-label$='full screen']")[at]?.focus({ preventScroll: true })
            );
          }}
        />
      )}
    </div>
  );
}

/** The photo's click target: opens it full screen, or upvotes on a double-click (#109). */
function PhotoButton({ index, onOpen, onUpvote }: { index: number; onOpen: () => void; onUpvote?: () => void }) {
  const { onTap, burst } = useDoubleTapUpvote({ onUpvote: onUpvote ?? (() => undefined), onSingleTap: onOpen });
  return (
    <button
      type="button"
      aria-label={`View photo ${index + 1} full screen`}
      onClick={onUpvote ? onTap : onOpen}
      // No double-tap zoom on phones, and no word selection on double-click.
      className="group/photo absolute inset-0 z-[1] cursor-zoom-in touch-manipulation select-none focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="pointer-events-none absolute bottom-3 left-3 flex size-8 items-center justify-center rounded-full bg-overlay text-white opacity-0 backdrop-blur-md transition-opacity group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100 [&_svg]:size-4">
        <Maximize2 aria-hidden />
      </span>
      {burst}
    </button>
  );
}

function CarouselArrow({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      aria-label={side === "left" ? "Previous photo" : "Next photo"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "absolute top-1/2 z-[2] -translate-y-1/2 border-transparent bg-surface/90 shadow-float backdrop-blur hover:bg-surface active:-translate-y-1/2",
        side === "left" ? "left-2.5" : "right-2.5"
      )}
    >
      <Icon className="size-5" />
    </Button>
  );
}

/* ── Video ──────────────────────────────────────────────────────────────── */

export function PostVideoPlayer({ video, className }: { video: PostVideo; className?: string }) {
  return (
    <div data-slot="post-video" className={cn("overflow-hidden rounded-control border border-line bg-surface-2", className)}>
      <video
        src={video.url || undefined}
        poster={video.posterUrl ?? undefined}
        controls
        playsInline
        preload="metadata"
        className="aspect-video w-full"
      >
        Your browser can&apos;t play this video.
      </video>
    </div>
  );
}

/* ── Link embed ─────────────────────────────────────────────────────────── */

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Link embed. Always shows the full URL (never replacement text).
 * - With a preview image: a slightly blurred preview, opening the link in a
 *   new tab, with a "Link" badge so it isn't mistaken for a photo.
 * - Without one: a compact link row (site, page title when known, URL); the
 *   card shows the body text under it.
 */
export function LinkEmbed({
  url,
  preview,
  className,
}: {
  url: string;
  preview: LinkPreview | null;
  className?: string;
}) {
  const host = preview?.siteName || hostOf(url);

  if (preview?.imageUrl) {
    return (
      <a
        href={url}
        {...EXTERNAL}
        data-slot="link-embed"
        aria-label={`Open link ${url} in a new tab`}
        className={cn(
          "group/link relative block overflow-hidden rounded-control border border-line bg-surface-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={preview.imageUrl}
          alt=""
          loading="lazy"
          className="aspect-[1.91/1] w-full scale-[1.03] object-cover blur-[2px] transition-[filter,transform] duration-300 group-hover/link:scale-100 group-hover/link:blur-[0.5px]"
        />
        <Chip tone="overlay" className="pointer-events-none absolute right-3 top-3">
          <Link2 /> Link
        </Chip>
        <div className="absolute inset-x-0 bottom-0 space-y-0.5 bg-linear-to-t from-overlay via-overlay/70 to-transparent px-3.5 pb-3 pt-10 text-white">
          {preview.title && <p className="line-clamp-2 text-[15px] font-semibold leading-snug">{preview.title}</p>}
          <p className="flex items-start gap-1 text-xs font-medium opacity-90">
            <span className="min-w-0 break-all">{url}</span>
            <ArrowUpRight className="size-3.5 shrink-0" />
          </p>
        </div>
      </a>
    );
  }

  return (
    <a
      href={url}
      {...EXTERNAL}
      data-slot="link-embed"
      className={cn(
        "group/link flex items-center gap-3 rounded-control border border-line bg-surface-2 p-3 outline-none transition-colors hover:border-tint-line hover:bg-tint-softer focus-visible:ring-[3px] focus-visible:ring-ring",
        className
      )}
    >
      <IconBadge tone="tint">
        <Link2 />
      </IconBadge>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-xs text-fg-muted">{host}</span>
        {preview?.title && <span className="mt-0.5 line-clamp-2 block text-sm font-semibold text-fg">{preview.title}</span>}
        <span className={cn("mt-0.5 block break-all text-sm text-tint-text", !preview?.title && "font-semibold")}>{url}</span>
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-fg-subtle transition-colors group-hover/link:text-tint-text" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
