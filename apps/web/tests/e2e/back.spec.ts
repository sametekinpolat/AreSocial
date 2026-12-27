import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { breakRequests, open, repair } from "./broken-requests";
import { as, expect, test, toast, visible } from "./fixtures";
import { USERS } from "./data";
import { idOf, query } from "./db";

/**
 * #379: after Back and Forward the page shows what you did. Next shows a
 * visited page from the data it fetched before, so votes and saves made
 * since then must come from the tab itself. Chats are in messages.spec.ts.
 */

test.use(as("member"));

// Other specs expect the member's Saved page to be empty.
test.afterEach(async () => {
  const clubs = `SELECT id FROM "Community" WHERE name LIKE 'bk\\_%'`;
  await query(`DELETE FROM "SavedPost" WHERE "postId" IN (SELECT id FROM "Post" WHERE "communityId" IN (${clubs}))`);
  await query(
    `DELETE FROM "SavedComment" WHERE "commentId" IN
       (SELECT c.id FROM "Comment" c JOIN "Post" p ON p.id = c."postId" WHERE p."communityId" IN (${clubs}))`
  );
});

async function makeClub() {
  const club = { id: randomUUID(), name: `bk_${randomUUID().slice(0, 8)}` };
  const ownerId = await idOf("User", "username", USERS.owner.username);
  const memberId = await idOf("User", "username", USERS.member.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $3), ($2, $3)`, [ownerId, memberId, club.id]);
  return { ...club, ownerId, memberId };
}
type Club = Awaited<ReturnType<typeof makeClub>>;

async function makePost(club: Club, title: string, minutesAgo = 0) {
  const id = randomUUID();
  await query(
    `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, 'Some text.', 'PUBLISHED', now() - $5 * interval '1 minute', now())`,
    [id, club.id, club.ownerId, title, minutesAgo]
  );
  return id;
}

async function makeComment(club: Club, postId: string, body: string) {
  const id = randomUUID();
  await query(`INSERT INTO "Comment" (id, "postId", "userId", body, "updatedAt") VALUES ($1, $2, $3, $4, now())`, [
    id,
    postId,
    club.ownerId,
    body,
  ]);
  return id;
}

/** More posts than the first batch holds; the last one is only there after scrolling. */
async function makeLongFeed(club: Club) {
  for (let i = 0; i < 30; i++) await makePost(club, `Post ${i} ${club.name}`, i + 1);
  return `Post 29 ${club.name}`;
}

const card = (page: Page, title: string) => page.getByRole("article").filter({ hasText: title });
const comment = (page: Page, id: string) => page.locator(`#comment-${id}`);
const upvote = (at: Locator) => at.getByRole("button", { name: "Upvote" }).first();

async function expectVote(at: Locator, pressed: boolean, score: number) {
  await expect(upvote(at)).toHaveAttribute("aria-pressed", String(pressed));
  await expect(at.locator('[aria-live="polite"]').filter({ hasText: /^-?\d+$/ }).first()).toHaveText(String(score));
}

/** Votes and waits until the server has it. */
async function vote(at: Locator) {
  await upvote(at).click();
  await expect(upvote(at)).toHaveAttribute("aria-pressed", "true");
  await expect(upvote(at)).toBeEnabled();
}

async function openPost(page: Page, title: string) {
  await card(page, title).getByRole("link", { name: title }).click();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
}

const backToFeed = async (page: Page, club: Club) => {
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/communities/${club.name}$`));
};

async function scrollToEnd(page: Page) {
  await expect(async () => {
    await page.mouse.wheel(0, 20_000);
    await expect(page.getByText("You're all caught up.")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
}

/** Page data asked from the server: not prefetches, and not an action that brings its page along. */
function countPageLoads(page: Page) {
  const loads: string[] = [];
  page.on("request", (request) => {
    const headers = request.headers();
    if (request.method() === "GET" && headers["rsc"] && !headers["next-router-prefetch"] && !headers["next-router-segment-prefetch"])
      loads.push(request.url());
  });
  page.on("response", (response) => {
    if (response.headers()["x-action-revalidated"]) loads.push(`${response.url()} (action)`);
  });
  return loads;
}

test("a vote on a post stays after Back and Forward, without loading a page again", async ({ page }) => {
  const club = await makeClub();
  const [first, second] = [`Feed vote ${club.name}`, `Page vote ${club.name}`];
  await makePost(club, first);
  await makePost(club, second, 1);
  const loads = countPageLoads(page);
  await open(page, `/communities/${club.name}`);

  // In the feed, then Back from the post.
  await vote(card(page, first));
  expect(loads).toEqual([]);
  await openPost(page, first);
  await expectVote(card(page, first), true, 1);
  expect(loads).not.toEqual([]);
  loads.length = 0;
  await backToFeed(page, club);
  await expectVote(card(page, first), true, 1);

  // On the post's page, then Back to the feed.
  await openPost(page, second);
  await vote(card(page, second));
  loads.length = 0;
  await backToFeed(page, club);
  await expectVote(card(page, second), true, 1);

  // Taken back in the feed, then Forward to the page that was left with the vote.
  await upvote(card(page, second)).click();
  await expect(upvote(card(page, second))).toBeEnabled();
  await expectVote(card(page, second), false, 0);
  await page.goForward();
  await expect(page.getByRole("heading", { name: second, level: 1 })).toBeVisible();
  await expectVote(card(page, second), false, 0);
  expect(loads).toEqual([]);
});

test("a vote and a save past the first batch stay after Back, with the scroll position", async ({ page }) => {
  const club = await makeClub();
  const last = await makeLongFeed(club);
  await open(page, `/communities/${club.name}`);
  await scrollToEnd(page);

  await vote(card(page, last));
  await openPost(page, last);
  await backToFeed(page, club);
  await expect(card(page, last)).toBeInViewport();
  await expectVote(card(page, last), true, 1);

  await openPost(page, last);
  await card(page, last).getByRole("button", { name: "Save", exact: true }).click();
  const saved = card(page, last).getByRole("button", { name: "Saved", exact: true });
  await expect(saved).toBeEnabled();
  await backToFeed(page, club);
  await expect(card(page, last)).toBeInViewport();
  await expect(saved).toHaveAttribute("aria-pressed", "true");
  await expectVote(card(page, last), true, 1);
});

test("a vote still on its way when you leave shows once it is stored", async ({ page }) => {
  const club = await makeClub();
  const title = `Slow vote ${club.name}`;
  await makePost(club, title);
  await open(page, `/communities/${club.name}`);

  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/*", async (route) => {
    if (route.request().method() === "POST" && route.request().headers()["next-action"]) await held;
    await route.fallback();
  });
  await upvote(card(page, title)).click();
  // The post's page is read before the vote is stored; Next shows it once the vote is answered.
  const read = page.waitForResponse((response) => {
    const headers = response.request().headers();
    return !!headers["rsc"] && !headers["next-router-prefetch"] && response.url().includes("/comments/");
  });
  await card(page, title).getByRole("link", { name: title }).click();
  await (await read).finished();
  release();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await expectVote(card(page, title), true, 1);
  await backToFeed(page, club);
  await expectVote(card(page, title), true, 1);
});

// Both clear the pages kept for Back, so the feed is read again.
for (const change of ["comment", "save"]) {
  test(`Back keeps the posts loaded further down after a ${change}`, async ({ page }) => {
    const club = await makeClub();
    const last = await makeLongFeed(club);
    await open(page, `/communities/${club.name}`);
    await scrollToEnd(page);
    await openPost(page, last);

    if (change === "comment") {
      await page.getByRole("button", { name: "Add a comment…" }).click();
      await page.getByRole("textbox", { name: "Comment" }).fill("Read again");
      await page.getByRole("button", { name: "Comment", exact: true }).click();
      await expect(page.getByRole("main").getByText("Read again")).toBeVisible();
    } else {
      await card(page, last).getByRole("button", { name: "Save", exact: true }).click();
      await expect(card(page, last).getByRole("button", { name: "Saved", exact: true })).toBeEnabled();
    }
    await backToFeed(page, club);
    await expect(card(page, last)).toBeInViewport();
  });
}

test("a failed vote leaves nothing behind", async ({ page }) => {
  const club = await makeClub();
  const title = `Failed vote ${club.name}`;
  await makePost(club, title);
  await open(page, `/communities/${club.name}`);

  await breakRequests(page, "bad gateway");
  await upvote(card(page, title)).click();
  await expectVote(card(page, title), false, 0);
  await expect(upvote(card(page, title))).toBeEnabled();
  await repair(page);
  await openPost(page, title);
  await expectVote(card(page, title), false, 0);
  await backToFeed(page, club);
  await expectVote(card(page, title), false, 0);
});

test("newer data from the server wins over your earlier vote", async ({ page }) => {
  const club = await makeClub();
  const title = `Changed elsewhere ${club.name}`;
  const id = await makePost(club, title);
  await open(page, `/communities/${club.name}`);
  await vote(card(page, title));

  // Taken back on another device, while someone else voted it down.
  await query(`DELETE FROM "PostVote" WHERE "postId" = $1`, [id]);
  await query(`UPDATE "Post" SET upvotes = 0, downvotes = 1 WHERE id = $1`, [id]);
  await openPost(page, title);
  await expectVote(card(page, title), false, -1);
  await backToFeed(page, club);
  await expectVote(card(page, title), false, -1);
});

test("a vote on a comment stays after Back, also in the profile's plain score", async ({ page }) => {
  const club = await makeClub();
  const title = `Comment votes ${club.name}`;
  const body = `Worth a vote ${club.name}`;
  const id = await makeComment(club, await makePost(club, title), body);
  const row = visible(page.getByRole("listitem").filter({ hasText: body }));
  const comments = page.getByRole("radio", { name: "Comments" }).or(page.getByRole("tab", { name: "Comments" }));

  await open(page, `/u/${USERS.owner.username}`);
  await visible(comments).click();
  await expect(row).toHaveText(/0\s*$/);
  await row.getByRole("link", { name: title }).click();
  await vote(comment(page, id));
  await page.goBack();
  await visible(comments).click();
  await expect(row).toHaveText(/1\s*$/);

  await page.goForward();
  await expectVote(comment(page, id), true, 1);
});

test("a saved comment stays saved after Back, and Saved shows what you saved and unsaved", async ({ page }) => {
  const club = await makeClub();
  const title = `Bookmarks ${club.name}`;
  const postId = await makePost(club, title);
  const [old, fresh] = [`Saved before ${club.name}`, `Saved now ${club.name}`];
  const oldId = await makeComment(club, postId, old);
  const freshId = await makeComment(club, postId, fresh);
  await query(`INSERT INTO "SavedComment" ("userId", "commentId") VALUES ($1, $2)`, [club.memberId, oldId]);
  const comments = page.getByRole("radio", { name: "Comments" }).or(page.getByRole("tab", { name: "Comments" }));
  const row = (body: string) => page.getByRole("listitem").filter({ hasText: body }).filter({ visible: true });

  await open(page, "/saved");
  await visible(comments).click();
  await row(old).getByRole("link", { name: title }).click();
  await comment(page, freshId).getByRole("button", { name: "Save comment" }).click();
  await expect(toast(page, "Comment saved")).toBeVisible();

  // Leave the post and come back.
  await comment(page, freshId).getByRole("link", { name: USERS.owner.username }).first().click();
  await expect(page).toHaveURL(new RegExp(`/u/${USERS.owner.username}$`));
  await page.goBack();
  await expect(comment(page, freshId).getByRole("button", { name: "Unsave comment" })).toHaveAttribute("aria-pressed", "true");
  await comment(page, oldId).getByRole("button", { name: "Unsave comment" }).click();
  await expect(toast(page, "Removed from saved")).toBeVisible();

  // Back to Saved: the new one is there, the other is gone.
  await page.goBack();
  await expect(page).toHaveURL(/\/saved$/);
  await visible(comments).click();
  await expect(row(fresh)).toHaveCount(1);
  await expect(row(old)).toHaveCount(0);

  // Unsaved on Saved itself, then away and Back.
  await row(fresh).getByRole("button", { name: "Unsave comment" }).click();
  await expect(row(fresh)).toHaveCount(0);
  await page.goForward();
  await expect(comment(page, freshId).getByRole("button", { name: "Save comment" })).toHaveAttribute("aria-pressed", "false");
  await page.goBack();
  await visible(comments).click();
  await expect(row(fresh)).toHaveCount(0);
});
