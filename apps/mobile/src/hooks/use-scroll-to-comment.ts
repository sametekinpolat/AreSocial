import { useCallback, useEffect, useRef, type ComponentRef, type RefObject } from "react";
import { AccessibilityInfo, type FlatList, type View } from "react-native";

/** Time for rows and a header that just changed to be measured. */
const SETTLE_MS = 100;
/** Each try draws and measures more rows, so far-off comments take a few. */
const MAX_TRIES = 30;

/**
 * Scrolls a post's list to a comment: one just sent, or the one a link asked
 * for (`linkedIndex`, -1 for none; #419). The linked one is lined up again
 * when the post above it changes height (its full text and photos load
 * later), until the list is touched. `linkedMark` goes on it, for the screen
 * reader's focus. A new `visit` (another link, or a tapped push, #489) starts
 * over on the same screen.
 */
export function useScrollToComment(list: RefObject<FlatList | null>, linkedIndex: number, visit: string) {
  const linkedMark = useRef<ComponentRef<typeof View>>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tries = useRef(0);
  const landed = useRef(false);
  /** The reader has moved on, so the linked comment's place is no longer kept. */
  const released = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = useCallback(
    (index: number, animated: boolean) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (landed.current || !linkedMark.current) return;
        landed.current = true;
        AccessibilityInfo.sendAccessibilityEvent(linkedMark.current, "focus");
      }, SETTLE_MS);
      // May call `onScrollToIndexFailed`, which replaces the timer.
      list.current?.scrollToIndex({ index, viewPosition: 0.3, animated });
    },
    [list]
  );

  const toLinked = useCallback(() => {
    if (linkedIndex < 0 || released.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      tries.current = 0;
      go(linkedIndex, false);
    }, SETTLE_MS);
  }, [go, linkedIndex]);
  useEffect(() => {
    // The last visit's scroll may be for a row that is gone.
    clearTimeout(timer.current);
    landed.current = false;
    released.current = false;
  }, [visit]);
  useEffect(toLinked, [toLinked, visit]);

  return {
    linkedMark,
    /** The post above the comments has a new height. */
    onHeaderLayout: toLinked,
    /** The list is touched. Before the linked comment was reached, that doesn't count. */
    release: () => {
      released.current ||= landed.current;
    },
    toSent: (index: number) => {
      released.current = true;
      tries.current = 0;
      go(index, true);
    },
    /** The row isn't measured yet: go to the last one that is, which draws the next ones, and try again. */
    onScrollToIndexFailed: ({ index, highestMeasuredFrameIndex }: { index: number; highestMeasuredFrameIndex: number }) => {
      clearTimeout(timer.current);
      if (++tries.current > MAX_TRIES) return;
      if (highestMeasuredFrameIndex >= 0) list.current?.scrollToIndex({ index: highestMeasuredFrameIndex, animated: false });
      timer.current = setTimeout(() => go(index, false), SETTLE_MS);
    },
  };
}
