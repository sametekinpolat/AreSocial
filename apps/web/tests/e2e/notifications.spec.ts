import type { Page } from "@playwright/test";
import { breakRequests, expectSamePage, mark, repair } from "./broken-requests";
import { as, expect, test, visible } from "./fixtures";
import { COMMUNITY, storageStatePath, USERS, WELCOME_POST } from "./data";
import { idOf, one, query } from "./db";

test.describe("notification badge", () => {
  test.use(as("outsider"));

  test("updates without a reload when a notification arrives (#62)", async ({ page }) => {
    const userId = await idOf("User", "username", USERS.outsider.username);
    await query(`UPDATE "Notification" SET "isRead" = true WHERE "userId" = $1`, [userId]);

    await page.goto("/communities");
    const badge = page.locator('header a[aria-label="Notifications"]');
    await expect(badge).toHaveText("");

    await query(
      `INSERT INTO "Notification" (id, "userId", type, "isRead") VALUES (gen_random_uuid(), $1, 'REPLY', false)`,
      [userId]
    );
    // Changes made outside the app reach the badge when you come back to the tab (#340).
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(badge).toHaveText("1");
  });
});

/** The page follows the badge while it's open (#380). */
test.describe("the open notifications page", () => {
  test.use(as("owner"));

  let userId: string;
  test.beforeEach(async () => {
    userId = await idOf("User", "username", USERS.owner.username);
    await query(`DELETE FROM "Notification" WHERE "userId" = $1`, [userId]);
  });

  /** Added behind the app's back, so nothing signals it. `ago` in seconds. */
  const add = (type: string, ago = 0, community: string | null = null) =>
    query(
      `INSERT INTO "Notification" (id, "userId", type, "communityId", "isRead", "createdAt")
       VALUES (gen_random_uuid(), $1, $2::"NotificationType", $3, false, (now() AT TIME ZONE 'UTC') - $4 * interval '1 second')`,
      [userId, type, community, ago]
    );
  const unreadTypes = async () =>
    (await query<{ type: string }>(`SELECT type FROM "Notification" WHERE "userId" = $1 AND NOT "isRead"`, [userId])).map((n) => n.type);
  const backToTab = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const rows = (page: Page) => page.getByRole("main").getByRole("listitem").filter({ has: page.locator("p") });
  /** Waits for the live stream, so what follows is not the first load. */
  const openPage = async (page: Page) => {
    const live = page.waitForResponse("**/api/stream");
    await page.goto("/notifications");
    await live;
    await page.waitForTimeout(1_000);
  };

  test("shows a reply by itself, without a reload", async ({ page, browser }) => {
    await openPage(page);
    await expect(page.getByText("Nothing here yet")).toBeVisible();

    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, storageState: storageStatePath("member") });
    const member = await context.newPage();
    const { id } = await one<{ id: string }>(`SELECT id FROM "Post" WHERE title = $1`, [WELCOME_POST.title]);
    await member.goto(`/communities/${COMMUNITY.name}/comments/${id}/post`);
    await member.getByRole("button", { name: "Add a comment…" }).click();
    await member.getByRole("textbox", { name: "Comment" }).fill("Is the page open?");
    await member.getByRole("button", { name: "Comment", exact: true }).click();

    await expect(page.getByText("Is the page open?")).toBeVisible();
    await expect(page.getByText("1 unread", { exact: true })).toBeVisible();
    await expect(page.getByText("1 new notification", { exact: true })).toBeAttached();
    await context.close();
  });

  for (const [name, width] of [["desktop", 1280], ["phone", 375]] as const) {
    test(`pressing the bell shows the latest list on a ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openPage(page);
      await add("COMMUNITY_EVENT");
      await visible(page.getByRole("link", { name: "Notifications" })).click();
      await expect(rows(page)).toHaveCount(1);
    });
  }

  test("'Mark all read' leaves what arrived later unread, and shows it", async ({ page }) => {
    for (let i = 0; i < 53; i++) await add("REPLY", 100 + i);
    await openPage(page);
    await expect(page.getByText("53 unread", { exact: true })).toBeVisible();
    await add("COMMUNITY_EVENT");

    await page.getByRole("button", { name: "Mark all read" }).click();
    await expect.poll(unreadTypes).toEqual(["COMMUNITY_EVENT"]);
    await expect(page.getByText("1 unread", { exact: true })).toBeVisible();
    await expect(rows(page).first()).toContainText("New event");
  });

  test("keeps something just read, when a slower load still has it unread", async ({ page }) => {
    await add("REPLY");
    await openPage(page);
    // Holds the answer to the load that starts now.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let holding = false;
    await page.route("**/notifications", async (route) => {
      if (route.request().method() !== "POST" || holding) return route.fallback();
      holding = true;
      const response = await route.fetch();
      await held;
      await route.fulfill({ response });
    });
    await backToTab(page);
    await expect.poll(() => holding).toBe(true);
    await page.getByRole("button", { name: "Mark as read" }).click();
    await expect(page.getByText("You're all caught up.")).toBeVisible();
    release();
    await expect.poll(unreadTypes).toEqual([]);
    await expect(page.getByText("You're all caught up.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Mark as read" })).toHaveCount(0);
  });

  for (const anchoring of [true, false]) {
    test(`keeps the filter and the place on return to the tab, ${anchoring ? "with" : "without"} the browser's help`, async ({ page }) => {
      // Safari can't hold the page still by itself.
      if (!anchoring) {
        await page.addInitScript(() => {
          const supports = CSS.supports.bind(CSS);
          CSS.supports = ((...args: [string, string]) => args[0] !== "overflow-anchor" && supports(...args)) as typeof CSS.supports;
          addEventListener("DOMContentLoaded", () => document.documentElement.style.setProperty("overflow-anchor", "none"));
        });
      }
      for (let i = 0; i < 30; i++) await add("REPLY", 100 + i);
      await openPage(page);
      await page.getByRole("tab", { name: /Replies/ }).click();
      await expect(page).toHaveURL(/filter=replies/);
      await expect(rows(page)).toHaveCount(30);
      const reference = await rows(page).nth(15).elementHandle();
      await reference!.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 300, behavior: "instant" }));
      const top = () => reference!.evaluate((el) => Math.round(el.getBoundingClientRect().top));
      const before = await top();

      await add("REPLY");
      await add("COMMUNITY_EVENT");
      await backToTab(page);
      await expect(rows(page)).toHaveCount(31);
      await expect.poll(async () => Math.abs((await top()) - before)).toBeLessThanOrEqual(2);
    });
  }

  test("shows older ones on request, and keeps them when the list changes (#475)", async ({ page }) => {
    await add("COMMUNITY_EVENT", 1_000);
    for (let i = 0; i < 60; i++) await add("REPLY", 100 + i);
    await openPage(page);
    await expect(rows(page)).toHaveCount(50);

    await breakRequests(page);
    await page.getByRole("button", { name: "Show older" }).click();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await repair(page);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(rows(page)).toHaveCount(61);
    await expect(page.getByText("No older notifications.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Show older" })).toHaveCount(0);

    // Reading one renders the first batch again, and coming back loads a new one.
    await page.getByRole("button", { name: "Mark as read" }).last().click();
    await expect(page.getByText("60 unread", { exact: true })).toBeVisible();
    await add("REPLY");
    await backToTab(page);
    await expect(rows(page)).toHaveCount(62);
    await expect(page.getByText("61 unread", { exact: true })).toBeVisible();
  });

  test("a filter finds older ones, stays in the address, and Unread drops what was read (#475)", async ({ page }) => {
    await add("COMMUNITY_EVENT", 1_000);
    for (let i = 0; i < 52; i++) await add("REPLY", 100 + i);
    await openPage(page);
    await page.getByRole("tab", { name: "Events" }).click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("New event");
    await page.reload();
    await expect(page.getByRole("tab", { name: "Events" })).toHaveAttribute("aria-selected", "true");
    await expect(rows(page)).toHaveCount(1);

    await page.getByRole("tab", { name: /Unread/ }).click();
    await expect(page).toHaveURL(/filter=unread/);
    await expect(rows(page)).toHaveCount(50);
    await page.getByRole("button", { name: "Mark all read" }).click();
    await expect(rows(page)).toHaveCount(0);
    await expect.poll(unreadTypes).toEqual([]);
    await page.goBack();
    await expect(page.getByRole("tab", { name: "Events" })).toHaveAttribute("aria-selected", "true");
  });

  test("a failed load or an ended session leaves the list as it is", async ({ page }) => {
    await add("REPLY");
    await openPage(page);
    await mark(page);
    await breakRequests(page);
    await backToTab(page);
    await page.waitForTimeout(1_500);
    await expect(rows(page)).toHaveCount(1);
    await repair(page);

    // The counts still answer, so the page keeps asking for the list.
    await page.route("**/api/unread", (route) => route.fulfill({ json: { messages: 0, notifications: 1 } }));
    await page.context().clearCookies();
    const loaded = page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/notifications"));
    await backToTab(page);
    await loaded;
    await page.waitForTimeout(500);
    await expect(rows(page)).toHaveCount(1);
    await expectSamePage(page);
  });
});
