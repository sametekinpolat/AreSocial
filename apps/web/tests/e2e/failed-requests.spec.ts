import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { NETWORK_MESSAGE, UNEXPECTED_MESSAGE } from "@aresocial/shared/request-errors";
import { as, expect, test, toast, visible } from "./fixtures";
import { USERS } from "./data";
import { idOf, one, query } from "./db";

/**
 * #370: a failed request shows an error and never replaces the page, and
 * what was written stays. RSVP and Save do what the button says, even when
 * the page is out of date.
 */

test.use(as("member"));

const SERVER_ACTIONS = "**/*";

/** Makes every server action fail: without a connection, or with a proxy's error page. */
async function breakRequests(page: Page, how: "offline" | "bad gateway" = "offline") {
  await page.route(SERVER_ACTIONS, (route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"]) return route.fallback();
    if (how === "offline") return route.abort("internetdisconnected");
    return route.fulfill({ status: 502, contentType: "text/html", body: "<h1>Bad gateway</h1>" });
  });
}
const repair = (page: Page) => page.unroute(SERVER_ACTIONS);

/** Marks the loaded document, so a reload or full navigation is noticed. */
const mark = (page: Page) => page.evaluate(() => void ((window as { samePage?: boolean }).samePage = true));
async function expectSamePage(page: Page) {
  expect(await page.evaluate(() => (window as { samePage?: boolean }).samePage)).toBe(true);
  await expect(page.getByText("We couldn't load this page", { exact: false })).toHaveCount(0);
}

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await mark(page);
}

/** A community of the owner's; the member is in it unless `joined` is false. */
async function makeClub({ joined = true } = {}) {
  const club = { id: randomUUID(), name: `fr_${randomUUID().slice(0, 8)}` };
  const ownerId = await idOf("User", "username", USERS.owner.username);
  const memberId = await idOf("User", "username", USERS.member.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  for (const id of joined ? [ownerId, memberId] : [ownerId]) {
    await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [id, club.id]);
  }
  return { ...club, ownerId, memberId };
}
type Club = Awaited<ReturnType<typeof makeClub>>;

async function makePost(club: Club, userId: string, title: string, minutesAgo = 0) {
  const id = randomUUID();
  await query(
    `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, 'Some text.', 'PUBLISHED', now() - $5 * interval '1 minute', now())`,
    [id, club.id, userId, title, minutesAgo]
  );
  return id;
}

async function makeComment(postId: string, userId: string, body: string, parentId: string | null = null, minutesAgo = 0) {
  const id = randomUUID();
  await query(
    `INSERT INTO "Comment" (id, "postId", "userId", body, "parentCommentId", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5, now() - $6 * interval '1 minute', now())`,
    [id, postId, userId, body, parentId, minutesAgo]
  );
  return id;
}

/** An event with its announcement post. */
async function makeEvent(club: Club) {
  const title = `Film night ${club.name}`;
  const postId = await makePost(club, club.ownerId, title);
  const id = randomUUID();
  await query(
    `INSERT INTO "Event" (id, "communityId", "creatorId", "postId", title, "startTime", "endTime")
     VALUES ($1, $2, $3, $4, $5, now() + interval '2 days', now() + interval '3 days')`,
    [id, club.id, club.ownerId, postId, title]
  );
  return { id, postId, title };
}

const count = async (sql: string, params: unknown[]) => Number((await one<{ n: string }>(sql, params)).n);

const comment = (page: Page, id: string) => page.locator(`#comment-${id}`);

test("a post keeps its title, text, community and flair, and can be sent again", async ({ page }) => {
  const club = await makeClub();
  await query(`INSERT INTO "PostFlair" (id, "communityId", name) VALUES ($1, $2, 'Question')`, [randomUUID(), club.id]);
  const title = `Lost connection ${club.name}`;

  await open(page, `/communities/${club.name}`);
  await page.getByRole("button", { name: `Share something with c/${club.name}` }).click();
  await page.getByRole("textbox", { name: "Post title" }).fill(title);
  const body = page.getByRole("textbox", { name: "Post body" });
  await body.fill("A long text I don't want to write twice.");
  await page.getByRole("group", { name: "Flair" }).getByRole("button", { name: "Question" }).click();

  for (const [how, message] of [
    ["offline", NETWORK_MESSAGE],
    ["bad gateway", UNEXPECTED_MESSAGE],
  ] as const) {
    await breakRequests(page, how);
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect(page.getByRole("main").getByText(message)).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Post title" })).toHaveValue(title);
    await expect(body).toContainText("A long text I don't want to write twice.");
    await repair(page);
  }
  await expectSamePage(page);

  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByRole("article").filter({ hasText: title })).toBeVisible();
  expect(
    await one(`SELECT p.body, f.name::text AS flair FROM "Post" p JOIN "PostFlair" f ON f.id = p."flairId" WHERE p.title = $1`, [title])
  ).toEqual({ body: "A long text I don't want to write twice.", flair: "Question" });
});

test("the home page's composer keeps the chosen community", async ({ page }) => {
  const club = await makeClub();
  const title = `From home ${club.name}`;
  await open(page, "/");
  await page.getByRole("button", { name: "What's on your mind?" }).click();
  await page.getByRole("textbox", { name: "Post title" }).fill(title);
  await page.locator("form").getByRole("button", { name: /community/i }).click();
  await page.getByRole("menuitem", { name: new RegExp(club.name) }).click();

  await breakRequests(page);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByRole("main").getByText(NETWORK_MESSAGE)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Post title" })).toHaveValue(title);
  await expectSamePage(page);

  await repair(page);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByRole("article").filter({ hasText: title })).toBeVisible();
  expect(await count(`SELECT count(*) AS n FROM "Post" WHERE title = $1 AND "communityId" = $2`, [title, club.id])).toBe(1);
});

test("a comment, a reply and an edit keep their text; a failed delete says so", async ({ page }) => {
  const club = await makeClub();
  const postId = await makePost(club, club.ownerId, `Talk ${club.name}`);
  const theirs = await makeComment(postId, club.ownerId, "What do you think?");
  const own = await makeComment(postId, club.memberId, "My first thought");
  await open(page, `/posts/${postId}`);

  // Comment.
  await page.getByRole("button", { name: "Add a comment…" }).click();
  const box = page.getByRole("textbox", { name: "Comment", exact: true });
  await box.fill("A careful comment");
  await breakRequests(page);
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(page.getByText(NETWORK_MESSAGE)).toBeVisible();
  await expect(box).toContainText("A careful comment");
  await repair(page);
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(toast(page, "Comment posted")).toBeVisible();
  await expect(page.getByText(NETWORK_MESSAGE)).toHaveCount(0);

  // Reply.
  await comment(page, theirs).getByRole("button", { name: "Reply" }).click();
  const reply = comment(page, theirs).getByRole("textbox", { name: "Reply" });
  await reply.fill("A careful reply");
  await breakRequests(page);
  await comment(page, theirs).getByRole("button", { name: "Reply", exact: true }).last().click();
  await expect(comment(page, theirs).getByText(NETWORK_MESSAGE)).toBeVisible();
  await expect(reply).toContainText("A careful reply");
  await repair(page);
  await comment(page, theirs).getByRole("button", { name: "Reply", exact: true }).last().click();
  await expect(toast(page, "Reply posted")).toBeVisible();

  // Edit.
  const menu = comment(page, own).getByRole("button", { name: "More comment actions" });
  await menu.click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const edit = page.getByRole("textbox", { name: "Edit comment" });
  await edit.fill("My better thought");
  await breakRequests(page);
  const save = comment(page, own).getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(comment(page, own).getByText(NETWORK_MESSAGE)).toBeVisible();
  await expect(edit).toContainText("My better thought");
  await repair(page);
  await save.click();
  await expect(edit).toHaveCount(0);
  await expect(comment(page, own)).toContainText("My better thought");

  // Delete.
  await breakRequests(page);
  await menu.click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("menuitem", { name: "Tap again to delete" }).click();
  await expect(comment(page, own).getByText(NETWORK_MESSAGE)).toBeVisible();
  await expect(comment(page, own)).toContainText("My better thought");
  await expectSamePage(page);
});

test("editing and deleting a post fail with an error, and work once the connection is back", async ({ page }) => {
  const club = await makeClub();
  const title = `Mine ${club.name}`;
  const postId = await makePost(club, club.memberId, title);
  await open(page, `/posts/${postId}`);
  const main = page.getByRole("main");

  await page.getByRole("button", { name: "Post options" }).click();
  await page.getByRole("menuitem", { name: "Edit post" }).click();
  const field = page.getByRole("textbox", { name: "Post title" });
  await field.fill(`${title} edited`);
  await breakRequests(page);
  // The card's bookmark button is also called "Save"; the form's comes first.
  const save = main.getByRole("button", { name: "Save", exact: true }).first();
  await save.click();
  await expect(main.getByText(NETWORK_MESSAGE)).toBeVisible();
  await expect(field).toHaveValue(`${title} edited`);
  await repair(page);
  await save.click();
  await expect(toast(page, "Post updated")).toBeVisible();

  const confirm = page.getByRole("dialog", { name: "Delete post?" });
  const remove = async () => {
    await page.getByRole("button", { name: "Post options" }).click();
    await page.getByRole("menuitem", { name: "Delete post" }).click();
    await confirm.getByRole("button", { name: "Delete", exact: true }).click();
  };
  await breakRequests(page);
  await remove();
  await expect(confirm).toBeHidden();
  await expect(main.getByText(NETWORK_MESSAGE)).toBeVisible();
  await expectSamePage(page);
  await repair(page);
  await remove();
  await expect(toast(page, "Post deleted")).toBeVisible();
});

test("opening the editor from a feed card fails with an error, and works on the next try", async ({ page }) => {
  const club = await makeClub();
  await makePost(club, club.memberId, `Card ${club.name}`);
  await open(page, `/communities/${club.name}`);
  const card = page.getByRole("article").filter({ hasText: `Card ${club.name}` });
  const edit = async () => {
    await card.getByRole("button", { name: "Post options" }).click();
    await page.getByRole("menuitem", { name: "Edit post" }).click();
  };
  await breakRequests(page);
  await edit();
  await expect(card.getByText(NETWORK_MESSAGE)).toBeVisible();
  await expectSamePage(page);
  await repair(page);
  await edit();
  await expect(page.getByRole("textbox", { name: "Post title" })).toHaveValue(`Card ${club.name}`);
});

test("join, vote, save and RSVP go back, without replacing or reloading the page", async ({ page }) => {
  const club = await makeClub({ joined: false });
  const event = await makeEvent(club);
  const commentId = await makeComment(event.postId, club.ownerId, "See you there");
  await open(page, `/posts/${event.postId}`);
  await breakRequests(page);
  const main = page.getByRole("main");
  const failed = toast(page, NETWORK_MESSAGE).first();
  /** Presses, waits for the error, and lets it go before the next one. */
  const press = async (button: ReturnType<Page["getByRole"]>) => {
    await button.click();
    await expect(failed).toBeVisible();
    await expect(button).toBeEnabled();
    await expect(button).toHaveAttribute("aria-pressed", "false");
  };

  await press(visible(main.getByRole("button", { name: `Join c/${club.name}` })));
  const card = main.getByRole("article").first();
  await press(card.getByRole("button", { name: "Upvote" }));
  await press(card.getByRole("button", { name: /^Save/ }));
  await press(card.getByRole("button", { name: "RSVP", exact: true }));
  await expect(card).toContainText("0 going");
  await press(comment(page, commentId).getByRole("button", { name: "Upvote" }));
  await press(comment(page, commentId).getByRole("button", { name: "Save comment" }));

  // A refresh after a failed join would leave the page a moment later.
  await page.waitForTimeout(1_000);
  await expectSamePage(page);

  // And everything still works afterwards.
  await repair(page);
  await visible(main.getByRole("button", { name: `Join c/${club.name}` })).click();
  await expect(toast(page, `Joined c/${club.name}`)).toBeVisible();
});

test("leaving and blocking fail with an error", async ({ page }) => {
  const club = await makeClub();
  await open(page, `/communities/${club.name}`);
  await breakRequests(page);
  const joined = visible(page.getByRole("button", { name: "Joined" }));
  await joined.click();
  await page.getByRole("menuitem", { name: `Leave c/${club.name}` }).click();
  await expect(toast(page, NETWORK_MESSAGE).first()).toBeVisible();
  await expect(joined).toBeVisible();
  await expectSamePage(page);
  expect(await count(`SELECT count(*) AS n FROM "CommunityMember" WHERE "communityId" = $1`, [club.id])).toBe(2);

  await repair(page);
  await open(page, `/u/${USERS.outsider.username}`);
  await breakRequests(page);
  await page.getByRole("button", { name: `Block u/${USERS.outsider.username}` }).click();
  await page.getByRole("button", { name: `Tap again to block u/${USERS.outsider.username}` }).click();
  await expect(toast(page, NETWORK_MESSAGE).first()).toBeVisible();
  await expect(page.getByRole("button", { name: `Block u/${USERS.outsider.username}` })).toBeVisible();
  await expectSamePage(page);
});

test("a feed batch that fails while scrolling keeps the posts and offers Try again", async ({ page }) => {
  const club = await makeClub();
  for (let i = 1; i <= 40; i++) await makePost(club, club.ownerId, `Feed ${i} of ${club.name}`, i);
  await open(page, `/communities/${club.name}?sort=new`);
  const posts = page.getByRole("article");
  const shown = await posts.count();
  expect(shown).toBeLessThan(40);

  await breakRequests(page);
  await posts.last().scrollIntoViewIfNeeded();
  await expect(page.getByText(NETWORK_MESSAGE)).toBeVisible();
  await expect(posts).toHaveCount(shown);
  await expectSamePage(page);

  await repair(page);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.poll(() => posts.count()).toBeGreaterThan(shown);
});

test("sorting and loading comments or replies fail with an error and keep what is shown", async ({ page }) => {
  const club = await makeClub();
  const postId = await makePost(club, club.ownerId, `Busy ${club.name}`);
  const first = await makeComment(postId, club.ownerId, "Comment with replies", null, 500);
  for (let i = 1; i <= 25; i++) await makeComment(postId, club.ownerId, `Reply ${i}.`, first, 400 - i);
  for (let i = 1; i <= 55; i++) await makeComment(postId, club.ownerId, `Top ${i}.`, null, 300 - i);
  await open(page, `/posts/${postId}`);
  const failed = toast(page, NETWORK_MESSAGE).first();
  const comments = page.locator("li[id^=comment-]");
  const shown = await comments.count();

  await breakRequests(page);
  await visible(page.getByRole("button", { name: /Show \d+ more repl/ })).click();
  await expect(failed).toBeVisible();
  await page.getByRole("button", { name: "Load more comments" }).click();
  await expect(page.getByRole("button", { name: "Load more comments" })).toBeEnabled();

  // The sort goes back, so choosing it again asks again.
  const newest = page.getByRole("tablist", { name: "Sort comments" }).getByRole("tab", { name: "New" });
  await newest.click();
  await expect(page.getByRole("button", { name: "Load more comments" })).toBeEnabled();
  await expect(comments).toHaveCount(shown);
  await expectSamePage(page);

  await repair(page);
  await newest.click();
  await expect(comments.first()).toContainText("Top 55.");
});

test("a report loads again after an error, and keeps its note", async ({ page }) => {
  const club = await makeClub();
  const postId = await makePost(club, club.ownerId, `Reported ${club.name}`);
  await open(page, `/posts/${postId}`);
  await breakRequests(page);
  await page.getByRole("button", { name: "Post options" }).click();
  await page.getByRole("menuitem", { name: "Report post" }).click();
  const sheet = page.getByRole("dialog", { name: "Report post" });
  await expect(sheet.getByText(NETWORK_MESSAGE)).toBeVisible();
  await repair(page);
  await sheet.getByRole("button", { name: "Try again" }).click();
  await sheet.getByRole("button", { name: /Spam/ }).click();
  await sheet.getByRole("textbox").fill("Posted everywhere");

  await breakRequests(page);
  const send = sheet.getByRole("button", { name: "Send report" });
  await send.click();
  await expect(sheet.getByText(NETWORK_MESSAGE)).toBeVisible();
  await expect(sheet.getByRole("textbox")).toHaveValue("Posted everywhere");
  await expectSamePage(page);
  await repair(page);
  await send.click();
  await expect(toast(page, "Report sent")).toBeVisible();
});

test.describe("as a moderator", () => {
  test.use(as("owner"));

  test("hidden photos load again after an error", async ({ page }) => {
    const club = await makeClub();
    await query(
      `INSERT INTO "CommunityModerator" ("userId", "communityId", "canManagePosts") VALUES ($1, $2, true)`,
      [club.ownerId, club.id]
    );
    const postId = await makePost(club, club.memberId, `Removed ${club.name}`);
    await query(`UPDATE "Post" SET status = 'REMOVED' WHERE id = $1`, [postId]);
    await query(
      `INSERT INTO "Media" (id, "userId", "postId", type, purpose, status, "sourceKey", "declaredMime", "declaredSize", width, height, "attachedAt")
       SELECT $1, $2, $3, type, purpose, status, $4, "declaredMime", "declaredSize", width, height, now()
       FROM "Media" WHERE "sourceKey" = 'e2e/photo-source'`,
      [randomUUID(), club.memberId, postId, `e2e/${postId}`]
    );
    await open(page, `/communities/${club.name}/moderation`);
    await page.getByRole("tab", { name: "Posts" }).click();
    await breakRequests(page);
    await visible(page.getByRole("button", { name: "View photos" })).click();
    await expect(page.getByText(NETWORK_MESSAGE)).toBeVisible();
    await repair(page);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText(NETWORK_MESSAGE)).toHaveCount(0);
    await expectSamePage(page);
  });
});

test("an out-of-date RSVP button does what it says, on the post and in the events panel", async ({ page }) => {
  const club = await makeClub();
  const event = await makeEvent(club);
  const going = () => count(`SELECT count(*) AS n FROM "EventParticipant" WHERE "eventId" = $1 AND "userId" = $2`, [event.id, club.memberId]);
  const add = (userId: string) => query(`INSERT INTO "EventParticipant" ("eventId", "userId") VALUES ($1, $2)`, [event.id, userId]);
  const clear = () => query(`DELETE FROM "EventParticipant" WHERE "eventId" = $1`, [event.id]);

  for (const place of ["post", "panel"] as const) {
    const at = (p: Page) =>
      place === "post"
        ? p.getByRole("main").getByRole("article").first()
        : visible(p.getByRole("listitem").filter({ hasText: event.title }));
    const path = place === "post" ? `/posts/${event.postId}` : `/communities/${club.name}`;

    // The page says RSVP, but both people already go.
    await clear();
    await open(page, path);
    await add(club.memberId);
    await add(club.ownerId);
    await at(page).getByRole("button", { name: /RSVP/ }).click();
    await expect(toast(page, "You're going! 🎉")).toBeVisible();
    await expect(at(page)).toContainText("2 going");
    expect(await going()).toBe(1);

    // The page says Going, but the RSVP is already gone.
    await open(page, path);
    await clear();
    await at(page).getByRole("button", { name: /Going|Cancel/ }).click();
    await expect(toast(page, "You're no longer going")).toBeVisible();
    await expect(at(page)).toContainText("0 going");
    expect(await going()).toBe(0);
  }
});

test("an out-of-date Save button on a comment does what it says", async ({ page }) => {
  const club = await makeClub();
  const postId = await makePost(club, club.ownerId, `Bookmarks ${club.name}`);
  const id = await makeComment(postId, club.ownerId, "Worth keeping");
  const saved = () => count(`SELECT count(*) AS n FROM "SavedComment" WHERE "commentId" = $1`, [id]);

  await open(page, `/posts/${postId}`);
  await query(`INSERT INTO "SavedComment" ("userId", "commentId") VALUES ($1, $2)`, [club.memberId, id]);
  await comment(page, id).getByRole("button", { name: "Save comment" }).click();
  await expect(toast(page, "Comment saved")).toBeVisible();
  expect(await saved()).toBe(1);

  await open(page, `/posts/${postId}`);
  await query(`DELETE FROM "SavedComment" WHERE "commentId" = $1`, [id]);
  await comment(page, id).getByRole("button", { name: "Unsave comment" }).click();
  await expect(toast(page, "Removed from saved")).toBeVisible();
  expect(await saved()).toBe(0);
});
