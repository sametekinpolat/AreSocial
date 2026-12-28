import { describe, expect, it } from "vitest";
import { canDragSheet } from "@/components/ui/sheet";

/** When a finger may drag a bottom sheet closed (#382). The browser tests send the touches. */

type Fake = { scrollTop: number; parentElement: Fake | null; closest: () => Fake | null };

/** page > sheet > box > item, each scrolled by the given distance. */
function tree(scrolled: { page?: number; sheet?: number; box?: number } = {}, inTextField = false) {
  const make = (scrollTop: number, parentElement: Fake | null): Fake => ({ scrollTop, parentElement, closest: () => null });
  const page = make(scrolled.page ?? 0, null);
  const sheet = make(scrolled.sheet ?? 0, page);
  const box = make(scrolled.box ?? 0, sheet);
  const item = make(0, box);
  if (inTextField) item.closest = () => item;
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

  it("refuses in a text field", () => {
    expect(canDrag({}, true)).toBe(false);
  });
});
