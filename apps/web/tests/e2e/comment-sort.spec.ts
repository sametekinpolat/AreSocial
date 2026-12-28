import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { holdActions, open } from "./broken-requests";
import { USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test } from "./fixtures";

/** #483: the comments on screen and the next page always belong to the selected sort. */

test.use(as("member"));

/** A post with 60 comments, "Remark 1." the oldest. The ten oldest are the best ones. */
async function makePost() {
  const club = { id: randomUUID(), name: `cs_${randomUUID().slice(0, 8)}` };
  const postId = randomUUID();
  const ownerId = await idOf("User", "username", USERS.owner.username);
  const memberId = await idOf("User", "username", USERS.member.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $3), ($2, $3)`, [ownerId, memberId, club.id]);
  await query(
    `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "updatedAt") VALUES ($1, $2, $3, 'Exam dates', 'Some text.', 'PUBLISHED', now())`,
    [postId, club.id, ownerId]
  );
  await query(
    `INSERT INTO "Comment" (id, "postId", "userId", body, upvotes, "createdAt", "updatedAt")
     SELECT gen_random_uuid(), $1::uuid, $2::uuid, 'Remark ' || n || '.', CASE WHEN n <= 10 THEN 50 ELSE 0 END, now() - (100 - n) * interval '1 minute', now()
     FROM generate_series(1, 60) AS n`,
    [postId, ownerId]
  );
  return postId;
}

const comments = (page: Page) => page.locator('#comments li[id^="comment-"]');
const sort = (page: Page, name: string) => page.getByRole("tablist", { name: "Sort comments" }).getByRole("tab", { name });

test("commenting in New adds only your comment, and scrolling carries on in New", async ({ page }) => {
  await open(page, `/posts/${await makePost()}`);
  await expect(comments(page).first()).toContainText("Remark 1.");
  await sort(page, "New").click();
  await expect(comments(page).first()).toContainText("Remark 60.");
  await expect(comments(page)).toHaveCount(50);

  await page.getByRole("button", { name: "Add a comment…" }).click();
  await page.getByRole("textbox", { name: "Comment" }).fill("Thanks, all noted.");
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(comments(page).first()).toContainText("Thanks, all noted.");
  // The page the server sent again, with the first comments of Best, is here.
  await expect(page.getByRole("heading", { name: /^Comments/ })).toContainText("61");
  await expect(comments(page)).toHaveCount(51);
  await expect(comments(page).last()).toContainText("Remark 11.");

  await comments(page).last().scrollIntoViewIfNeeded();
  await expect(comments(page)).toHaveCount(61);
  await expect(comments(page).last()).toContainText("Remark 1.");
});

test("the last of two quick picks wins, and picking the current sort again cancels", async ({ page }) => {
  await open(page, `/posts/${await makePost()}`);
  let held = await holdActions(page);
  await sort(page, "New").click();
  await held.waiting;
  // The old comments stay, in their order, until the new ones come.
  await expect(sort(page, "New")).toHaveAttribute("aria-selected", "true");
  await expect(comments(page).first()).toContainText("Remark 1.");
  await sort(page, "Best").click();
  held.release();
  await page.waitForLoadState("networkidle");
  await expect(sort(page, "Best")).toHaveAttribute("aria-selected", "true");
  await expect(comments(page).first()).toContainText("Remark 1.");

  held = await holdActions(page);
  await sort(page, "Old").click();
  await held.waiting;
  await sort(page, "New").click();
  held.release();
  await expect(comments(page).first()).toContainText("Remark 60.");
  await expect(sort(page, "New")).toHaveAttribute("aria-selected", "true");
});
