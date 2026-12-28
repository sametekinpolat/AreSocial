import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { ALREADY_POSTED_MESSAGE, EVENT_ALREADY_CREATED_MESSAGE } from "@aresocial/shared/client-key";
import { NETWORK_MESSAGE } from "@aresocial/shared/request-errors";
import { open } from "./broken-requests";
import { USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test, toast, visible } from "./fixtures";
import { newUser } from "./new-user";

/** #369: the server saves something, its answer gets lost, and trying again never creates a second one. */

test.use(as("owner"));

async function makeClub() {
  const club = { id: randomUUID(), name: `sr_${randomUUID().slice(0, 8)}` };
  const ownerId = await idOf("User", "username", USERS.owner.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [ownerId, club.id]);
  await query(`INSERT INTO "CommunityModerator" ("userId", "communityId", "canManagePosts") VALUES ($1, $2, true)`, [ownerId, club.id]);
  return club;
}

/** Lets the next server action that contains `text` reach the server, then drops its answer. */
async function loseAnswer(page: Page, text: string) {
  let lost = false;
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (lost || request.method() !== "POST" || !request.headers()["next-action"] || !request.postData()?.includes(text)) return route.fallback();
    lost = true;
    await route.fetch();
    return route.abort("connectionreset");
  });
}

const networkError = (page: Page) => visible(page.getByText(NETWORK_MESSAGE));

async function writePost(page: Page, club: { name: string }, title: string) {
  await open(page, `/communities/${club.name}`);
  await page.getByRole("button", { name: `Share something with c/${club.name}` }).click();
  await page.getByRole("textbox", { name: "Post title" }).fill(title);
  await loseAnswer(page, title);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(networkError(page)).toBeVisible();
}
const posts = (club: { id: string }) => query<{ title: string }>(`SELECT title FROM "Post" WHERE "communityId" = $1`, [club.id]);

test("a post is created once when it's sent again", async ({ page }) => {
  const club = await makeClub();
  await writePost(page, club, "Exam tips");
  expect(await posts(club)).toHaveLength(1);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByRole("article").filter({ hasText: "Exam tips" })).toHaveCount(1);
  expect(await posts(club)).toEqual([{ title: "Exam tips" }]);
});

test("a post changed before trying again is saved as an edit", async ({ page }) => {
  const club = await makeClub();
  await writePost(page, club, "Exam tips");
  const title = page.getByRole("textbox", { name: "Post title" });
  await title.fill("Exam tips, part 2");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(visible(page.getByText(ALREADY_POSTED_MESSAGE))).toBeVisible();
  await expect(title).toHaveValue("Exam tips, part 2");
  expect(await posts(club)).toEqual([{ title: "Exam tips" }]);

  // Not the bookmark button of the post's card.
  await page.locator("form").filter({ has: title }).getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("article").filter({ hasText: "Exam tips, part 2" })).toHaveCount(1);
  expect(await posts(club)).toEqual([{ title: "Exam tips, part 2" }]);
});

test("a comment is created once, and one changed in between is saved as an edit", async ({ page }) => {
  const club = await makeClub();
  const postId = randomUUID();
  const ownerId = await idOf("User", "username", USERS.owner.username);
  await query(
    `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "updatedAt") VALUES ($1, $2, $3, 'Ask here', 'Text.', 'PUBLISHED', now())`,
    [postId, club.id, ownerId]
  );
  const comments = async () =>
    (await query<{ body: string }>(`SELECT body FROM "Comment" WHERE "postId" = $1 ORDER BY "createdAt"`, [postId])).map((c) => c.body);
  await open(page, `/posts/${postId}`);
  const box = page.getByRole("textbox", { name: "Comment" });
  const send = page.getByRole("button", { name: "Comment", exact: true });

  await page.getByRole("button", { name: "Add a comment…" }).click();
  await box.fill("Which room?");
  await loseAnswer(page, "Which room?");
  await send.click();
  await expect(networkError(page)).toBeVisible();
  await send.click();
  await expect(toast(page, "Comment posted")).toBeVisible();
  await expect(page.getByRole("main").getByText("Which room?")).toHaveCount(1);
  expect(await comments()).toEqual(["Which room?"]);

  await page.getByRole("button", { name: "Add a comment…" }).click();
  await box.fill("And when?");
  await loseAnswer(page, "And when?");
  await send.click();
  await expect(networkError(page)).toBeVisible();
  await box.fill("And at what time?");
  await send.click();
  await expect(visible(page.getByText(ALREADY_POSTED_MESSAGE))).toBeVisible();
  expect(await comments()).toEqual(["Which room?", "And when?"]);
  await page.locator("form").filter({ has: box }).getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(comments).toEqual(["Which room?", "And at what time?"]);
  await expect(box).toHaveCount(0);
  await expect(page.getByRole("main").getByText("And at what time?")).toHaveCount(1);
  await expect(page.getByRole("main").getByText("And when?")).toHaveCount(0);
});

test("an event is created once, and the form says when it lacks the latest changes", async ({ page }) => {
  const club = await makeClub();
  await open(page, `/communities/${club.name}`);
  await visible(page.getByRole("button", { name: "Schedule", exact: true })).click();
  const title = visible(page.locator("#event-title"));
  await title.fill("Film night");
  await visible(page.locator("#event-date")).fill(new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10));
  await visible(page.locator("#event-start")).fill("18:00");
  await visible(page.locator("#event-end")).fill("20:00");
  const schedule = visible(page.getByRole("button", { name: "Schedule event" }));
  await loseAnswer(page, "Film night");
  await schedule.click();
  await expect(networkError(page)).toBeVisible();

  await title.fill("Film night at eight");
  await schedule.click();
  await expect(visible(page.getByText(EVENT_ALREADY_CREATED_MESSAGE))).toBeVisible();
  await expect(visible(page.getByRole("link", { name: "View the event" }))).toBeVisible();
  await title.fill("Film night");
  await schedule.click();
  await expect(page.locator("#event-title")).toHaveCount(0);
  expect(await query(`SELECT title FROM "Event" WHERE "communityId" = $1`, [club.id])).toEqual([{ title: "Film night" }]);
});

test("a message is sent once", async ({ page }) => {
  const friend = await newUser();
  await open(page, `/u/${friend.username}`);
  await page.getByRole("link", { name: "Message", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Message", exact: true });
  await box.fill("Are you coming?");
  await loseAnswer(page, "Are you coming?");
  await page.getByRole("button", { name: "Send" }).click();
  // The live stream may show that it arrived before anyone can press Retry.
  const thread = page.getByRole("list", { name: "Messages" });
  const retry = page.getByRole("button", { name: /Retry/ });
  await expect(toast(page, NETWORK_MESSAGE)).toBeVisible();
  if (await retry.isVisible()) await retry.click();
  await expect(page).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
  await expect(thread.getByText("Are you coming?", { exact: true })).toHaveCount(1);
  await expect(thread.getByText(/Not sent|Sending/)).toHaveCount(0);
  expect(await query(`SELECT m.id FROM "Message" m JOIN "ConversationParticipant" p USING ("conversationId") WHERE p."userId" = $1`, [friend.id])).toHaveLength(1);
});
