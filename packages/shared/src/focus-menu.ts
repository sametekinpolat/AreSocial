/**
 * Where a held item and its menu go on the screen (#461), the same on the
 * web and in the app. All numbers are distances from the top of the screen.
 */
export type FocusPlacement = {
  /** The item's copy, moved only as far as needed. */
  itemTop: number;
  /** Less than the item's own height when it wouldn't leave room for the menu: the rest is cut off. */
  itemHeight: number;
  menuTop: number;
};

/**
 * The menu goes above the item, below it when there's no room above, and
 * with no room on either side the item moves up to make some below.
 */
export function placeFocusMenu({
  item,
  menuHeight,
  gap,
  top,
  bottom,
}: {
  item: { top: number; height: number };
  menuHeight: number;
  gap: number;
  /** The part of the screen that can be used. */
  top: number;
  bottom: number;
}): FocusPlacement {
  const itemHeight = Math.max(0, Math.min(item.height, bottom - top - menuHeight - gap));
  // Partly scrolled out of view: all the way in.
  const itemTop = Math.max(top, Math.min(item.top, bottom - itemHeight));
  if (itemTop - gap - menuHeight >= top) return { itemTop, itemHeight, menuTop: itemTop - gap - menuHeight };
  const below = Math.min(itemTop, bottom - menuHeight - gap - itemHeight);
  return { itemTop: below, itemHeight, menuTop: below + itemHeight + gap };
}
