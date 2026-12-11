import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { COMMUNITY, USERS, WELCOME_POST } from "./data";

/** The header's quick search (#125). Signed out on purpose: visitors can search too. */
test.describe("quick search", () => {
  const field = (page: Page) => page.getByRole("combobox", { name: "Search" });
  const list = (page: Page) => page.getByRole("listbox", { name: "Search suggestions" });

  test("shows results grouped by type", async ({ page }) => {
    await page.goto("/");
    await field(page).fill("e2e");

    await expect(field(page)).toHaveAttribute("aria-expanded", "true");
    // Other specs add more e2e_* records, so check each group has matches rather than which rank first.
    const groups = ["Communities", "People", "Posts"].map((name) => list(page).getByRole("group", { name }));
    for (const group of groups) await expect(group.getByRole("option", { name: /e2e/i }).first()).toBeVisible();
    await expect(list(page).getByRole("option").last()).toHaveAccessibleName(/See all results for “e2e”/);

    // Exact names are always found, and the matched part of a post title is bold.
    await field(page).fill(USERS.owner.username);
    await expect(list(page).getByRole("group", { name: "People" }).getByRole("option", { name: new RegExp(`u/${USERS.owner.username}`) })).toBeVisible();
    await field(page).fill("welcome");
    const post = list(page).getByRole("group", { name: "Posts" }).getByRole("option", { name: new RegExp(WELCOME_POST.title) });
    await expect(post.locator("strong")).toHaveText(/welcome/i);
  });

  test("opens a result with the arrow keys and Enter", async ({ page }) => {
    await page.goto("/");
    await field(page).fill("welcome");
    const target = list(page).getByRole("option", { name: new RegExp(WELCOME_POST.title) });
    await expect(target).toBeVisible();

    // Walk down to the post; the field keeps focus and points at the active row.
    const names = await list(page).getByRole("option").allTextContents();
    const index = names.findIndex((n) => n.includes(WELCOME_POST.title));
    for (let i = 0; i <= index; i++) await field(page).press("ArrowDown");
    await expect(target).toHaveAttribute("aria-selected", "true");
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveAttribute("aria-activedescendant", (await target.getAttribute("id"))!);

    await field(page).press("Enter");
    await expect(page).toHaveURL(new RegExp(`/communities/${COMMUNITY.name}/comments/`));
    await expect(page.getByRole("heading", { name: WELCOME_POST.title })).toBeVisible();
  });

  test("Escape closes the list", async ({ page }) => {
    await page.goto("/");
    await field(page).fill("e2e");
    await expect(list(page)).toBeVisible();
    await field(page).press("Escape");
    await expect(list(page)).toHaveCount(0);
    await expect(field(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("See all results and Enter open the search page", async ({ page }) => {
    await page.goto("/");
    await field(page).fill("e2e club");
    await list(page).getByRole("option", { name: /See all results/ }).click();
    await expect(page).toHaveURL(/\/search\?q=e2e\+club$/);

    await page.goto("/");
    await field(page).fill("welcome");
    await field(page).press("Enter");
    await expect(page).toHaveURL(/\/search\?q=welcome$/);
  });

  test("offers a scoped search on a community page", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    await field(page).fill("welcome");
    const scoped = list(page).getByRole("option").first();
    await expect(scoped).toHaveAccessibleName(`Search in c/${COMMUNITY.name}`);
    await scoped.click();
    await expect(page).toHaveURL(new RegExp(`/search\\?q=welcome&community=${COMMUNITY.name}$`));
  });
});
