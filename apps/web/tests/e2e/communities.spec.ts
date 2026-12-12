import { as, expect, test, visible } from "./fixtures";
import { COMMUNITY, WELCOME_POST } from "./data";

test.describe("communities", () => {
  test.use(as("outsider"));

  test("creates a community and becomes its owner", async ({ page }) => {
    const name = `e2e_${Date.now().toString(36)}`;

    await page.goto("/communities");
    await page.getByRole("button", { name: "New community" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Description").fill("Made by the e2e suite");
    await page.getByRole("button", { name: /create/i }).click();

    await expect(page).toHaveURL(new RegExp(`/communities/${name}$`));
    await expect(page.getByRole("heading", { name: `c/${name}`, level: 1 })).toBeVisible();
    await expect(visible(page.getByRole("main").getByText("Owner", { exact: true }))).toBeVisible();
    await expect(page.getByRole("link", { name: "Moderation panel" })).toBeVisible();
  });

  test("joins and leaves a community", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    const sidebar = page.getByRole("navigation", { name: "Main" });
    // The header renders separate mobile and desktop layouts; act on the visible one.
    const join = visible(page.getByRole("main").getByRole("button", { name: "Join", exact: true }));
    const joined = visible(page.getByRole("main").getByRole("button", { name: "Joined" }));

    await join.click();
    await expect(joined).toBeEnabled();
    await expect(sidebar.getByRole("link", { name: new RegExp(`c/${COMMUNITY.name}`) })).toBeVisible();

    await joined.click();
    await page.getByRole("menuitem", { name: `Leave c/${COMMUNITY.name}` }).click();
    await expect(join).toBeEnabled();
    await expect(sidebar.getByRole("link", { name: new RegExp(`c/${COMMUNITY.name}`) })).toHaveCount(0);
  });
});

test.describe("the owner (#148)", () => {
  test.use(as("owner"));

  test("sees Owner instead of a Leave button on the post page", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("article").filter({ hasText: WELCOME_POST.title }).getByRole("link", { name: WELCOME_POST.title }).click();
    await expect(page).toHaveURL(/\/comments\//);

    await expect(visible(page.getByLabel(`You own c/${COMMUNITY.name}`))).toBeVisible();
    await expect(page.getByRole("button", { name: `Leave c/${COMMUNITY.name}` })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Joined" })).toHaveCount(0);
  });
});
