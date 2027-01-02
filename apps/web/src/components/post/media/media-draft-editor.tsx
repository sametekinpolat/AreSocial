"use client";

import { useId, useRef, useState } from "react";
import { AlertTriangle, Clapperboard, GripVertical, ImagePlus, Images, Link2, Loader2, Plus, RotateCw, Type, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { IconBadge } from "@/components/ui/icon-badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { moveById, useSortable } from "@/hooks/use-sortable";
import { useLinkPreview } from "@/hooks/use-link-preview";
import { LinkEmbed } from "@/components/post/media/post-media";
import { MEDIA_LIMITS } from "@aresocial/shared/validations/media";
import { normalizeHref } from "@aresocial/shared/rich-text/schema";
import { cn } from "@/lib/utils";
import type { LocalMediaFile, MediaDraft } from "@/lib/post-draft";

/**
 * The media attached to a draft, shown between the body and the toolbar.
 * Only one kind at a time; the toolbar decides which kind can be added.
 */
export function MediaDraftEditor({
  media,
  onChange,
  onUpdatePhotos,
  onAddPhotos,
  onRetryPhoto,
  disabled = false,
  autoFocusLink = false,
}: {
  media: MediaDraft;
  onChange: (media: MediaDraft | null) => void;
  /**
   * Changes the photos from their latest state (reorder, captions). Kept
   * apart from `onChange` so a fast drag never works on a stale list.
   */
  onUpdatePhotos: (update: (photos: LocalMediaFile[]) => LocalMediaFile[]) => void;
  /** Opens the photo picker to add more. */
  onAddPhotos: () => void;
  /** Starts a failed photo's upload again. */
  onRetryPhoto?: (id: string) => void;
  disabled?: boolean;
  autoFocusLink?: boolean;
}) {
  switch (media.kind) {
    case "link":
      return (
        <LinkEmbedField
          link={media}
          onChange={onChange}
          onRemove={() => onChange(null)}
          disabled={disabled}
          autoFocus={autoFocusLink}
        />
      );
    case "photos":
      return (
        <PhotoDraftGrid
          photos={media.photos}
          onRemove={(id) => {
            const photos = media.photos.filter((p) => p.id !== id);
            onChange(photos.length ? { kind: "photos", photos } : null);
          }}
          onMove={(id, to) => onUpdatePhotos((photos) => moveById(photos, id, to))}
          onCaptionChange={(id, caption) =>
            onUpdatePhotos((photos) => photos.map((p) => (p.id === id ? { ...p, caption } : p)))
          }
          onRetry={onRetryPhoto}
          onClear={() => onChange(null)}
          onAdd={onAddPhotos}
          disabled={disabled}
        />
      );
    case "video":
      return <VideoDraft video={media.video} onRemove={() => onChange(null)} disabled={disabled} />;
  }
}

function MediaHeader({
  icon,
  title,
  meta,
  onRemove,
  removeLabel,
  disabled,
}: {
  icon: React.ReactNode;
  title: string;
  meta?: React.ReactNode;
  onRemove: () => void;
  removeLabel: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <IconBadge size="sm" tone="tint">
        {icon}
      </IconBadge>
      <p className="text-sm font-semibold">{title}</p>
      {meta}
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="ml-auto"
        aria-label={removeLabel}
        title={removeLabel}
        onClick={onRemove}
        disabled={disabled}
      >
        <X />
      </Button>
    </div>
  );
}

/* ── Link ───────────────────────────────────────────────────────────────── */

function LinkEmbedField({
  link,
  onChange,
  onRemove,
  disabled,
  autoFocus,
}: {
  link: Extract<MediaDraft, { kind: "link" }>;
  onChange: (media: MediaDraft) => void;
  onRemove: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const url = link.url;
  const normalized = normalizeHref(url);
  const invalid = touched && url.trim().length > 0 && !normalized;
  // Keep the latest draft for the async result (the url may have changed since).
  const lookup = useLinkPreview(normalized, (preview) => onChange({ ...link, preview }));

  let hint = "The full link is shown on your post, with a preview when the site has one.";
  if (invalid) hint = "Enter a valid http(s) link.";
  else if (lookup.status === "none") hint = "No preview for this link. Your post shows it as a plain link.";
  else if (link.previewLocked) hint = "A moderator hid this link's preview. Your post shows the plain link.";
  else if (lookup.status === "ready" && link.noPreview) hint = "Preview removed. Your post shows the plain link.";

  return (
    <div data-slot="media-draft" className="space-y-2 rounded-control border border-line bg-surface-2/50 p-3">
      <MediaHeader
        icon={<Link2 />}
        title="Link embed"
        onRemove={onRemove}
        removeLabel="Remove link embed"
        disabled={disabled}
      />
      <label htmlFor={id} className="sr-only">
        Link to embed
      </label>
      <Input
        id={id}
        type="text"
        inputMode="url"
        autoComplete="url"
        placeholder="https://example.com/article"
        value={url}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={`${id}-hint`}
        // A new link starts with no preview and the preview switched on.
        onChange={(e) => onChange({ kind: "link", url: e.target.value, ...lockedPreview(link) })}
        onBlur={() => setTouched(true)}
        className="bg-surface"
      />

      <div aria-live="polite" className="empty:hidden">
        {lookup.status === "loading" && (
          <p className="flex items-center gap-2 rounded-control border border-dashed border-line px-3 py-2.5 text-xs text-fg-muted">
            <Loader2 className="size-3.5 animate-spin" aria-hidden /> Getting a preview…
          </p>
        )}
        {lookup.status === "ready" && normalized && !link.previewLocked && (
          <div className="space-y-1.5">
            {!link.noPreview && <LinkEmbed url={normalized} preview={lookup.preview} />}
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={disabled}
              onClick={() => onChange({ ...link, noPreview: !link.noPreview })}
            >
              {link.noPreview ? <RotateCw /> : <X />}
              {link.noPreview ? "Show preview" : "Remove preview"}
            </Button>
          </div>
        )}
      </div>

      <p id={`${id}-hint`} className={cn("text-xs", invalid ? "text-danger" : "text-fg-muted")}>
        {hint}
      </p>
    </div>
  );
}

/* ── Photos ─────────────────────────────────────────────────────────────── */

function PhotoDraftGrid({
  photos,
  onRemove,
  onMove,
  onCaptionChange,
  onRetry,
  onClear,
  onAdd,
  disabled,
}: {
  photos: LocalMediaFile[];
  onRemove: (id: string) => void;
  onMove: (id: string, to: number) => void;
  onCaptionChange: (id: string, caption: string) => void;
  onRetry?: (id: string) => void;
  onClear: () => void;
  onAdd: () => void;
  disabled?: boolean;
}) {
  const canAdd = photos.length < MEDIA_LIMITS.photosMax;
  const sortable = useSortable(
    photos.map((p) => p.id),
    onMove
  );
  return (
    <div data-slot="media-draft" className="@container space-y-2.5 rounded-control border border-line bg-surface-2/50 p-3">
      <MediaHeader
        icon={<Images />}
        title="Photos"
        meta={
          <Chip tone={canAdd ? "neutral" : "warning"} className="tabular-nums">
            {photos.length}/{MEDIA_LIMITS.photosMax}
          </Chip>
        }
        onRemove={onClear}
        removeLabel="Remove all photos"
        disabled={disabled}
      />
      {/* Columns follow the space the grid has (inline edit cards are narrow), not the screen. */}
      <ul className="grid grid-cols-3 gap-2 @lg:grid-cols-5">
        {photos.map((photo, i) => {
          const label = `photo ${i + 1}`;
          const dragging = sortable.dragging === photo.id;
          return (
            <li
              key={photo.id}
              ref={sortable.itemRef(photo.id)}
              className={cn(
                "group/thumb relative aspect-square overflow-hidden rounded-[0.8rem] border border-line bg-surface-3 transition-[transform,box-shadow]",
                dragging && "z-10 scale-105 shadow-float ring-2 ring-tint"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.previewUrl} alt={photo.caption || photo.name} draggable={false} className="size-full object-cover" />
              <UploadOverlay photo={photo} onRetry={onRetry && photo.file ? () => onRetry(photo.id) : undefined} disabled={disabled} />
              {photos.length > 1 ? (
                <button
                  type="button"
                  disabled={disabled}
                  {...sortable.handleProps(photo.id, label)}
                  className="absolute bottom-1 left-1 flex h-6 cursor-grab items-center gap-0.5 rounded-full bg-overlay pl-0.5 pr-1.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-md focus-visible:ring-[3px] focus-visible:ring-ring active:cursor-grabbing disabled:opacity-50 [&_svg]:size-3.5"
                >
                  <GripVertical aria-hidden />
                  {i + 1}
                </button>
              ) : (
                <Chip tone="overlay" className="pointer-events-none absolute bottom-1 left-1 h-5 px-1.5 text-[10px] tabular-nums">
                  {i + 1}
                </Chip>
              )}
              <CaptionButton
                photo={photo}
                label={label}
                onChange={(caption) => onCaptionChange(photo.id, caption)}
                disabled={disabled}
              />
              <button
                type="button"
                aria-label={`Remove ${label}`}
                title="Remove photo"
                disabled={disabled}
                onClick={() => onRemove(photo.id)}
                className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-overlay text-white backdrop-blur-md transition-transform hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-4"
              >
                <X />
              </button>
            </li>
          );
        })}
        {canAdd && (
          <li>
            <button
              type="button"
              onClick={onAdd}
              disabled={disabled}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[0.8rem] border-2 border-dashed border-line-strong text-xs font-semibold text-fg-muted transition-colors hover:border-tint-line hover:bg-tint-softer hover:text-tint-text disabled:opacity-50"
            >
              {photos.length ? <Plus className="size-5" /> : <ImagePlus className="size-5" />}
              Add
            </button>
          </li>
        )}
      </ul>
      <p aria-live="polite" className="sr-only">
        {sortable.announcement}
      </p>
      {photos.length > 1 && (
        <p className="text-xs text-fg-subtle">Drag the numbers to change the order. Tap the T to add a caption.</p>
      )}
    </div>
  );
}

/** Caption badge on a thumbnail; opens a small editor for the text shown under the photo. */
function CaptionButton({
  photo,
  label,
  onChange,
  disabled,
}: {
  photo: LocalMediaFile;
  label: string;
  onChange: (caption: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const caption = photo.caption ?? "";
  const hasCaption = caption.trim().length > 0;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={hasCaption ? `Edit caption of ${label}` : `Add a caption to ${label}`}
          title={hasCaption ? caption : "Add a caption"}
          className={cn(
            "absolute bottom-1 right-1 flex size-6 items-center justify-center rounded-full backdrop-blur-md focus-visible:ring-[3px] focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-3.5",
            hasCaption ? "bg-tint text-tint-fg" : "bg-overlay text-white"
          )}
        >
          <Type aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" initialFocus={field} className="space-y-3">
        <Field
          id={id}
          label="Caption"
          optional
          hint="Shown under this photo."
          count={caption.length}
          max={MEDIA_LIMITS.captionMax}
        >
          <Textarea
            ref={field}
            id={id}
            value={caption}
            maxLength={MEDIA_LIMITS.captionMax}
            placeholder="Golden hour from the end of the pier"
            onChange={(e) => onChange(e.target.value)}
            className="min-h-20"
          />
        </Field>
        <div className="flex justify-end">
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Progress or failure over a draft thumbnail; nothing once it's ready. */
function UploadOverlay({ photo, onRetry, disabled }: { photo: LocalMediaFile; onRetry?: () => void; disabled?: boolean }) {
  const upload = photo.upload;
  if (!upload || upload.status === "ready") return null;
  if (upload.status === "failed") {
    return (
      <div
        role="status"
        title={upload.error}
        className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-overlay p-1 text-center text-[10px] font-semibold text-white"
      >
        <AlertTriangle className="size-4" aria-hidden />
        <span>Failed</span>
        <span className="sr-only">{upload.error}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={disabled}
            className="mt-0.5 flex h-6 items-center gap-1 rounded-full bg-white px-2 text-[10px] font-semibold text-black transition-colors hover:bg-white/90 focus-visible:ring-[3px] focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-3"
          >
            <RotateCw aria-hidden />
            Retry
          </button>
        )}
      </div>
    );
  }
  const label =
    upload.status === "uploading" ? `${Math.round(upload.progress * 100)}%` : "Processing";
  return (
    <div
      role="status"
      aria-label={upload.status === "uploading" ? `Uploading, ${label}` : "Processing"}
      className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-overlay text-[10px] font-semibold text-white backdrop-blur-[1px]"
    >
      <Loader2 className="size-4 animate-spin" aria-hidden />
      <span className="tabular-nums">{label}</span>
      {upload.status === "uploading" && (
        <span className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
          <span className="block h-full bg-white transition-[width]" style={{ width: label }} />
        </span>
      )}
    </div>
  );
}

/* ── Video ──────────────────────────────────────────────────────────────── */

function VideoDraft({ video, onRemove, disabled }: { video: LocalMediaFile; onRemove: () => void; disabled?: boolean }) {
  return (
    <div data-slot="media-draft" className="space-y-2.5 rounded-control border border-line bg-surface-2/50 p-3">
      <MediaHeader
        icon={<Clapperboard />}
        title="Video"
        meta={<span className="min-w-0 truncate text-xs text-fg-muted">{video.name}</span>}
        onRemove={onRemove}
        removeLabel="Remove video"
        disabled={disabled}
      />
      <video
        src={video.previewUrl}
        controls
        playsInline
        preload="metadata"
        className="aspect-video w-full rounded-[0.8rem] border border-line bg-surface-3"
      />
    </div>
  );
}

/** A preview a moderator hid stays off when the author edits the link (#104). */
function lockedPreview(link: { previewLocked?: boolean }) {
  return link.previewLocked ? { noPreview: true, previewLocked: true } : {};
}
