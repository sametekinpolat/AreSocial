import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { E2E_PASSWORD, USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test, visible } from "./fixtures";

/** #419: a link to a comment opens the normal list with that comment's conversation first. */

const club = { id: randomUUID(), name: `cl_${randomUUID().slice(0, 8)}` };
const post = { id: randomUUID(), title: "Lab partners" };
const other = { id: randomUUID(), title: "Another post" };
const root = randomUUID();
const replies = Array.from({ length: 12 }, () => randomUUID());
const late = replies[11];
const path = `/communities/${club.name}/comments/${post.id}/lab_partners`;

test.beforeAll(async () => {
  const ownerId = await idOf("User", "username", USERS.owner.username);
  const memberId = await idOf("User", "username", USERS.member.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $3), ($2, $3)`, [ownerId, memberId, club.id]);
  for (const p of [post, other]) {
    await query(
      `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "updatedAt") VALUES ($1, $2, $3, $4, 'Some text.', 'PUBLISHED', now())`,
      [p.id, club.id, ownerId, p.title]
    );
  }
  const add = (id: string, body: string, minute: number, parentId: string | null, score = 0) =>
    query(
      `INSERT INTO "Comment" (id, "postId", "userId", body, "parentCommentId", upvotes, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, now() - interval '1 day' + $7 * interval '1 minute', now())`,
      [id, post.id, ownerId, body, parentId, score, minute]
    );
  // 55 better comments push the linked conversation off the first page.
  for (let i = 0; i < 55; i++) await add(randomUUID(), `Filler ${i}`, i, null, 5);
  await add(root, "Who needs a lab partner?", 60, null);
  for (const [i, id] of replies.entries()) await add(id, `Reply number ${i + 1}.`, 61 + i, root);
});

const item = (page: Page, id: string) => page.locator(`#comment-${id}`);
/** In the page itself: while it streams in, a hidden copy can sit outside "main" for a moment. */
const shownText = (page: Page, text: string) => page.getByRole("main").getByText(text, { exact: true });
const linked = (page: Page) => page.getByRole("group", { name: "Linked comment" });

/** The late reply is focused, in view, and first, right under the comment it answers. */
async function expectLinked(page: Page) {
  await expect(linked(page)).toContainText("Reply number 12.");
  await expect(linked(page)).toBeFocused();
  await expect(linked(page)).toBeInViewport();
  await expectFirst(page);
}
async function expectFirst(page: Page) {
  const shown = page.locator('#comments li[id^="comment-"]');
  await expect(shown.first()).toHaveAttribute("id", `comment-${root}`);
  await expect(shown.nth(1)).toHaveAttribute("id", `comment-${late}`);
  await expect(item(page, root)).toHaveCount(1);
  await expect(item(page, late)).toHaveCount(1);
}

test.describe("as a member", () => {
  test.use(as("member"));

  test("a reply past the first five of a comment past the first page is first, in every sort", async ({ page }) => {
    await page.goto(`${path}?comment=${late}`);
    await expectLinked(page);
    await expect(shownText(page, "Filler 0")).toBeAttached();

    // The next page loads near the end (#483).
    await page.locator('#comments li[id^="comment-"]').last().scrollIntoViewIfNeeded();
    await expect(shownText(page, "Filler 54")).toBeAttached();
    await expectFirst(page);

    const newest = page.getByRole("tablist", { name: "Sort comments" }).getByRole("tab", { name: "New" });
    await newest.click();
    await expect(newest).toHaveAttribute("aria-selected", "true");
    await expect(page.locator('#comments li[id^="comment-"]').last()).toContainText("Filler 0");
    await expectFirst(page);
  });

  test("the replies in between can all be loaded", async ({ page }) => {
    await page.goto(`${path}?comment=${late}`);
    await expectLinked(page);
    await item(page, root).getByRole("button", { name: "Show 6 more replies" }).click();
    for (const id of replies) await expect(item(page, id)).toHaveCount(1);
    await expect(item(page, root).getByRole("button", { name: /more repl/ })).toHaveCount(0);
  });

  test("old #comment- links still open the comment", async ({ page }) => {
    await page.goto(`${path}#comment-${late}`);
    await expect(page).toHaveURL(new RegExp(`\\?comment=${late}$`));
    await expectLinked(page);
  });

  test("the short link of a push keeps the comment", async ({ page }) => {
    await page.goto(`/posts/${post.id}?comment=${late}`);
    await expect(page).toHaveURL(new RegExp(`${path}\\?comment=${late}$`));
    await expectLinked(page);
  });

  test("says when the comment is missing or on another post, and shows the normal page", async ({ page }) => {
    const message = shownText(page, "This comment doesn't exist or was removed.");
    await page.goto(`${path}?comment=${randomUUID()}`);
    await expect(message).toBeVisible();
    await expect(shownText(page, "Filler 0")).toBeAttached();

    await page.goto(`/communities/${club.name}/comments/${other.id}/another_post?comment=${late}`);
    await expect(message).toBeVisible();
    await expect(page.getByRole("main").getByText("No comments yet")).toBeVisible();

    await page.goto(`${path}?comment=nonsense`);
    await expect(shownText(page, "Filler 0")).toBeAttached();
    await expect(message).toHaveCount(0);
  });

  test("a vote on the linked comment stays after Back, and the page isn't moved again", async ({ page }) => {
    await page.goto(`${path}?comment=${late}`);
    await expectLinked(page);
    const upvote = linked(page).getByRole("button", { name: "Upvote" });
    await upvote.click();
    await expect(upvote).toHaveAttribute("aria-pressed", "true");
    await expect(upvote).toBeEnabled();
    await visible(page.getByRole("main").getByRole("link", { name: `c/${club.name}` })).click();
    await expect(page).toHaveURL(new RegExp(`/communities/${club.name}$`));

    await page.goBack();
    await expect(upvote).toHaveAttribute("aria-pressed", "true");
    await expect(linked(page)).not.toBeFocused();
  });
});

test("a guest who logs in comes back to the comment", async ({ page }) => {
  await page.goto(`${path}?comment=${late}`);
  await expectLinked(page);
  await linked(page).getByRole("button", { name: "Upvote" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Log in" }).click();
  await page.getByLabel("Email or username").fill(USERS.member.username);
  await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(new RegExp(`\\?comment=${late}$`));
  await expectLinked(page);
});
