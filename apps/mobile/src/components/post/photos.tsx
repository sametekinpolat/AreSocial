import { useState, type ReactNode } from "react";
import { FlatList, Modal, Platform, Pressable, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import type { PostPhoto } from "@aresocial/shared/posts";
import { Text, ToastViewport } from "@/components/ui";
import { cx } from "@/lib/cx";
import { fittingFile, fullSizeFile, previewFile } from "@/lib/media";
import { ThemeProvider, useTheme } from "@/theme/theme-provider";
import { useDoubleTapPress } from "./double-tap-upvote";
import { ZoomableImage } from "./zoomable-image";

/** Height of the card's photo strip, as a share of its width. */
const STRIP_RATIO = 3 / 4;

/** Starts with one photo and keeps only the nearby ones, instead of 10 on each side (#431). */
const NEARBY_ONLY = { initialNumToRender: 1, windowSize: 3 } as const;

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
      <View style={{ aspectRatio: 1 / STRIP_RATIO }}>
        {width > 0 && (
          <FlatList
            {...NEARBY_ONLY}
            data={photos}
            horizontal
            pagingEnabled
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(p) => p.id}
            onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item, index: i }) => (
              <PhotoButton label={altOf(item, i, count)} width={width} onOpen={() => setViewerAt(i)} onUpvote={onUpvote}>
                <SlidePhoto photo={item} width={width} active={i === index} />
              </PhotoButton>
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
      <PhotoViewer photos={photos} cardWidth={width} startAt={viewerAt} onClose={() => setViewerAt(null)} />
    </View>
  );
}

/**
 * A photo in the card: a tap opens it, a double-tap upvotes. Screen readers
 * open it at once, without the double-tap's wait (#706): VoiceOver through
 * `onAccessibilityTap`, TalkBack through the "activate" action, which iOS
 * would list as an extra custom action.
 */
function PhotoButton({
  label,
  width,
  onOpen,
  onUpvote,
  children,
}: {
  label: string;
  width: number;
  onOpen: () => void;
  onUpvote: () => void;
  children: ReactNode;
}) {
  const { ref, onPressIn, onPress, burst } = useDoubleTapPress({ onDouble: onUpvote, onSingle: onOpen });
  return (
    <Pressable
      ref={ref}
      onPressIn={onPressIn}
      onPress={onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel={`${label}. Opens full screen`}
      onAccessibilityTap={onOpen}
      accessibilityActions={Platform.OS === "android" ? [{ name: "activate" }] : undefined}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === "activate" && onOpen()}
      style={{ width, height: "100%" }}
    >
      {children}
      {burst}
    </Pressable>
  );
}

const cardFile = (photo: PostPhoto, width: number) => fittingFile(photo, { width, height: width * STRIP_RATIO });

/**
 * One photo in the card (#431). Its smallest file loads first, for the
 * backdrop and as a preview. The sharp file waits for that, so the two don't
 * compete on a slow connection and no file is requested twice at once, and it
 * loads only once the photo has been on screen.
 */
function SlidePhoto({ photo, width, active }: { photo: PostPhoto; width: number; active: boolean }) {
  const [ready, setReady] = useState(false);
  const [seen, setSeen] = useState(active);
  if (active && !seen) setSeen(true);
  const preview = previewFile(photo);

  return (
    <>
      {/* Soft backdrop from the photo itself, so any shape fills the frame. */}
      <Image
        testID={`photo-${photo.id}-backdrop`}
        source={preview}
        blurRadius={24}
        contentFit="cover"
        onLoad={() => setReady(true)}
        // The sharp photo still loads when the small file can't.
        onError={() => setReady(true)}
        style={{ position: "absolute", inset: 0, opacity: 0.4 }}
      />
      {ready && (
        <Image
          testID={`photo-${photo.id}-image`}
          source={seen ? cardFile(photo, width) : preview}
          placeholder={preview}
          placeholderContentFit="contain"
          contentFit="contain"
          transition={150}
          style={{ flex: 1 }}
        />
      )}
    </>
  );
}

/** Full-screen photos, always on the dark theme like the web's viewer; swipe between them, or down to close, with the full caption. */
function PhotoViewer({
  photos,
  cardWidth,
  startAt,
  onClose,
}: {
  photos: PostPhoto[];
  /** The card's width, to start from the file it already loaded. */
  cardWidth: number;
  startAt: number | null;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={startAt !== null}
      // The page behind shows through while a photo is pulled down.
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
      supportedOrientations={["portrait", "landscape"]}
    >
      {/* Gestures inside a Modal need their own root view (Android). */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider scheme="dark">
          {startAt !== null && <ViewerBody photos={photos} cardWidth={cardWidth} startAt={startAt} onClose={onClose} />}
        </ThemeProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ViewerBody({ photos, cardWidth, startAt, onClose }: { photos: PostPhoto[]; cardWidth: number; startAt: number; onClose: () => void }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startAt);
  const [zoomed, setZoomed] = useState(false);
  // Turning the phone changes the slides' width, so the list starts again at the current photo, not zoomed.
  const [list, setList] = useState({ width, startAt });
  if (list.width !== width) {
    setList({ width, startAt: index });
    setZoomed(false);
  }
  const count = photos.length;
  const caption = photos[index]?.caption;
  const drag = useSharedValue(0);
  const backdrop = useAnimatedStyle(() => ({ opacity: Math.max(0.3, 1 - drag.get() / 400) }));
  const controls = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - drag.get() / 60) }));

  return (
    <View className="flex-1" accessibilityViewIsModal>
      <Animated.View style={backdrop} className="absolute inset-0 bg-canvas" />
      <FlatList
        key={list.width}
        {...NEARBY_ONLY}
        data={photos}
        horizontal
        pagingEnabled
        // Dragging a zoomed photo moves it instead of swiping to the next one.
        scrollEnabled={!zoomed}
        initialScrollIndex={list.startAt}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(p) => p.id}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item, index: i }) => (
          <ZoomableImage
            preview={i === startAt ? cardFile(item, cardWidth) : previewFile(item)}
            source={fittingFile(item, { width, height })}
            fullSize={fullSizeFile(item)}
            photoRatio={item.width && item.height ? item.width / item.height : null}
            label={altOf(item, i, count)}
            width={width}
            height={height}
            active={i === index}
            drag={drag}
            onZoomChange={setZoomed}
            onClose={onClose}
          />
        )}
      />
      <Animated.View
        className="absolute inset-x-0 top-0 flex-row items-center justify-between px-4"
        style={[controls, { paddingTop: insets.top + 8 }]}
      >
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
      </Animated.View>
      {caption ? (
        <Animated.View className="absolute inset-x-0 bottom-0 bg-surface px-5 pt-3" style={[controls, { paddingBottom: insets.bottom + 12 }]}>
          <Text className="font-body text-[15px] leading-6 text-fg">{caption}</Text>
        </Animated.View>
      ) : null}
      {/* Below the Close button. */}
      <ToastViewport top={insets.top + 48} />
    </View>
  );
}
