import { as, expect, test } from "./fixtures";
import { USERS } from "./data";
import { idOf, query } from "./db";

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
