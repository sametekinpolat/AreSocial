import type { Page } from "@playwright/test";
import { USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test, visible } from "./fixtures";

/**
 * #604: a thin bar says when you're offline or AreSocial can't be reached,
 * and goes away by itself. The page's clock is moved by hand, so no test
 * waits out the real minutes.
 */
const OFFLINE = "You're offline. Reconnecting…";
const UNREACHABLE = "Can't reach AreSocial. Reconnecting…";
const OUTDATED = " This page may be out of date.";
const BACK = "Back online";

const bar = (page: Page) => page.locator('[data-slot="connection-bar"]');
const seconds = (page: Page, n: number) => page.clock.fastForward(n * 1000);

/** The page has read every answer it got so far, which the test sees earlier: a request made after them has been answered too. */
const caughtUp = (page: Page) => page.evaluate(async () => void (await (await fetch("/api/auth/session")).text()));

/** Opens a page with a clock that can be moved, and collects everything a screen reader is told about the connection. */
async function open(page: Page, path: string, live = true) {
  const said: string[] = [];
  await page.exposeFunction("connectionSays", (text: string) => said.push(text));
  await page.clock.install();
  const connected = live ? page.waitForResponse((r) => r.url().endsWith("/api/stream")) : null;
  await page.goto(path);
  await connected;
  await bar(page).evaluate((el) => {
    const status = el.previousElementSibling!;
    const { connectionSays } = window as unknown as { connectionSays: (text: string) => void };
    new MutationObserver(() => status.textContent && connectionSays(status.textContent)).observe(status, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  return said;
}

/** Every request for the live connection or its checks from now on fails: with a proxy's error, or without any answer. */
async function breakServer(page: Page, how: "bad gateway" | "no answer") {
  await page.route(/\/api\/(stream|unread)$/, (route) =>
    how === "bad gateway" ? route.fulfill({ status: 502, contentType: "text/html", body: "<h1>Bad gateway</h1>" }) : undefined
  );
}

/** Moves the clock on until the bar shows, for a failure that itself takes real time. */
const untilShown = (page: Page, text: string) =>
  expect(async () => {
    await seconds(page, 5);
    await expect(bar(page)).toContainText(text, { timeout: 500 });
    await expect(bar(page)).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 20_000 });

for (const [size, viewport] of [
  ["phone", { width: 360, height: 740 }],
  ["desktop", { width: 1280, height: 800 }],
] as const) {
  test.describe(`on a ${size}`, () => {
    test.use({ viewport });

    test.describe("signed in", () => {
      test.use(as("member"));

      test("offline shows after 5 seconds, is said once, and goes away when the connection is back", async ({ page, context }) => {
        const said = await open(page, "/");

        // A short drop shows nothing.
        await context.setOffline(true);
        await seconds(page, 3);
        const checked = page.waitForResponse((r) => r.url().endsWith("/api/unread") && r.ok());
        await context.setOffline(false);
        await checked;
        await caughtUp(page);
        await seconds(page, 10);
        await expect(bar(page)).toBeHidden();
        expect(said).toEqual([]);

        await context.setOffline(true);
        await seconds(page, 3);
        await expect(bar(page)).toBeHidden();
        await seconds(page, 3);
        await expect(bar(page)).toBeVisible();
        await expect(bar(page)).toHaveText(OFFLINE);
        // Retries and failed checks aren't said again.
        for (let i = 0; i < 4; i++) await seconds(page, 60);
        await expect(bar(page)).toHaveText(OFFLINE);

        await context.setOffline(false);
        await expect(bar(page)).toHaveText(BACK);
        await seconds(page, 4);
        await expect(bar(page)).toBeHidden();
        expect(said).toEqual([OFFLINE + OUTDATED, BACK]);
      });

      test("a server that doesn't answer shows after a minute", async ({ page }) => {
        // The live connection breaks at once, the checks get no answer.
        await breakServer(page, "no answer");
        await page.route("**/api/stream", (route) => route.abort());
        const said = await open(page, "/", false);
        await expect(visible(page.getByRole("main"))).toBeVisible();
        await seconds(page, 50);
        await expect(bar(page)).toBeHidden();
        await untilShown(page, UNREACHABLE);

        await page.unrouteAll();
        await expect(async () => {
          await seconds(page, 60);
          await expect(bar(page)).toHaveText(BACK, { timeout: 1_000 });
        }).toPass({ timeout: 15_000 });
        await seconds(page, 4);
        await expect(bar(page)).toBeHidden();
        expect(said).toEqual([UNREACHABLE + OUTDATED, BACK]);
      });
    });

    test("a guest sees when they're offline", async ({ page, context }) => {
      const said = await open(page, "/", false);
      await expect(async () => {
        await context.setOffline(true);
        await seconds(page, 6);
        await expect(bar(page)).toBeVisible({ timeout: 500 });
      }).toPass();
      await expect(bar(page)).toHaveText(OFFLINE);
      await context.setOffline(false);
      await expect(bar(page)).toHaveText(BACK);
      await seconds(page, 4);
      await expect(bar(page)).toBeHidden();
      expect(said).toEqual([OFFLINE + OUTDATED, BACK]);
    });
  });
}

test.describe("signed in", () => {
  test.use(as("member"));

  test("a deploy, or a live connection that alone is refused, shows nothing", async ({ page }) => {
    let checks = 0;
    page.on("request", (r) => void (r.url().endsWith("/api/unread") && checks++));
    await page.route("**/api/stream", (route) => route.fulfill({ status: 429, body: "" }));
    const said = await open(page, "/", false);
    for (let minute = 1; minute <= 3; minute++) {
      const checked = page.waitForResponse((r) => r.url().endsWith("/api/unread"));
      await seconds(page, 60);
      expect((await checked).ok()).toBe(true);
      await seconds(page, 0);
    }
    await expect(bar(page)).toBeHidden();
    // Only the check that was there before, once a minute.
    expect(checks).toBe(3);

    // A deploy: everything fails, then answers again within the minute.
    await breakServer(page, "bad gateway");
    await seconds(page, 40);
    await page.unrouteAll();
    const checked = page.waitForResponse((r) => r.url().endsWith("/api/unread") || r.url().endsWith("/api/stream"));
    await seconds(page, 25);
    await checked;
    await caughtUp(page);
    await seconds(page, 10);
    await expect(bar(page)).toBeHidden();
    expect(said).toEqual([]);
  });

  test("a live connection that goes silent is noticed, and opened again", async ({ page }) => {
    await open(page, "/");
    await breakServer(page, "bad gateway");
    // The old connection is still open, but no ping comes: dropped after a minute, and the check a minute later fails.
    const retried = page.waitForResponse((r) => r.url().endsWith("/api/stream") && r.status() === 502);
    await seconds(page, 60);
    await seconds(page, 2);
    await retried;
    await seconds(page, 50);
    await expect(bar(page)).toBeHidden();
    await untilShown(page, UNREACHABLE);

    await page.unrouteAll();
    const live = page.waitForResponse((r) => r.url().endsWith("/api/stream") && r.ok());
    await seconds(page, 60);
    await live;
    await expect(bar(page)).toHaveText(BACK);
  });
});

test.describe("the bar's place on a phone", () => {
  test.use({ ...as("member"), viewport: { width: 320, height: 640 } });

  const box = async (page: Page, selector: string) => (await page.locator(selector).filter({ visible: true }).first().boundingBox())!;

  test("it covers no message box, tab bar, filter or newest message", async ({ page, context }) => {
    const [memberId, ownerId] = [
      await idOf("User", "username", USERS.member.username),
      await idOf("User", "username", USERS.owner.username),
    ];
    const pairKey = [memberId, ownerId].sort().join(":");
    const remove = () => query(`DELETE FROM "Conversation" WHERE "pairKey" = $1`, [pairKey]);
    await remove();
    try {
      const [chat] = await query<{ id: string }>(
        `INSERT INTO "Conversation" (id, "pairKey", "startedById", "lastMessageAt") VALUES (gen_random_uuid(), $1, $2, now()) RETURNING id`,
        [pairKey, memberId]
      );
      await query(`INSERT INTO "ConversationParticipant" ("conversationId", "userId") VALUES ($1, $2), ($1, $3)`, [chat!.id, memberId, ownerId]);
      await query(
        `INSERT INTO "Message" (id, "conversationId", "senderId", body, "createdAt")
         SELECT gen_random_uuid(), $1, $2, 'Line ' || n, (now() AT TIME ZONE 'UTC') - make_interval(secs => 40 - n) FROM generate_series(1, 30) n`,
        [chat!.id, ownerId]
      );

      await open(page, `/messages/${chat!.id}`);
      const last = page.getByRole("list", { name: "Messages" }).getByText("Line 30", { exact: true });
      await expect(last).toBeInViewport({ ratio: 1 });
      await context.setOffline(true);
      await seconds(page, 6);
      await expect(bar(page)).toBeVisible();
      await expect.poll(async () => (await bar(page).boundingBox())!.height).toBe(24);

      const tabs = await box(page, "nav.fixed");
      const message = (await page.getByRole("textbox", { name: "Message", exact: true }).boundingBox())!;
      expect(message.y + message.height).toBeLessThanOrEqual(tabs.y);
      expect(tabs.y + tabs.height).toBeLessThanOrEqual(640);
      const newest = (await last.boundingBox())!;
      expect(newest.y + newest.height).toBeLessThanOrEqual(message.y);
      // One line, inside the screen.
      const words = await bar(page).locator("p").evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight);
      expect(words).toBe(true);
      await context.setOffline(false);
      await expect(bar(page)).toHaveText(BACK);

      // A filter that stays on screen sits right below the top bar.
      await page.goto("/communities");
      await context.setOffline(true);
      await expect(async () => {
        await seconds(page, 6);
        await expect(bar(page)).toBeVisible({ timeout: 500 });
      }).toPass();
      await expect
        .poll(async () => {
          const header = await box(page, "header");
          return page.locator(".top-below-topbar").filter({ visible: true }).first().evaluate((el) => parseFloat(getComputedStyle(el).top)).then((top) => Math.abs(top - header.height) <= 1);
        })
        .toBe(true);
    } finally {
      await remove();
    }
  });
});
