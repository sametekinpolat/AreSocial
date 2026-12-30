import { as, expect, test } from "./fixtures";
import { COMMUNITY, USERS, WELCOME_POST } from "./data";
import { one, query } from "./db";

test.describe("search page", () => {
  test.use(as("outsider"));

  test("finds posts, switches tabs and sorting, and opens a result", async ({ page }) => {
    await page.goto("/search?q=e2e");
    await expect(page.getByRole("heading", { name: "Search", level: 1 })).toBeVisible();

    // Posts first, with the matched word marked in the title.
    const postLink = page.getByRole("link", { name: WELCOME_POST.title });
    await expect(postLink).toBeVisible();
    await expect(postLink.locator("mark").first()).toBeVisible();

    // Communities tab.
    await page.getByRole("tab", { name: /Communities/ }).click();
    await expect(page).toHaveURL(/type=communities/);
    await expect(page.getByRole("main").getByText(`c/${COMMUNITY.name}`).first()).toBeVisible();

    // People tab, sorted by karma (the label says what Top means here).
    await page.getByRole("tab", { name: /People/ }).click();
    await expect(page).toHaveURL(/type=users/);
    await expect(page.getByRole("link", { name: `u/${USERS.owner.username}` })).toBeVisible();
    await page.getByRole("radio", { name: "Most karma" }).click();
    await expect(page).toHaveURL(/sort=top/);
    await expect(page.getByRole("link", { name: `u/${USERS.owner.username}` })).toBeVisible();

    // Back to posts and open one.
    await page.getByRole("tab", { name: /Posts/ }).click();
    await page.getByRole("link", { name: WELCOME_POST.title }).click();
    await expect(page).toHaveURL(new RegExp(`/communities/${COMMUNITY.name}/comments/`));
  });

  test("finds a comment and opens it inside its thread (#127)", async ({ page }) => {
    const word = `zephyr${Date.now().toString(36)}`;
    const { id: postId } = await one<{ id: string }>(`SELECT id FROM "Post" WHERE title = $1`, [WELCOME_POST.title]);
    const { id: userId } = await one<{ id: string }>(`SELECT id FROM "User" WHERE username = $1`, [USERS.member.username]);
    const { id } = await one<{ id: string }>(
      `INSERT INTO "Comment" (id, "postId", "userId", body, "updatedAt") VALUES (gen_random_uuid(), $1, $2, $3, now()) RETURNING id`,
      [postId, userId, `The ${word} notes are pinned in the club room`]
    );
    try {
      await page.goto(`/search?q=${word}`);
      await page.getByRole("tab", { name: /Comments/ }).click();
      await expect(page).toHaveURL(/type=comments/);

      const hit = page.getByRole("link", { name: new RegExp(`${word} notes are pinned`) });
      await expect(hit.locator("mark")).toHaveText(word);
      await expect(page.getByRole("main").getByRole("link", { name: WELCOME_POST.title })).toBeVisible();

      await hit.click();
      await expect(page).toHaveURL(new RegExp(`/communities/${COMMUNITY.name}/comments/${postId}/.*\\?comment=${id}$`));
      const linked = page.getByRole("group", { name: "Linked comment" });
      await expect(linked).toContainText(word);
      await expect(linked).toBeInViewport();
    } finally {
      await query(`DELETE FROM "Comment" WHERE id = $1`, [id]);
    }
  });

  test("reads operators typed into the search, shows them as chips and explains them (#126)", async ({ page }) => {
    await page.goto("/search");
    await page.getByRole("searchbox", { name: "Search" }).fill(`welcome in:${COMMUNITY.name} type:communities`);
    await page.getByRole("searchbox", { name: "Search" }).press("Enter");

    // type: picks the tab, but in: keeps the search to posts and comments.
    await expect(page.getByRole("tab", { name: /Posts/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("link", { name: WELCOME_POST.title })).toBeVisible();
    const chip = page.getByRole("link", { name: `Remove in c/${COMMUNITY.name}` });
    await expect(chip).toBeVisible();
    await expect(page.getByRole("link", { name: "Remove only communities" })).toBeVisible();

    // Removing a chip removes its operator from the query.
    await chip.click();
    await expect(page).toHaveURL(/q=welcome\+type%3Acommunities/);
    await expect(page.getByRole("link", { name: `Remove in c/${COMMUNITY.name}` })).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /Communities/ })).toHaveAttribute("aria-selected", "true");

    // Picking a tab replaces a typed type: operator.
    await page.getByRole("tab", { name: /Posts/ }).click();
    await expect(page).toHaveURL(/\/search\?q=welcome$/);

    await page.getByRole("button", { name: "Search tips" }).click();
    await expect(page.getByText("in:name")).toBeVisible();
    await expect(page.getByText("leave out results with this word")).toBeVisible();
  });

  test("searches inside one community and can widen the search", async ({ page }) => {
    await page.goto(`/search?q=welcome&community=${COMMUNITY.name}`);
    await expect(page.getByRole("main").getByText(`in c/${COMMUNITY.name}`)).toBeVisible();
    await expect(page.getByRole("link", { name: WELCOME_POST.title })).toBeVisible();

    await page.getByRole("link", { name: `Search everywhere, not only in c/${COMMUNITY.name}` }).click();
    await expect(page).not.toHaveURL(/community=/);
    await expect(page.getByRole("tab", { name: /Communities/ })).toBeVisible();
  });

  test("submits a new search and explains empty results", async ({ page }) => {
    await page.goto("/search");
    await expect(page.getByRole("main").getByText("What are you looking for?")).toBeVisible();

    // The header has its own search field; use the one on the page.
    const box = page.getByRole("main").getByRole("searchbox");
    await box.fill("zzqxnothingmatches");
    await box.press("Enter");
    await expect(page).toHaveURL(/q=zzqxnothingmatches/);
    await expect(page.getByRole("main").getByText("No results")).toBeVisible();
  });
});
