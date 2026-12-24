import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import {
  Platform,
  type FlatList,
  type FlatListProps,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from "react-native";
import { KeyboardChatScrollView, KeyboardEvents } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Lists with a text field under them that rides on the keyboard (#562): the
 * chat and a post's comments. The keyboard lies over the list instead of
 * shrinking it, so the content moves up by as much as the field does.
 */

/** A FlatList's `renderScrollComponent` that moves the content with the keyboard. */
export function useKeyboardScroll() {
  const { bottom } = useSafeAreaInsets();
  return useCallback(
    // `inverted` comes with the list's props. The field gives its safe-area padding back when it rises.
    (props: ScrollViewProps) => <KeyboardChatScrollView {...props} offset={bottom} keyboardLiftBehavior="always" />,
    [bottom]
  );
}

/**
 * Keeps an inverted list at its newest item, within `within` of it; further up
 * it stays in place. On an iPhone the newest item rests at a negative offset
 * while the keyboard is open, but React Native's own following scrolls to 0,
 * behind the keyboard. So there the list is left alone near the newest item
 * (new ones then push the rest up), and held in place without following further up.
 */
export function useFollowNewest(list: RefObject<FlatList | null>, within: number) {
  const { bottom } = useSafeAreaInsets();
  /** How far the open keyboard lifts the content; always 0 on Android, where offsets don't change. */
  const lift = useRef(0);
  const y = useRef(0);
  const [position, setPosition] = useState<"closed" | "near" | "away">("closed");

  const update = useCallback(
    () => setPosition(lift.current === 0 ? "closed" : y.current <= within - lift.current ? "near" : "away"),
    [within]
  );
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const lifted = (by: number) => {
      lift.current = Math.max(by, 0);
      update();
    };
    const show = KeyboardEvents.addListener("keyboardWillShow", (e) => lifted(e.height - bottom));
    const hide = KeyboardEvents.addListener("keyboardWillHide", () => lifted(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [bottom, update]);

  const maintainVisibleContentPosition: FlatListProps<unknown>["maintainVisibleContentPosition"] =
    position === "closed"
      ? { minIndexForVisible: 0, autoscrollToTopThreshold: within }
      : position === "away"
        ? { minIndexForVisible: 0 }
        : undefined;

  return {
    listProps: {
      maintainVisibleContentPosition,
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        y.current = e.nativeEvent.contentOffset.y;
        update();
      },
    },
    toNewest: () => list.current?.scrollToOffset({ offset: 0 - lift.current, animated: false }),
  };
}

/**
 * Keeps one row right above the field while the keyboard is open, also as the
 * field grows, until the list is dragged. `index` is -1 for none.
 */
export function useRevealRow(list: RefObject<FlatList | null>, index: number, key: string | null) {
  const { bottom } = useSafeAreaInsets();
  const lift = useRef(0);
  const listHeight = useRef(0);
  const rowHeights = useRef(new Map<string, number>());
  const dragged = useRef(false);

  const reveal = () => {
    const height = key === null ? undefined : rowHeights.current.get(key);
    if (index < 0 || height === undefined || dragged.current || lift.current === 0) return;
    // From the top of the list, because the list itself doesn't know about the keyboard.
    list.current?.scrollToIndex({ index, viewPosition: 0, viewOffset: listHeight.current - lift.current - height, animated: true });
  };
  const latest = useRef(reveal);
  useEffect(() => {
    latest.current = reveal;
  });

  useEffect(() => {
    dragged.current = false;
    latest.current();
  }, [key]);
  useEffect(() => {
    // Once it's open: while it moves, the keyboard sets the scroll position itself.
    const show = KeyboardEvents.addListener("keyboardDidShow", (e) => {
      lift.current = Math.max(e.height - bottom, 0);
      latest.current();
    });
    const hide = KeyboardEvents.addListener("keyboardWillHide", () => {
      lift.current = 0;
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [bottom]);

  return {
    listProps: {
      onLayout: (e: LayoutChangeEvent) => {
        listHeight.current = e.nativeEvent.layout.height;
        latest.current();
      },
      onScrollBeginDrag: () => {
        dragged.current = true;
      },
    },
    onRowLayout: (rowKey: string, e: LayoutChangeEvent) => void rowHeights.current.set(rowKey, e.nativeEvent.layout.height),
  };
}
