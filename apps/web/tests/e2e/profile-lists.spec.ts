import type { Page } from "@playwright/test";
import { open } from "./broken-requests";
import { COMMUNITY } from "./data";
import { idOf, query } from "./db";
import { expect, logIn, test, toast, visible } from "./fixtures";
import { newUser } from "./new-user";

/** #362: every post and comment a profile counts can be reached, on both tabs. */

const POSTS = 30;
const COMMENTS = 25;
const titleOf = (i: number) => `Story ${String(i).padStart(2, "0")}`;
const bodyOf = (i: number) => `Remark ${String(i).padStart(2, "0")}`;
const OLDEST_POST = titleOf(0);
const OLDEST_COMMENT = bodyOf(0);

/** A new account with more than one batch of posts and comments, dated in the past to stay out of other specs' feeds. */
async function makeAuthor() {
  const author = await newUser();
  const communityId = await idOf("Community", "name", COMMUNITY.name);
  await query(
    `INSERT INTO "Post" (id, title, status, "communityId", "userId", "createdAt", "updatedAt")
     SELECT gen_random_uuid(), 'Story ' || lpad(i::text, 2, '0'), 'PUBLISHED', $1, $2,
            timestamp '2000-01-01' + i * interval '1 minute', now()
     FROM generate_series(0, $3::int - 1) AS i`,
    [communityId, author.id, POSTS]
  );
  // On the newest post, so every comment links to a page that exists.
  await query(
    `INSERT INTO "Comment" (id, body, "postId", "userId", "createdAt", "updatedAt")
     SELECT gen_random_uuid(), 'Remark ' || lpad(i::text, 2, '0'), p.id, $1, timestamp '2000-01-02' + i * interval '1 minute', now()
     FROM generate_series(0, $2::int - 1) AS i, (SELECT id FROM "Post" WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 1) AS p`,
    [author.id, COMMENTS]
  );
  return author;
}

const main = (page: Page) => page.getByRole("main");
const card = (page: Page, title: string) => main(page).getByRole("article").filter({ hasText: title });
const remark = (page: Page, body: string) => main(page).getByRole("listitem").filter({ hasText: body });
const tab = (page: Page, name: string) => visible(main(page).getByRole("radio", { name }).or(main(page).getByRole("tab", { name })));

async function scrollToEnd(page: Page) {
  await expect(async () => {
    await page.mouse.wheel(0, 20_000);
    await expect(main(page).getByText("You're all caught up.")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
}

test("a guest reaches the oldest post and comment, and Back returns to the same tab and place", async ({ page }) => {
  const author = await makeAuthor();
  await open(page, `/u/${author.username}`);
  await expect(card(page, OLDEST_POST)).toHaveCount(0);
  await scrollToEnd(page);
  await expect(main(page).getByRole("article")).toHaveCount(POSTS);

  await card(page, OLDEST_POST).getByRole("link", { name: OLDEST_POST }).click();
  await expect(page.getByRole("heading", { name: OLDEST_POST, level: 1 })).toBeVisible();
  await page.goBack();
  await expect(card(page, OLDEST_POST)).toBeInViewport();

  await tab(page, "Comments").click();
  await expect(page).toHaveURL(new RegExp(`/u/${author.username}\\?tab=comments$`));
  await scrollToEnd(page);
  await expect(main(page).getByRole("listitem").filter({ hasText: "Remark" })).toHaveCount(COMMENTS);
  await remark(page, OLDEST_COMMENT).getByRole("link", { name: titleOf(POSTS - 1) }).click();
  await expect(page.getByRole("heading", { name: titleOf(POSTS - 1), level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\?tab=comments$/);
  await expect(remark(page, OLDEST_COMMENT)).toBeInViewport();
});

test("switching tabs adds no step to Back, and a link can open a tab", async ({ page }) => {
  const author = await makeAuthor();
  await open(page, `/communities/${COMMUNITY.name}`);
  await page.goto(`/u/${author.username}`);
  await tab(page, "Comments").click();
  await expect(page).toHaveURL(/\?tab=comments$/);
  await tab(page, "Communities").click();
  await expect(page).toHaveURL(/\?tab=communities$/);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/communities/${COMMUNITY.name}$`));

  await page.goto(`/u/${author.username}?tab=comments`);
  await expect(remark(page, bodyOf(COMMENTS - 1))).toBeVisible();
});

test("the button loads more comments from the keyboard", async ({ page }) => {
  const author = await makeAuthor();
  // Without the observer nothing loads by itself.
  await page.addInitScript(() => Reflect.deleteProperty(window, "IntersectionObserver"));
  await open(page, `/u/${author.username}?tab=comments`);
  await main(page).getByRole("button", { name: "Load more comments" }).focus();
  await page.keyboard.press("Enter");
  await expect(remark(page, OLDEST_COMMENT)).toHaveCount(1);
  await expect(main(page).getByText("5 more comments loaded")).toHaveCount(1);
});

test("editing and deleting posts of a later batch shows at once, and after Back from the post", async ({ page }) => {
  const author = await makeAuthor();
  await logIn(page, author.username);
  await expect(page).not.toHaveURL(/\/login/);
  await open(page, `/u/${author.username}`);
  await scrollToEnd(page);

  async function edit(from: string, to: string) {
    const title = page.getByRole("textbox", { name: "Post title" });
    const editing = main(page).getByRole("article").filter({ has: title });
    await card(page, from).getByRole("button", { name: "Post options" }).click();
    await page.getByRole("menuitem", { name: "Edit post" }).click();
    await title.fill(to);
    // The form's Save comes before the card's own Save, which bookmarks the post.
    await editing.getByRole("button", { name: "Save", exact: true }).first().click();
    await expect(toast(page, "Post updated")).toBeVisible();
  }
  async function remove(title: string) {
    await card(page, title).getByRole("button", { name: "Post options" }).click();
    await page.getByRole("menuitem", { name: "Delete post" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(toast(page, "Post deleted")).toBeVisible();
  }

  // In the list.
  await edit(titleOf(1), "Rewritten in the list");
  await expect(card(page, "Rewritten in the list")).toHaveCount(1);
  await expect(card(page, titleOf(1))).toHaveCount(0);
  await remove(titleOf(2));
  await expect(card(page, titleOf(2))).toHaveCount(0);
  await expect(tab(page, "Posts")).toContainText(String(POSTS - 1));

  // On the post's own page.
  await card(page, OLDEST_POST).getByRole("link", { name: OLDEST_POST }).click();
  await expect(page.getByRole("heading", { name: OLDEST_POST, level: 1 })).toBeVisible();
  await edit(OLDEST_POST, "Rewritten on its page");
  await expect(page.getByRole("heading", { name: "Rewritten on its page", level: 1 })).toBeVisible();
  await page.goBack();
  await expect(card(page, "Rewritten on its page")).toBeInViewport();
  await expect(card(page, OLDEST_POST)).toHaveCount(0);
});
