import { as, expect, test, toast } from "./fixtures";
import { USERS } from "./data";
import { idOf, query } from "./db";

test.describe("settings", () => {
  test.use(as("outsider"));

  test("changes the display name, shown on the profile", async ({ page }) => {
    const name = `Oscar ${Date.now().toString(36)}`;

    await page.goto("/settings/profile");
    const field = page.getByRole("textbox", { name: "Display name (optional)" });
    await field.fill(name);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(toast(page, "Profile saved")).toBeVisible();

    await page.reload();
    await expect(field).toHaveValue(name);
    await page.goto(`/u/${USERS.outsider.username}`);
    await expect(page.getByRole("main")).toContainText(name);
  });

  test("saves the theme to the account", async ({ page }) => {
    await page.goto("/settings/preferences");
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.reload();
    await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();

    await page.getByRole("radio", { name: "Auto" }).click();
    await page.reload();
    await expect(page.getByRole("radio", { name: "Auto" })).toBeChecked();
  });

  test("requests a copy of the user's data (#157)", async ({ page }) => {
    const userId = await idOf("User", "username", USERS.outsider.username);
    await query(`DELETE FROM "DataExport" WHERE "userId" = $1`, [userId]);

    await page.goto("/settings/privacy");
    const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "Download your data" }) });
    await card.getByRole("button", { name: "Request my data" }).click();
    await expect(toast(page, "We're preparing your data. We'll email you when it's ready.")).toBeVisible();
    await expect(card.getByText("Preparing", { exact: true })).toBeVisible();
    await expect(card.getByRole("button", { name: /Request/ })).toHaveCount(0);

    // What the worker does when it finishes (no worker runs in e2e).
    await query(
      `UPDATE "DataExport" SET status = 'READY', "objectKey" = 'exports/' || id || '.zip', "sizeBytes" = 2097152,
         "readyAt" = now(), "expiresAt" = now() + interval '7 days' WHERE "userId" = $1`,
      [userId]
    );
    await page.reload();
    await expect(card.getByText("Ready", { exact: true })).toBeVisible();
    await expect(card.getByRole("link", { name: "Download" })).toHaveAttribute("href", "/api/data-export/download");
    await expect(card).toContainText("2 MB");
    // Once a day: the next request waits.
    await expect(card.getByRole("button", { name: "Request a new copy" })).toBeDisabled();
    await expect(card).toContainText("You can ask for a new copy after");
  });
});
