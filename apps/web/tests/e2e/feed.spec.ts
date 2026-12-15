import type { Page } from "@playwright/test";
import { as, expect, test } from "./fixtures";
import { COMMUNITY, USERS } from "./data";
import { idOf, query } from "./db";

/**
 * Infinite scroll on the home and community feeds (#167). The posts are
 * dated in the past, so they come after everything else in "New" and the
 * other specs' posts stay on the first batch.
 */
const POSTS = 40;
const tag = Date.now().toString(36);
const titleOf = (i: number) => `Scroll ${tag} #${String(i).padStart(2, "0")}`;
const OLDEST = titleOf(0);

test.describe("feed infinite scroll", () => {
  test.use(as("member"));

  test.beforeAll(async () => {
    const [memberId, communityId] = await Promise.all([
      idOf("User", "username", USERS.member.username),
      idOf("Community", "name", COMMUNITY.name),
    ]);
    // Posts from an earlier run or a retry would make the feed longer every time.
    await query(`DELETE FROM "Post" WHERE title ~ '^Scroll [a-z0-9]+ #[0-9]{2}$'`);
    await query(
      `INSERT INTO "Post" (id, title, status, "communityId", "userId", "createdAt", "updatedAt")
       SELECT gen_random_uuid(), $1 || ' #' || lpad(i::text, 2, '0'), 'PUBLISHED', $2, $3,
              timestamp '2001-01-01' + i * interval '1 minute', now()
       FROM generate_series(0, $4::int - 1) AS i`,
      [`Scroll ${tag}`, communityId, memberId, POSTS]
    );
  });

  const posts = (page: Page) => page.getByRole("article").filter({ hasText: `Scroll ${tag}` });

  async function scrollToEnd(page: Page) {
    const end = page.getByText("You're all caught up.");
    await expect(async () => {
      await page.mouse.wheel(0, 20_000);
      await expect(end).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
  }

  test("loads the next batches of a community feed while scrolling, without duplicates", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    await expect(page.getByRole("article").first()).toBeVisible();
    await expect(page.getByRole("article").filter({ hasText: OLDEST })).toHaveCount(0);

    await scrollToEnd(page);
    await expect(page.getByRole("article").filter({ hasText: OLDEST })).toHaveCount(1);
    await expect(posts(page)).toHaveCount(POSTS);
  });

  test("loads more of the home feed, and keeps it when coming back from a post", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("article").first()).toBeVisible();

    await scrollToEnd(page);
    const oldest = page.getByRole("article").filter({ hasText: OLDEST });
    await expect(oldest).toHaveCount(1);

    await oldest.getByRole("link", { name: OLDEST }).click();
    await expect(page.getByRole("heading", { name: OLDEST, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("article").filter({ hasText: OLDEST })).toHaveCount(1);
    // Back where the reader was, not at the top.
    await expect(page.getByRole("article").filter({ hasText: OLDEST })).toBeInViewport();
    await expect(posts(page)).toHaveCount(POSTS);
  });

  test("has a button for loading more without scrolling", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}?sort=top`);
    const button = page.getByRole("button", { name: "Load more posts" });
    await expect(button).toBeVisible();
    const before = await page.getByRole("article").count();
    await button.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => page.getByRole("article").count()).toBeGreaterThan(before);
  });
});
