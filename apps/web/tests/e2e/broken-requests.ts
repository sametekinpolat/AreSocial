import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

/** Helpers for #370: making requests fail, and checking that the page stays. */

const EVERYTHING = "**/*";

/** Makes every server action fail: without a connection, or with a proxy's error page. */
export async function breakRequests(page: Page, how: "offline" | "bad gateway" = "offline") {
  await page.route(EVERYTHING, (route) => {
    const request = route.request();
    const headers = request.headers();
    // Without a connection a refresh fails too, and Next then leaves the page.
    if (how === "offline" && headers["rsc"]) return route.abort("internetdisconnected");
    if (request.method() !== "POST" || !headers["next-action"]) return route.fallback();
    if (how === "offline") return route.abort("internetdisconnected");
    return route.fulfill({ status: 502, contentType: "text/html", body: "<h1>Bad gateway</h1>" });
  });
}
export const repair = (page: Page) => page.unroute(EVERYTHING);

/** Marks the loaded document, so a reload or full navigation is noticed. */
export const mark = (page: Page) => page.evaluate(() => void ((window as { samePage?: boolean }).samePage = true));

export async function expectSamePage(page: Page) {
  expect(await page.evaluate(() => (window as { samePage?: boolean }).samePage)).toBe(true);
  await expect(page.getByText("We couldn't load this page", { exact: false })).toHaveCount(0);
}

export async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await mark(page);
}
