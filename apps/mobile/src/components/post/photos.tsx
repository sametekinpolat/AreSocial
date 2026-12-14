import { useState } from "react";
import { FlatList, Modal, Pressable, View, useWindowDimensions } from "react-native";
import { Image, type ImageSource } from "expo-image";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import type { PostPhoto } from "@aresocial/shared/posts";
import { Text } from "@/components/ui";
import { cx } from "@/lib/cx";
import { mediaUrl } from "@/lib/media";
import { ThemeProvider, useTheme } from "@/theme/theme-provider";
import { DoubleTapUpvote } from "./double-tap-upvote";
import { ZoomableImage } from "./zoomable-image";

/** `srcSet` ("url 480w, url 960w") as expo-image sources, so it picks the size that fits. */
export function photoSources(photo: PostPhoto): ImageSource[] {
  const fromSet = (photo.srcSet ?? "")
    .split(",")
    .map((part) => part.trim().split(/\s+/))
    .filter(([uri, w]) => uri && /^\d+w$/.test(w ?? ""))
    .map(([uri, w]) => ({ uri: mediaUrl(uri), width: Number.parseInt(w, 10) }));
  return fromSet.length ? fromSet : [{ uri: mediaUrl(photo.url), width: photo.width ?? undefined, height: photo.height ?? undefined }];
}

const altOf = (photo: PostPhoto, i: number, count: number) => photo.alt || photo.caption || `Photo ${i + 1} of ${count}`;

/**
 * Swipeable photos, like the web's carousel: a counter and dots show the
 * position, the current caption sits under it, and a tap opens the
 * full-screen viewer. A double-tap upvotes the post instead (#109).
 */
export function PhotoCarousel({ photos, onUpvote }: { photos: PostPhoto[]; onUpvote: () => void }) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [viewerAt, setViewerAt] = useState<number | null>(null);
  const count = photos.length;
  const hasCaptions = photos.some((p) => p.caption);

  return (
    <View
      accessibilityLabel={count > 1 ? `${count} photos` : "Photo"}
      className="overflow-hidden rounded-control border border-line bg-surface-2"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View style={{ aspectRatio: 4 / 3 }}>
        {width > 0 && (
          <FlatList
            data={photos}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(p) => p.id}
            onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item, index: i }) => (
              <DoubleTapUpvote
                accessible
                accessibilityRole="imagebutton"
                accessibilityLabel={`${altOf(item, i, count)}. Opens full screen`}
                onSingleTap={() => setViewerAt(i)}
                onUpvote={onUpvote}
                testID={`photo-${item.id}`}
                style={{ width, height: "100%" }}
              >
                {/* Soft backdrop from the photo itself, so any shape fills the frame. */}
                <Image source={photoSources(item)} blurRadius={24} contentFit="cover" style={{ position: "absolute", inset: 0, opacity: 0.4 }} />
                <Image source={photoSources(item)} contentFit="contain" transition={150} style={{ flex: 1 }} />
              </DoubleTapUpvote>
            )}
          />
        )}
        {count > 1 && (
          <>
            <View pointerEvents="none" className="absolute right-3 top-3 rounded-chip bg-overlay px-2.5 py-1">
              <Text className="font-body-semibold text-xs text-white">
                {index + 1}/{count}
              </Text>
            </View>
            <View pointerEvents="none" className="absolute inset-x-0 bottom-2.5 flex-row justify-center gap-1">
              {photos.map((p, i) => (
                <View key={p.id} className={cx("h-1.5 rounded-chip", i === index ? "w-3.5 bg-white" : "w-1.5 bg-white opacity-55")} />
              ))}
            </View>
          </>
        )}
      </View>
      {hasCaptions && (
        <View className="min-h-12 border-t border-line bg-surface px-3.5 py-2">
          <Text numberOfLines={2} className="font-body text-sm leading-5 text-fg-muted">
            {photos[index]?.caption ?? ""}
          </Text>
        </View>
      )}
      <PhotoViewer photos={photos} startAt={viewerAt} onClose={() => setViewerAt(null)} />
    </View>
  );
}

/** Full-screen photos, always on the dark theme like the web's viewer; swipe between them, with the full caption. */
function PhotoViewer({ photos, startAt, onClose }: { photos: PostPhoto[]; startAt: number | null; onClose: () => void }) {
  return (
    <Modal
      visible={startAt !== null}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      supportedOrientations={["portrait", "landscape"]}
    >
      {/* Gestures inside a Modal need their own root view (Android). */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider scheme="dark">{startAt !== null && <ViewerBody photos={photos} startAt={startAt} onClose={onClose} />}</ThemeProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ViewerBody({ photos, startAt, onClose }: { photos: PostPhoto[]; startAt: number; onClose: () => void }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startAt);
  const [zoomed, setZoomed] = useState(false);
  const count = photos.length;
  const caption = photos[index]?.caption;

  return (
    <View className="flex-1 bg-canvas">
      <FlatList
        data={photos}
        horizontal
        pagingEnabled
        // Dragging a zoomed photo moves it instead of swiping to the next one.
        scrollEnabled={!zoomed}
        initialScrollIndex={startAt}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(p) => p.id}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item, index: i }) => (
          <ZoomableImage
            source={photoSources(item)}
            label={altOf(item, i, count)}
            width={width}
            height={height}
            active={i === index}
            onZoomChange={setZoomed}
          />
        )}
      />
      <View className="absolute inset-x-0 top-0 flex-row items-center justify-between px-4" style={{ paddingTop: insets.top + 8 }}>
        <Text className="font-body-semibold text-sm text-fg">{count > 1 ? `${index + 1} of ${count}` : ""}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close photo"
          onPress={onClose}
          hitSlop={8}
          className="size-10 items-center justify-center rounded-chip bg-surface-2"
        >
          <X size={22} color={colors.fg} />
        </Pressable>
      </View>
      {caption ? (
        <View className="absolute inset-x-0 bottom-0 bg-surface px-5 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
          <Text className="font-body text-[15px] leading-6 text-fg">{caption}</Text>
        </View>
      ) : null}
    </View>
  );
}
