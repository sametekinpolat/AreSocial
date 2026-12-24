import { describe, expect, it } from "vitest";
import { placeFocusMenu } from "../src/focus-menu";

const place = (top: number, height: number) =>
  placeFocusMenu({ item: { top, height }, menuHeight: 100, gap: 10, top: 50, bottom: 800 });

describe("placeFocusMenu (#461)", () => {
  it("puts the menu above the item, or below when there's no room above", () => {
    expect(place(400, 60)).toEqual({ itemTop: 400, itemHeight: 60, menuTop: 290 });
    expect(place(60, 60)).toEqual({ itemTop: 60, itemHeight: 60, menuTop: 130 });
  });

  it("moves an item that is partly out of view all the way in", () => {
    expect(place(-20, 60)).toEqual({ itemTop: 50, itemHeight: 60, menuTop: 120 });
    expect(place(780, 60)).toEqual({ itemTop: 740, itemHeight: 60, menuTop: 630 });
  });

  it("keeps both on screen for items of any height and place", () => {
    for (let height = 10; height < 3000; height += 70) {
      for (let top = -2500; top < 900; top += 90) {
        const { itemTop, itemHeight, menuTop } = place(top, height);
        expect(itemTop).toBeGreaterThanOrEqual(50);
        expect(itemTop + itemHeight).toBeLessThanOrEqual(800);
        expect(menuTop).toBeGreaterThanOrEqual(50);
        expect(menuTop + 100).toBeLessThanOrEqual(800);
        expect(menuTop + 100 <= itemTop || menuTop >= itemTop + itemHeight).toBe(true);
      }
    }
  });
});
