import { randomUUID } from "node:crypto";
import type { Browser, BrowserContextOptions, Page } from "@playwright/test";
import { storageStatePath } from "./data";
import { query } from "./db";
import { expect, logIn, test, visible } from "./fixtures";
import { newUser } from "./new-user";

/**
 * Personal dates and times are in the viewer's zone, also when a page is
 * opened directly (#520). The server runs in UTC (playwright.config.ts) and
 * everything here happened at one moment: 30 November in UTC and New York,
 * already 1 December in Istanbul.
 */
const AT = "2024-11-30T22:30:00Z";
const IN_ISTANBUL = { month: "December 2024", short: "1 Dec 2024", day: "1 December 2024", time: "01:30" };
const IN_NEW_YORK = { month: "November 2024", short: "30 Nov 2024", day: "30 November 2024", time: "17:30" };
type Shown = typeof IN_ISTANBUL;

const ZONES = [
  { zone: "Europe/Istanbul", shown: IN_ISTANBUL },
  { zone: "America/New_York", shown: IN_NEW_YORK },
];

type State = BrowserContextOptions["storageState"];

/** A browser of its own, and the errors React and the page report in it. */
async function openIn(browser: Browser, storageState: State, options: BrowserContextOptions) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, storageState, ...options });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (/hydrat|Minified React error/i.test(m.text())) errors.push(m.text());
  });
  return { context, page, errors };
}

/** Someone with a community, a post, a report, an old data export and a chat, all from `AT`. */
async function makeViewer(browser: Browser) {
  const viewer = await newUser({ createdAt: AT });
  const other = await newUser({ createdAt: AT });
  const club = { id: randomUUID(), name: `vt_${randomUUID().slice(0, 8)}` };
  const gone = `vt_${randomUUID().slice(0, 8)}`;
  const post = randomUUID();
  await query(`INSERT INTO "Community" (id, name, "ownerId", "createdAt") VALUES ($1, $2, $3, $4)`, [club.id, club.name, viewer.id, AT]);
  await query(
    `INSERT INTO "Community" (id, name, "ownerId", "createdAt", "deletedAt", "deletedById") VALUES ($1, $2, $3, $4, $4, $3)`,
    [randomUUID(), gone, viewer.id, AT]
  );
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $3), ($2, $3)`, [viewer.id, other.id, club.id]);
  await query(
    `INSERT INTO "Post" (id, title, status, "communityId", "userId", "createdAt", "updatedAt") VALUES ($1, 'An old post', 'PUBLISHED', $2, $3, $4, $4)`,
    [post, club.id, other.id, AT]
  );
  await query(
    `INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", "postId", category, status, "createdAt")
     VALUES (gen_random_uuid(), $1, $2, $3, $4, 'SPAM', 'PENDING', $5)`,
    [viewer.id, club.id, other.id, post, AT]
  );
  await query(
    `INSERT INTO "DataExport" (id, "userId", status, "requestedAt", "readyAt", "expiresAt") VALUES (gen_random_uuid(), $1, 'EXPIRED', $2, $2, $2)`,
    [viewer.id, AT]
  );
  const chat = await makeChat(viewer.id, other.id, [AT]);

  const { context, page } = await openIn(browser, undefined, {});
  await logIn(page, viewer.username);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  const state = await context.storageState();
  await context.close();
  return { viewer, other, club, gone, post, chat, state };
}

/** A chat with messages "Line 1", "Line 2", … from the other person, sent at `times`. */
async function makeChat(viewerId: string, otherId: string, times: string[]) {
  const id = randomUUID();
  await query(`INSERT INTO "Conversation" (id, "pairKey", "startedById", "createdAt", "lastMessageAt") VALUES ($1, $2, $3, $4, $5)`, [
    id,
    [viewerId, otherId].sort().join(":"),
    otherId,
    times[0],
    times.at(-1),
  ]);
  await query(`INSERT INTO "ConversationParticipant" ("conversationId", "userId") VALUES ($1, $2), ($1, $3)`, [id, viewerId, otherId]);
  await query(
    `INSERT INTO "Message" (id, "conversationId", "senderId", body, "createdAt")
     SELECT gen_random_uuid(), $1, $2, 'Line ' || n, t::timestamp FROM unnest($3::text[]) WITH ORDINALITY AS u(t, n)`,
    [id, otherId, times]
  );
  return id;
}

/** Opens every page that shows such a date, each directly, and checks what it says. */
async function checkPages(page: Page, made: Awaited<ReturnType<typeof makeViewer>>, shown: Shown) {
  const { viewer, other, club, post, chat } = made;
  const main = page.getByRole("main");
  const oldPost = visible(page.locator("article time").filter({ hasText: /2024/ }));

  await page.goto(`/communities/${club.name}/comments/${post}/an_old_post`);
  await expect(oldPost).toHaveText(shown.short);
  await expect(oldPost).toHaveAttribute("title", `${shown.short}, ${shown.time}`);
  await expect(page.locator("body")).toContainText(`Created${shown.month}`);

  await page.goto(`/communities/${club.name}`);
  await expect(oldPost).toHaveText(shown.short);
  await expect(page.locator("body")).toContainText(`Created${shown.month}`);

  await page.goto(`/u/${other.username}`);
  await expect(main).toContainText(`Joined ${shown.month}`);

  await page.goto("/settings/profile");
  await expect(main).toContainText(`Joined${shown.month}`);

  await page.goto("/settings/privacy");
  await expect(main).toContainText(`Your last copy expired on ${shown.short}`);

  await page.goto(`/communities/${club.name}/moderation`);
  await expect(main.getByRole("listitem").filter({ hasText: `reported by ${viewer.username}` })).toContainText(shown.short);

  await page.goto(`/messages/${chat}`);
  const thread = page.getByRole("list", { name: "Messages" });
  await expect(thread.getByRole("separator")).toHaveText(shown.day);
  await expect(visible(thread.locator("time"))).toHaveText(shown.time);
  // The inbox beside it.
  await expect(visible(page.locator("time[title]"))).toHaveText(shown.short);
  await expect(visible(page.locator("time[title]"))).toHaveAttribute("title", `${shown.short}, ${shown.time}`);
}

test("dates and times are the viewer's own on pages opened directly", async ({ browser }) => {
  test.setTimeout(120_000);
  const made = await makeViewer(browser);

  for (const { zone, shown } of ZONES) {
    const { context, page, errors } = await openIn(browser, made.state, { timezoneId: zone });
    await checkPages(page, made, shown);
    expect(errors, `errors in ${zone}`).toEqual([]);
    await context.close();

    const admin = await openIn(browser, storageStatePath("admin"), { timezoneId: zone });
    await admin.page.goto("/moderation");
    await expect(admin.page.getByRole("listitem").filter({ hasText: made.gone })).toContainText(`on ${shown.short}`);
    expect(admin.errors, `the admin's errors in ${zone}`).toEqual([]);
    await admin.context.close();
  }

  // The server can't tell the viewer's zone: what it sends is Istanbul time.
  const { context } = await openIn(browser, made.state, {});
  const sent = async (path: string) => (await (await context.request.get(path)).text()).replaceAll("<!-- -->", "");
  const post = await sent(`/communities/${made.club.name}/comments/${made.post}/an_old_post`);
  expect(post).toContain(`title="${IN_ISTANBUL.short}, ${IN_ISTANBUL.time}">${IN_ISTANBUL.short}</time>`);
  expect(await sent(`/u/${made.other.username}`)).toContain(`Joined ${IN_ISTANBUL.month}`);
  const chat = await sent(`/messages/${made.chat}`);
  expect(chat).toContain(`>${IN_ISTANBUL.day}</li>`);
  expect(chat).toContain(`>${IN_ISTANBUL.time}</time>`);
  await context.close();
});

test("a time ago starts from the server's clock, then follows the browser's", async ({ browser }) => {
  const made = await makeViewer(browser);
  await query(`UPDATE "Post" SET "createdAt" = (now() AT TIME ZONE 'UTC') - interval '5 minutes 30 seconds' WHERE id = $1`, [made.post]);
  const { context, page, errors } = await openIn(browser, made.state, { timezoneId: "Europe/Istanbul" });
  // Ten minutes ahead, so the two can't agree by luck.
  await page.clock.install({ time: Date.now() + 10 * 60_000 });
  const response = await page.goto(`/communities/${made.club.name}/comments/${made.post}/an_old_post`);
  expect(await response!.text()).toMatch(/>5m(?: ago)?<\/time>/);
  await expect(visible(page.locator("article time"))).toHaveText(/^15m/);
  expect(errors).toEqual([]);
  await context.close();
});

test("a chat stays at its newest message when the days move", async ({ browser }) => {
  const made = await makeViewer(browser);
  const someone = await newUser();
  // One day in Istanbul, where the server starts; midnight in New York falls before the last three.
  const minutes = (n: number) => new Date(Date.parse("2024-12-01T04:30:00Z") + n * 60_000).toISOString();
  const chat = await makeChat(made.viewer.id, someone.id, Array.from({ length: 33 }, (_, i) => minutes(i)));
  const { context, page, errors } = await openIn(browser, made.state, { timezoneId: "America/New_York" });
  await page.goto(`/messages/${chat}`);
  const thread = page.getByRole("list", { name: "Messages" });
  await expect(thread.getByRole("separator")).toHaveText(["30 November 2024", "1 December 2024"]);
  await expect(thread.getByText("Line 33", { exact: true })).toBeInViewport({ ratio: 1 });
  const below = await thread.evaluate((list) => {
    const box = list.parentElement!;
    return box.scrollHeight - box.scrollTop - box.clientHeight;
  });
  expect(below).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
  await context.close();
});
