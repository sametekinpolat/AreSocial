import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { as, expect, test } from "./fixtures";
import { USERS } from "./data";
import { idOf, query } from "./db";

/** Latest, Top and Events are feeds of their own, with the tab in the address (#420). */

test.use(as("member"));

const tag = randomUUID().slice(0, 8);
const club = { id: randomUUID(), name: `hf_${tag}` };
const concert = `Concert ${tag}`;
/** More than a batch, so the last ones are only there after scrolling. */
const POSTS = 40;
const topTitle = (i: number) => `Top ${tag} #${String(i).padStart(2, "0")}`;

test.beforeAll(async () => {
  const ownerId = await idOf("User", "username", USERS.owner.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  // Popular but days old, so they don't push other specs' posts down in Latest.
  await query(
    `INSERT INTO "Post" (id, title, status, "communityId", "userId", upvotes, "createdAt", "updatedAt")
     SELECT gen_random_uuid(), $1 || ' #' || lpad(i::text, 2, '0'), 'PUBLISHED', $2, $3, 5000 - i, now() - interval '6 days', now()
     FROM generate_series(0, $4::int - 1) AS i`,
    [`Top ${tag}`, club.id, ownerId, POSTS]
  );
  // Announced long ago and on right now, so it comes first in Events.
  const postId = randomUUID();
  await query(
    `INSERT INTO "Post" (id, title, status, "communityId", "userId", "createdAt", "updatedAt")
     VALUES ($1, $2, 'PUBLISHED', $3, $4, timestamp '2001-01-01', now())`,
    [postId, concert, club.id, ownerId]
  );
  await query(
    `INSERT INTO "Event" (id, title, "communityId", "creatorId", "postId", "startTime", "endTime")
     VALUES (gen_random_uuid(), $1, $2, $3, $4, now() - interval '1 day', now() + interval '1 day')`,
    [concert, club.id, ownerId, postId]
  );
});

test.afterAll(async () => {
  await query(`DELETE FROM "Event" WHERE "communityId" = $1`, [club.id]);
  await query(`DELETE FROM "Post" WHERE "communityId" = $1`, [club.id]);
  await query(`DELETE FROM "Community" WHERE id = $1`, [club.id]);
});

const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Sort feed" }).getByRole("tab", { name });
const cards = (page: Page) => page.getByRole("article").filter({ hasText: `Top ${tag}` });
const card = (page: Page, title: string) => page.getByRole("article").filter({ hasText: title });
const selected = (page: Page, name: string) => expect(tab(page, name)).toHaveAttribute("aria-selected", "true");

async function scrollToAll(page: Page) {
  await expect(async () => {
    await page.mouse.wheel(0, 20_000);
    await expect(cards(page)).toHaveCount(POSTS, { timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
}

const shownTitles = async (page: Page) =>
  (await cards(page).allInnerTexts()).map((text) => text.match(new RegExp(`Top ${tag} #\\d\\d`))![0]);

test("Events shows an old announcement at once and loads no other posts", async ({ page }) => {
  const batches: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.headers()["next-action"]) batches.push(request.postData() ?? "");
  });
  await page.goto("/");
  await expect(page.getByRole("complementary").getByText(concert)).toBeVisible();
  await tab(page, "Events").click();
  await expect(page).toHaveURL(/\/\?sort=events$/);
  await selected(page, "Events");
  await expect(page.getByRole("article").first()).toContainText(concert);
  await expect(page.getByText("You're all caught up.")).toBeAttached();
  await expect(cards(page)).toHaveCount(0);
  // Batches carry a cursor from the feed.
  expect(batches.filter((body) => body.includes('"events"'))).toEqual([]);
});

test("Top is in order from the first batch, and Back returns to the same tab and place", async ({ page }) => {
  await page.goto("/?sort=top");
  await selected(page, "Top");
  await expect(cards(page).first()).toBeVisible();
  const first = await shownTitles(page);
  expect(first[0]).toBe(topTitle(0));

  await scrollToAll(page);
  const all = await shownTitles(page);
  expect(all).toEqual(Array.from({ length: POSTS }, (_, i) => topTitle(i)));

  const last = topTitle(POSTS - 1);
  await card(page, last).getByRole("link", { name: last }).click();
  await expect(page.getByRole("heading", { name: last, level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/\?sort=top$/);
  await selected(page, "Top");
  await expect(card(page, last)).toBeInViewport();
  await expect(cards(page)).toHaveCount(POSTS);
});

test("Back and Forward between tabs keep each tab's posts", async ({ page }) => {
  await page.goto("/?sort=top");
  await scrollToAll(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await tab(page, "Latest").click();
  await expect(page).toHaveURL(/\/$/);
  await selected(page, "Latest");
  await expect(cards(page)).not.toHaveCount(POSTS);
  await page.goBack();
  await selected(page, "Top");
  await expect(cards(page)).toHaveCount(POSTS);
  await page.goForward();
  await selected(page, "Latest");
});

test("changing tab, also by keyboard, keeps what you wrote", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "What's on your mind?" }).click();
  const title = page.getByPlaceholder("What's on your mind?");
  await title.fill("Half a thought");
  await tab(page, "Top").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/sort=top/);
  await expect(cards(page).first()).toBeVisible();
  await expect(title).toHaveValue("Half a thought");
  await expect(tab(page, "Top")).toBeFocused();
});

test("an unknown tab in the address is Latest", async ({ page }) => {
  await page.goto("/?sort=hot");
  await selected(page, "Latest");
  await expect(page.getByRole("article").first()).toBeVisible();
});
