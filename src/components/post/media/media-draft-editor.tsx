"use client";

import { useId, useState } from "react";
import { AlertTriangle, Clapperboard, ImagePlus, Images, Link2, Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { IconBadge } from "@/components/ui/icon-badge";
import { MEDIA_LIMITS } from "@/lib/validations/media";
import { normalizeHref } from "@/lib/rich-text/schema";
import { cn } from "@/lib/utils";
import type { LocalMediaFile, MediaDraft } from "@/lib/post-draft";

/**
 * The media attached to a draft, shown between the body and the toolbar.
 * Only one kind at a time; the toolbar decides which kind can be added.
 */
export function MediaDraftEditor({
  media,
  onChange,
  onAddPhotos,
  disabled = false,
  autoFocusLink = false,
}: {
  media: MediaDraft;
  onChange: (media: MediaDraft | null) => void;
  /** Opens the photo picker to add more. */
  onAddPhotos: () => void;
  disabled?: boolean;
  autoFocusLink?: boolean;
}) {
  switch (media.kind) {
    case "link":
      return (
        <LinkEmbedField
          url={media.url}
          onChange={(url) => onChange({ kind: "link", url })}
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
  url,
  onChange,
  onRemove,
  disabled,
  autoFocus,
}: {
  url: string;
  onChange: (url: string) => void;
  onRemove: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const invalid = touched && url.trim().length > 0 && !normalizeHref(url);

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
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setTouched(true)}
        className="bg-surface"
      />
      <p id={`${id}-hint`} className={cn("text-xs", invalid ? "text-danger" : "text-fg-muted")}>
        {invalid ? "Enter a valid http(s) link." : "The full link is shown on your post. A preview is added when one is available."}
      </p>
    </div>
  );
}

/* ── Photos ─────────────────────────────────────────────────────────────── */

function PhotoDraftGrid({
  photos,
  onRemove,
  onClear,
  onAdd,
  disabled,
}: {
  photos: LocalMediaFile[];
  onRemove: (id: string) => void;
  onClear: () => void;
  onAdd: () => void;
  disabled?: boolean;
}) {
  const canAdd = photos.length < MEDIA_LIMITS.photosMax;
  return (
    <div data-slot="media-draft" className="space-y-2.5 rounded-control border border-line bg-surface-2/50 p-3">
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
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {photos.map((photo, i) => (
          <li key={photo.id} className="group/thumb relative aspect-square overflow-hidden rounded-[0.8rem] border border-line bg-surface-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.previewUrl} alt={photo.name} className="size-full object-cover" />
            <UploadOverlay photo={photo} />
            <Chip tone="overlay" className="pointer-events-none absolute bottom-1 left-1 h-5 px-1.5 text-[10px] tabular-nums">
              {i + 1}
            </Chip>
            <button
              type="button"
              aria-label={`Remove photo ${i + 1}`}
              title="Remove photo"
              disabled={disabled}
              onClick={() => onRemove(photo.id)}
              className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-overlay text-white backdrop-blur-md transition-transform hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-4"
            >
              <X />
            </button>
          </li>
        ))}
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
    </div>
  );
}

/** Progress or failure over a draft thumbnail; nothing once it's ready. */
function UploadOverlay({ photo }: { photo: LocalMediaFile }) {
  const upload = photo.upload;
  if (!upload || upload.status === "ready") return null;
  if (upload.status === "failed") {
    return (
      <div
        role="status"
        title={upload.error}
        className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-danger/75 p-1 text-center text-[10px] font-semibold text-white"
      >
        <AlertTriangle className="size-4" aria-hidden />
        <span>Failed</span>
        <span className="sr-only">{upload.error}</span>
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
