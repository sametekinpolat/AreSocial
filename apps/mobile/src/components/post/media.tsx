import { useState } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { ArrowUpRight, Link2, Play } from "lucide-react-native";
import type { LinkPreview, PostMedia, PostVideo } from "@aresocial/shared/posts";
import { Text } from "@/components/ui";
import { hostOf, isWebLink, openLink } from "@/lib/links";
import { mediaUrl } from "@/lib/media";
import { useTheme } from "@/theme/theme-provider";
import { PhotoCarousel } from "./photos";

/**
 * A post's media, like the web's PostMediaView: photos, a video or a link.
 * Double-tapping photos upvotes the post (#109); a video or link already
 * does something on the first tap, so they don't.
 */
export function PostMediaView({ media, onUpvote }: { media: PostMedia; onUpvote: () => void }) {
  switch (media.kind) {
    case "photos":
      return media.photos.length ? <PhotoCarousel photos={media.photos} onUpvote={onUpvote} /> : null;
    case "video":
      return <PostVideoPlayer video={media.video} />;
    case "link":
      return <LinkEmbed url={media.url} preview={media.preview} />;
  }
}

/**
 * The poster with a play button; the video loads only when played, so
 * scrolling the feed doesn't download every video.
 */
export function PostVideoPlayer({ video }: { video: PostVideo }) {
  const { colors } = useTheme();
  const [playing, setPlaying] = useState(false);
  if (!video.url) return null;
  return (
    <View className="overflow-hidden rounded-control border border-line bg-surface-2" style={{ aspectRatio: 16 / 9 }}>
      {playing ? (
        <Player url={mediaUrl(video.url)} />
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Play video" onPress={() => setPlaying(true)} className="flex-1">
          {video.posterUrl && <Image source={{ uri: mediaUrl(video.posterUrl) }} contentFit="cover" style={{ position: "absolute", inset: 0 }} />}
          <View className="flex-1 items-center justify-center">
            <View className="size-14 items-center justify-center rounded-chip bg-overlay">
              <Play size={26} color={colors["fg-inverse"]} fill={colors["fg-inverse"]} />
            </View>
          </View>
        </Pressable>
      )}
    </View>
  );
}

function Player({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return <VideoView player={player} nativeControls contentFit="contain" allowsPictureInPicture={false} style={{ flex: 1 }} />;
}

/**
 * A link post, like the web's LinkEmbed: always shows the full address. With
 * a preview image it's a softly blurred picture with a "Link" badge, so it
 * isn't mistaken for a photo; without one, a compact row. Opens in the
 * in-app browser.
 */
export function LinkEmbed({ url, preview }: { url: string; preview: LinkPreview | null }) {
  const { colors } = useTheme();
  const host = preview?.siteName || hostOf(url);
  const open = isWebLink(url) ? () => void openLink(url, colors) : undefined;
  const label = `Open link ${url}`;

  if (preview?.imageUrl) {
    return (
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={label}
        onPress={open}
        disabled={!open}
        className="overflow-hidden rounded-control border border-line bg-surface-2"
      >
        <Image source={{ uri: mediaUrl(preview.imageUrl) }} blurRadius={2} contentFit="cover" style={{ aspectRatio: 1.91 }} />
        <View className="absolute right-3 top-3 flex-row items-center gap-1 rounded-chip bg-overlay px-2.5 py-1">
          <Link2 size={13} color="#ffffff" />
          <Text className="font-body-semibold text-xs text-white">Link</Text>
        </View>
        <View className="absolute inset-x-0 bottom-0 gap-0.5 bg-overlay px-3.5 pb-3 pt-2.5">
          {preview.title && (
            <Text numberOfLines={2} className="font-body-semibold text-[15px] leading-5 text-white">
              {preview.title}
            </Text>
          )}
          <Text numberOfLines={2} className="font-body-medium text-xs text-white">
            {url} ↗
          </Text>
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={open}
      disabled={!open}
      className="flex-row items-center gap-3 rounded-control border border-line bg-surface-2 p-3 active:bg-tint-softer"
    >
      <View className="size-10 items-center justify-center rounded-control bg-tint-soft">
        <Link2 size={20} color={colors["tint-text"]} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={1} className="font-body text-xs text-fg-muted">
          {host}
        </Text>
        {preview?.title && (
          <Text numberOfLines={2} className="font-body-semibold text-sm text-fg">
            {preview.title}
          </Text>
        )}
        <Text numberOfLines={2} className={preview?.title ? "font-body text-sm text-tint-text" : "font-body-semibold text-sm text-tint-text"}>
          {url}
        </Text>
      </View>
      <ArrowUpRight size={16} color={colors["fg-subtle"]} />
    </Pressable>
  );
}
