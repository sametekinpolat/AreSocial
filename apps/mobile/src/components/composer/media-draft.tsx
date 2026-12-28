import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { Camera, ImagePlus, Link2, RotateCw, Type, X, type LucideIcon } from "lucide-react-native";
import type { LocalMediaFile, MediaDraft } from "@aresocial/shared/composer";
import { normalizeHref } from "@aresocial/shared/rich-text/schema";
import { MEDIA_LIMITS } from "@aresocial/shared/validations/media";
import { LinkEmbed } from "@/components/post/media";
import { Button, Input, Sheet, Text } from "@/components/ui";
import { useLinkPreview } from "@/hooks/use-composer";
import { cx } from "@/lib/cx";
import type { PickedFile } from "@/lib/uploads";
import { useTheme } from "@/theme/theme-provider";

type Draft = MediaDraft<PickedFile>;
type Photo = LocalMediaFile<PickedFile>;

/**
 * The post's media while composing (#180), like the web's MediaDraftEditor:
 * a link embed with its live preview, or photos with upload progress,
 * retry, captions and remove.
 */
export function MediaDraftView({
  media,
  onChange,
  onUpdatePhotos,
  onAddPhotos,
  onRetryPhoto,
  disabled = false,
}: {
  media: Draft;
  onChange: (media: Draft | null) => void;
  /** Changes the photos from their latest state (captions). */
  onUpdatePhotos: (update: (photos: Photo[]) => Photo[]) => void;
  onAddPhotos: (source: "library" | "camera") => void;
  onRetryPhoto: (id: string) => void;
  disabled?: boolean;
}) {
  if (media.kind === "link") return <LinkField link={media} onChange={onChange} disabled={disabled} />;
  if (media.kind === "photos") {
    return (
      <PhotosField
        photos={media.photos}
        onRemove={(id) => {
          const rest = media.photos.filter((p) => p.id !== id);
          onChange(rest.length ? { kind: "photos", photos: rest } : null);
        }}
        onClear={() => onChange(null)}
        onCaption={(id, caption) => onUpdatePhotos((photos) => photos.map((p) => (p.id === id ? { ...p, caption } : p)))}
        onAdd={onAddPhotos}
        onRetry={onRetryPhoto}
        disabled={disabled}
      />
    );
  }
  return null;
}

function MediaHeader({
  icon: Icon,
  title,
  meta,
  onRemove,
  removeLabel,
  disabled,
}: {
  icon: LucideIcon;
  title: string;
  meta?: string;
  onRemove: () => void;
  removeLabel: string;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center gap-2">
      <View className="size-7 items-center justify-center rounded-full bg-tint-soft">
        <Icon size={14} color={colors["tint-text"]} />
      </View>
      <Text className="font-body-semibold text-sm text-fg">{title}</Text>
      {meta && <Text className="font-body text-xs text-fg-subtle">{meta}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={removeLabel}
        disabled={disabled}
        onPress={onRemove}
        hitSlop={8}
        className="ml-auto size-8 items-center justify-center rounded-full"
      >
        <X size={16} color={colors["fg-muted"]} />
      </Pressable>
    </View>
  );
}

/* ── Link ───────────────────────────────────────────────────────────────── */

function LinkField({ link, onChange, disabled }: { link: Extract<Draft, { kind: "link" }>; onChange: (media: Draft | null) => void; disabled: boolean }) {
  const { colors } = useTheme();
  const [touched, setTouched] = useState(false);
  const normalized = normalizeHref(link.url);
  const invalid = touched && link.url.trim().length > 0 && !normalized;
  const lookup = useLinkPreview(normalized, (preview) => onChange({ ...link, preview }));

  let hint = "The full link is shown on your post, with a preview when the site has one.";
  if (invalid) hint = "Enter a valid http(s) link.";
  else if (lookup.status === "none") hint = "No preview for this link. Your post shows it as a plain link.";
  else if (link.previewLocked) hint = "A moderator hid this link's preview. Your post shows the plain link.";
  else if (lookup.status === "ready" && link.noPreview) hint = "Preview removed. Your post shows the plain link.";

  return (
    <View className="gap-2 rounded-control border border-line bg-surface-2 p-3">
      <MediaHeader icon={Link2} title="Link embed" onRemove={() => onChange(null)} removeLabel="Remove link embed" disabled={disabled} />
      <Input
        accessibilityLabel="Link to embed"
        placeholder="https://example.com/article"
        value={link.url}
        autoFocus={!link.url}
        editable={!disabled}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        invalid={invalid}
        // A new link starts with no preview and the preview switched on.
        onChangeText={(url) => onChange({ kind: "link", url, ...lockedPreview(link) })}
        onBlur={() => setTouched(true)}
      />
      <View accessibilityLiveRegion="polite">
        {lookup.status === "loading" && (
          <View className="flex-row items-center gap-2 rounded-control border border-dashed border-line px-3 py-2.5">
            <ActivityIndicator size="small" color={colors["fg-muted"]} />
            <Text className="font-body text-xs text-fg-muted">Getting a preview…</Text>
          </View>
        )}
        {lookup.status === "ready" && normalized && !link.previewLocked && (
          <View className="gap-1.5">
            {!link.noPreview && <LinkEmbed url={normalized} preview={lookup.preview} />}
            <Button
              size="sm"
              variant="ghost"
              icon={link.noPreview ? RotateCw : X}
              disabled={disabled}
              className="self-start"
              onPress={() => onChange({ ...link, noPreview: !link.noPreview })}
            >
              {link.noPreview ? "Show preview" : "Remove preview"}
            </Button>
          </View>
        )}
      </View>
      <Text className={cx("font-body text-xs", invalid ? "text-danger" : "text-fg-muted")}>{hint}</Text>
    </View>
  );
}

/* ── Photos ─────────────────────────────────────────────────────────────── */

function PhotosField({
  photos,
  onRemove,
  onClear,
  onCaption,
  onAdd,
  onRetry,
  disabled,
}: {
  photos: Photo[];
  onRemove: (id: string) => void;
  onClear: () => void;
  onCaption: (id: string, caption: string) => void;
  onAdd: (source: "library" | "camera") => void;
  onRetry: (id: string) => void;
  disabled: boolean;
}) {
  const [captioning, setCaptioning] = useState<string | null>(null);
  const full = photos.length >= MEDIA_LIMITS.photosMax;
  const editing = photos.find((p) => p.id === captioning);

  return (
    <View className="gap-2 rounded-control border border-line bg-surface-2 p-3">
      <MediaHeader
        icon={ImagePlus}
        title="Photos"
        meta={`${photos.length} / ${MEDIA_LIMITS.photosMax}`}
        onRemove={onClear}
        removeLabel="Remove all photos"
        disabled={disabled}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2" keyboardShouldPersistTaps="handled">
        {photos.map((photo, i) => (
          <Thumbnail
            key={photo.id}
            photo={photo}
            label={`Photo ${i + 1}`}
            onRemove={() => onRemove(photo.id)}
            onCaption={() => setCaptioning(photo.id)}
            onRetry={() => onRetry(photo.id)}
            disabled={disabled}
          />
        ))}
        {!full && (
          <View className="gap-2">
            <AddTile icon={ImagePlus} label="Add photos" onPress={() => onAdd("library")} disabled={disabled} />
            <AddTile icon={Camera} label="Take a photo" onPress={() => onAdd("camera")} disabled={disabled} />
          </View>
        )}
      </ScrollView>
      <Text className="font-body text-xs text-fg-subtle">Tap the T on a photo to add a caption.</Text>
      <CaptionSheet
        photo={editing ?? null}
        onClose={() => setCaptioning(null)}
        onSave={(caption) => {
          if (editing) onCaption(editing.id, caption);
          setCaptioning(null);
        }}
      />
    </View>
  );
}

const TILE = 104;

function AddTile({ icon: Icon, label, onPress, disabled }: { icon: LucideIcon; label: string; onPress: () => void; disabled: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{ width: TILE, height: (TILE - 8) / 2 }}
      className={cx("items-center justify-center rounded-control border border-dashed border-line-strong", disabled && "opacity-50")}
    >
      <Icon size={18} color={colors["fg-muted"]} />
    </Pressable>
  );
}

function Thumbnail({
  photo,
  label,
  onRemove,
  onCaption,
  onRetry,
  disabled,
}: {
  photo: Photo;
  label: string;
  onRemove: () => void;
  onCaption: () => void;
  onRetry: () => void;
  disabled: boolean;
}) {
  const upload = photo.upload;
  const hasCaption = !!photo.caption?.trim();
  const failed = upload?.status === "failed";
  return (
    <View style={{ width: TILE, height: TILE }} className="overflow-hidden rounded-control bg-surface-3">
      <Image source={{ uri: photo.previewUrl }} style={{ width: TILE, height: TILE }} contentFit="cover" accessibilityLabel={photo.caption || label} />
      <UploadOverlay upload={upload} label={label} onRetry={photo.file ? onRetry : undefined} disabled={disabled} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={hasCaption ? `Edit caption of ${label}` : `Add a caption to ${label}`}
        disabled={disabled}
        onPress={onCaption}
        // The tile cuts off its outer sides, so it grows inwards; a failed upload has Retry there.
        hitSlop={{ bottom: 4, left: 4, top: failed ? 0 : 12, right: failed ? 0 : 12 }}
        className={cx("absolute bottom-1 left-1 size-7 items-center justify-center rounded-full", hasCaption ? "bg-tint" : "bg-overlay")}
      >
        <Type size={14} color="#fff" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${label}`}
        disabled={disabled}
        onPress={onRemove}
        hitSlop={{ top: 4, right: 4, bottom: 12, left: 12 }}
        className="absolute right-1 top-1 size-7 items-center justify-center rounded-full bg-overlay"
      >
        <X size={14} color="#fff" />
      </Pressable>
    </View>
  );
}

function UploadOverlay({
  upload,
  label,
  onRetry,
  disabled,
}: {
  upload: Photo["upload"];
  label: string;
  onRetry?: () => void;
  disabled: boolean;
}) {
  if (!upload || upload.status === "ready") return null;
  if (upload.status === "failed") {
    return (
      <View className="absolute inset-0 items-center justify-center gap-1 bg-overlay p-1">
        <Text numberOfLines={2} className="text-center font-body text-[11px] text-white">
          {upload.error}
        </Text>
        {onRetry && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Retry ${label}`}
            disabled={disabled}
            onPress={onRetry}
            hitSlop={{ top: 13, bottom: 7 }}
            className="flex-row items-center gap-1 rounded-full bg-white px-2.5 py-1"
          >
            <RotateCw size={12} color="#000" />
            <Text className="font-body-semibold text-[11px] text-black">Retry</Text>
          </Pressable>
        )}
      </View>
    );
  }
  const text = upload.status === "uploading" ? `${Math.round(upload.progress * 100)}%` : "Processing";
  return (
    <View
      accessibilityLabel={`${label}: ${upload.status === "uploading" ? `uploading, ${text}` : "processing"}`}
      className="absolute inset-0 items-center justify-center gap-1 bg-overlay"
    >
      <ActivityIndicator size="small" color="#fff" />
      <Text className="font-body-semibold text-[11px] text-white">{text}</Text>
    </View>
  );
}

function CaptionSheet({ photo, onClose, onSave }: { photo: Photo | null; onClose: () => void; onSave: (caption: string) => void }) {
  const [value, setValue] = useState("");
  const [shownFor, setShownFor] = useState<string | null>(null);
  // Start from the photo's caption each time the sheet opens for it.
  if ((photo?.id ?? null) !== shownFor) {
    setShownFor(photo?.id ?? null);
    setValue(photo?.caption ?? "");
  }
  const over = value.trim().length > MEDIA_LIMITS.captionMax;
  return (
    <Sheet open={!!photo} onClose={onClose} title="Caption">
      <Input
        accessibilityLabel="Caption"
        placeholder="Say something about this photo"
        value={value}
        onChangeText={setValue}
        invalid={over}
        autoFocus
        onSubmitEditing={() => !over && onSave(value.trim())}
      />
      <Text className={cx("self-end font-body text-xs", over ? "text-danger" : "text-fg-subtle")}>
        {value.trim().length} / {MEDIA_LIMITS.captionMax}
      </Text>
      <Button block disabled={over} onPress={() => onSave(value.trim())}>
        Save caption
      </Button>
    </Sheet>
  );
}

/** A preview a moderator hid stays off when the author edits the link (#104). */
function lockedPreview(link: { previewLocked?: boolean }) {
  return link.previewLocked ? { noPreview: true, previewLocked: true } : {};
}
