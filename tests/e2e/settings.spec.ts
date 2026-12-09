import { as, expect, test, toast } from "./fixtures";
import { USERS } from "./data";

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
});
