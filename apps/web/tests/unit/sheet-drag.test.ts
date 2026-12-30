import { describe, expect, it } from "vitest";
import { canDragSheet } from "@/components/ui/sheet";

/** When a finger may drag a bottom sheet closed (#382). The browser tests send the touches. */

type Fake = {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
  parentElement: Fake | null;
  closest: (selector: string) => Fake | null;
};

const BOX_HEIGHT = 300;

/** page > sheet > box > item, each scrolled by the given distance. `content` is the height of what's in the box. */
function tree(
  { content = BOX_HEIGHT, ...scrolled }: { page?: number; sheet?: number; box?: number; content?: number } = {},
  inTextField = false
) {
  const make = (scrollTop: number, parentElement: Fake | null): Fake => ({
    scrollTop,
    clientHeight: BOX_HEIGHT,
    scrollHeight: content,
    parentElement,
    closest: () => null,
  });
  const page = make(scrolled.page ?? 0, null);
  const sheet = make(scrolled.sheet ?? 0, page);
  const box = make(scrolled.box ?? 0, sheet);
  const item = make(0, box);
  item.closest = (selector) => (selector.includes("sheet-body") ? box : inTextField ? item : null);
  return { item: item as unknown as Element, sheet: sheet as unknown as Element };
}

const canDrag = (...args: Parameters<typeof tree>) => {
  const { item, sheet } = tree(...args);
  return canDragSheet(item, sheet);
};

describe("canDragSheet", () => {
  it("allows a drag when nothing is scrolled", () => {
    expect(canDrag()).toBe(true);
  });

  it("allows a drag that starts on the sheet itself", () => {
    const { sheet } = tree();
    expect(canDragSheet(sheet, sheet)).toBe(true);
  });

  it("refuses while the sheet is scrolled", () => {
    expect(canDrag({ sheet: 1 })).toBe(false);
  });

  it("refuses while a box inside it is scrolled", () => {
    expect(canDrag({ box: 40 })).toBe(false);
  });

  it("allows it when only the page behind the sheet is scrolled", () => {
    expect(canDrag({ page: 900 })).toBe(true);
  });

  it("allows it during iOS's bounce above the top", () => {
    expect(canDrag({ sheet: -12 })).toBe(true);
  });

  it("refuses on content that doesn't fit, even at its top", () => {
    expect(canDrag({ content: BOX_HEIGHT + 100 })).toBe(false);
  });

  it("allows it when the content only seems too tall by a rounded pixel", () => {
    expect(canDrag({ content: BOX_HEIGHT + 1 })).toBe(true);
  });

  it("allows a drag from outside the content of a long sheet", () => {
    const { sheet } = tree({ box: 40, content: BOX_HEIGHT + 100 });
    expect(canDragSheet(sheet, sheet)).toBe(true);
  });

  it("refuses in a text field", () => {
    expect(canDrag({}, true)).toBe(false);
  });
});
