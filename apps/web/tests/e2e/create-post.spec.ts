import type { Page } from "@playwright/test";
import { EDITOR_CODE, holdScripts } from "./broken-requests";
import { COMMUNITY, USERS } from "./data";
import { idOf, one } from "./db";
import { as, expect, test } from "./fixtures";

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

/** #422: the editor's code loads when someone starts writing. */
test.describe("while the editor is still loading", () => {
  const loading = (page: Page) => page.getByRole("status").filter({ hasText: "Loading the editor" });
  const home = (page: Page) => page.getByRole("button", { name: "What's on your mind?" });

  const ways: Record<string, (page: Page) => Promise<void>> = {
    "the home page's box": async (page) => {
      await page.goto("/");
      await home(page).click();
    },
    "a community's box": async (page) => {
      await page.goto(`/communities/${COMMUNITY.name}`);
      await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
    },
    "Create post on a page with a composer": async (page) => {
      await page.goto(`/communities/${COMMUNITY.name}`);
      await page.getByRole("link", { name: "Create post" }).click();
    },
    "Create post on another page": async (page) => {
      await page.goto("/saved");
      await page.getByRole("link", { name: "Create post" }).click();
    },
    "Edit post": async (page) => {
      const [communityId, userId] = await Promise.all([idOf("Community", "name", COMMUNITY.name), idOf("User", "username", USERS.member.username)]);
      const { id } = await one<{ id: string }>(
        `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "updatedAt") VALUES (gen_random_uuid(), $1, $2, 'Edit me', 'Text.', 'PUBLISHED', now()) RETURNING id`,
        [communityId, userId]
      );
      await page.goto(`/posts/${id}`);
      await page.getByRole("button", { name: "Post options" }).click();
      await page.getByRole("menuitem", { name: "Edit post" }).click();
    },
  };
  for (const [name, start] of Object.entries(ways)) {
    test(`${name} focuses the title once it's there`, async ({ page }) => {
      const release = await holdScripts(page, EDITOR_CODE);
      await start(page);
      await expect(loading(page)).toBeVisible();
      release();
      await expect(title(page)).toBeFocused();
      await expect(loading(page)).toHaveCount(0);
    });
  }

  for (const name of ["the home page's box", "a community's box", "Edit post"]) {
    test(`${name} leaves the focus alone when the writer has moved on`, async ({ page }) => {
      const release = await holdScripts(page, EDITOR_CODE);
      await ways[name](page);
      await expect(loading(page)).toBeVisible();
      const cancel = page.getByRole("main").getByRole("button", { name: "Cancel" });
      await cancel.focus();
      release();
      await expect(title(page)).toBeVisible();
      await settle(page);
      await expect(cancel).toBeFocused();
    });
  }

  test("it loads before the press, on hover", async ({ page }) => {
    await page.goto("/");
    const arrives = page.waitForResponse(
      async (response) => /\/_next\/static\/.*\.js/.test(response.url()) && (await response.text()).includes(EDITOR_CODE)
    );
    await home(page).hover();
    await arrives;
    await expect(title(page)).toHaveCount(0);
  });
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
