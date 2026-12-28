import type { Page } from "@playwright/test";
import { as, expect, test } from "./fixtures";
import { COMMUNITY } from "./data";

/**
 * Where the focus is after "Create post" (#420): in the title at once, and
 * nothing moves it after that, neither a timer nor the closing phone menu.
 */

test.use(as("member"));

const title = (page: Page) => page.getByRole("textbox", { name: "Post title" });

/** Longer than a menu takes to close, for a focus that would come late. */
const settle = (page: Page) => page.waitForTimeout(600);

test("on a community page, the title doesn't take the focus back", async ({ page }) => {
  await page.goto(`/communities/${COMMUNITY.name}`);
  // A reader who moves on as soon as the title has the focus.
  await page.evaluate(() => {
    const moveOn = (event: FocusEvent) => {
      if ((event.target as Element).getAttribute("aria-label") !== "Post title") return;
      document.removeEventListener("focusin", moveOn);
      setTimeout(() => [...document.querySelectorAll("button")].find((button) => button.textContent === "Cancel")?.focus());
    };
    document.addEventListener("focusin", moveOn);
  });
  await page.getByRole("link", { name: "Create post" }).click();
  const cancel = page.getByRole("button", { name: "Cancel" });
  await expect(cancel).toBeFocused();
  await settle(page);
  await expect(cancel).toBeFocused();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of ["/", `/communities/${COMMUNITY.name}`]) {
    test(`the menu's Create post leaves the focus in the title (${path})`, async ({ page }) => {
      await page.goto(path);
      await page.getByRole("button", { name: "Open menu" }).click();
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Create post" }).click();
      await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
      await settle(page);
      await expect(title(page)).toBeFocused();
    });
  }

  test("closing the menu without posting returns the focus to its button", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    const menu = page.getByRole("button", { name: "Open menu" });
    await menu.click();
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
  });

  test("the + button opens the composer from a community's About tab", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("tab", { name: "About" }).click();
    await page.getByRole("link", { name: "Create a post" }).click();
    await expect(title(page)).toBeFocused();
  });
});
