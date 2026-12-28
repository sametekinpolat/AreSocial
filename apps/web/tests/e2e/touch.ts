import type { Locator, Page } from "@playwright/test";

export type Point = { x: number; y: number };

/**
 * Moves a real finger down (or right, with `axis: "x"`) by `distance`, or
 * through several distances in one touch, then lifts it or has the phone
 * interrupt it. Needs `hasTouch`.
 */
export async function swipe(
  page: Page,
  from: Point,
  distance: number | number[],
  { end = "touchEnd", axis = "y" }: { end?: "touchEnd" | "touchCancel"; axis?: "x" | "y" } = {}
) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", at?: Point) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
  const at = { ...from };
  await send("touchStart", at);
  for (const part of [distance].flat()) {
    const start = at[axis];
    for (let step = 1; step <= 10; step++) {
      at[axis] = start + (part * step) / 10;
      await send("touchMove", at);
    }
  }
  await send(end);
  await cdp.detach();
}

export async function centre(item: Locator): Promise<Point> {
  const box = (await item.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
