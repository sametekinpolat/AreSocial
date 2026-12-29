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

/** Answers every server action like a server from after a deploy that doesn't know it (#460). */
export async function forgetActions(page: Page) {
  await page.route(EVERYTHING, (route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"]) return route.fallback();
    return route.fulfill({ status: 404, contentType: "text/plain", headers: { "x-nextjs-action-not-found": "1" }, body: "Server action not found." });
  });
}

/** Script files that contain `text` are gone, like after a deploy that changed them (#460). */
export async function removeScripts(page: Page, text: string) {
  await page.route(EVERYTHING, async (route) => {
    if (!/\/_next\/static\/.*\.js/.test(route.request().url())) return route.fallback();
    const response = await route.fetch();
    if (!(await response.text()).includes(text)) return route.fulfill({ response });
    return route.fulfill({ status: 404, contentType: "text/plain", body: "Not Found" });
  });
}

/** Only the text editor's code contains this. `page-weight.spec.ts` checks that it still does (#422). */
export const EDITOR_CODE = "ProseMirror";

/** Holds back script files that contain `text` until the returned function is called. */
export async function holdScripts(page: Page, text: string) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(EVERYTHING, async (route) => {
    if (!/\/_next\/static\/.*\.js/.test(route.request().url())) return route.fallback();
    const response = await route.fetch();
    if ((await response.text()).includes(text)) await held;
    return route.fulfill({ response });
  });
  return release;
}

export const repair = (page: Page) => page.unroute(EVERYTHING);

/**
 * Undoes `removeScripts`, and every other route on the page. A script can still
 * be on its way through the handler, which fails the test if its route is gone.
 */
export const restoreScripts = (page: Page) => page.unrouteAll({ behavior: "wait" });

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

/**
 * Holds every server action back until `release`, which lets them through or
 * loses their answers. `waiting` resolves once an action is being held (#674).
 * The first `letThrough` actions aren't held.
 */
export async function holdActions(page: Page, letThrough = 0) {
  let seen = 0;
  let open: (how: "send" | "lose") => void = () => {};
  let arrived = () => {};
  const released = new Promise<"send" | "lose">((resolve) => (open = resolve));
  const waiting = new Promise<void>((resolve) => (arrived = resolve));
  await page.route(EVERYTHING, async (route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"]) return route.fallback();
    if (++seen <= letThrough) return route.fallback();
    arrived();
    return (await released) === "send" ? route.fallback() : route.abort("internetdisconnected");
  });
  return { waiting, release: (how: "send" | "lose" = "send") => open(how) };
}
