import { randomUUID } from "node:crypto";
import type { Browser, Page } from "@playwright/test";
import { expect, test, visible } from "./fixtures";
import { storageStatePath, USERS } from "./data";
import { idOf, one, query } from "./db";
import { EVENT_LIMITS } from "@aresocial/shared/validations/events";

/**
 * Event times are Istanbul time everywhere (#360). The server runs in UTC
 * (playwright.config.ts), so a time formatted without a zone shows up here
 * as a wrong time or as a hydration error.
 */

const NOTE = "Istanbul time";
const DAY = 86_400_000;

/** A page of the owner's in a browser set to `timezoneId`, and the errors React and the page report. */
async function openIn(browser: Browser, timezoneId: string) {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    storageState: storageStatePath("owner"),
    timezoneId,
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (/hydrat|Minified React error/i.test(m.text())) errors.push(m.text());
  });
  return { context, page, errors };
}

/** A new community of the owner's, who can schedule events in it. */
async function createClub() {
  const name = `ev_${randomUUID().slice(0, 8)}`;
  const id = randomUUID();
  const ownerId = await idOf("User", "username", USERS.owner.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [id, name, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [ownerId, id]);
  await query(`INSERT INTO "CommunityModerator" ("userId", "communityId", "canManagePosts") VALUES ($1, $2, true)`, [ownerId, id]);
  return name;
}

/** `days` from now as the form takes it, and the words the ticket shows for it. */
function dayIn(days: number) {
  const date = new Date(Date.now() + days * DAY);
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(date);
  return { value: date.toISOString().slice(0, 10), stub: `${part({ month: "short" })}${part({ day: "numeric" })}`, weekday: part({ weekday: "long" }) };
}

async function schedule(page: Page, club: string, event: { title: string; date: string; start: string; end: string }) {
  await page.goto(`/communities/${club}`);
  await visible(page.getByRole("button", { name: "Schedule", exact: true })).click();
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Schedule event" }) });
  await form.getByLabel("Title").fill(event.title);
  await form.getByLabel("Date").fill(event.date);
  await form.getByLabel("Starts").fill(event.start);
  await form.getByLabel("Ends").fill(event.end);
  return form;
}

test("a typed time is Istanbul time, and reads the same on every page and in every zone", async ({ browser }) => {
  test.setTimeout(90_000);
  const club = await createClub();
  const day = dayIn(3);
  // The second starts on the day before in UTC.
  const events = [
    { title: `Film night ${club}`, start: "18:00", end: "20:00", utc: "15:00" },
    { title: `Night walk ${club}`, start: "00:30", end: "02:00", utc: "21:30" },
  ];

  const organiser = await openIn(browser, "America/New_York");
  for (const event of events) {
    const form = await schedule(organiser.page, club, { ...event, date: day.value });
    await expect(form).toContainText(`${day.stub}${day.weekday}${event.start} – ${event.end}${NOTE}`);
    await form.getByRole("button", { name: "Schedule event" }).click();
    // The form closes once the event is saved, and offers to schedule another.
    await expect(visible(organiser.page.getByRole("button", { name: "Schedule", exact: true }))).toBeVisible();
    const stored = await one<{ at: string }>(`SELECT to_char("startTime", 'HH24:MI') AS at FROM "Event" WHERE title = $1`, [event.title]);
    expect(stored.at).toBe(event.utc);
  }
  await organiser.context.close();

  for (const { zone, note } of [
    { zone: "Europe/Istanbul", note: false },
    { zone: "America/New_York", note: true },
  ]) {
    const { context, page, errors } = await openIn(browser, zone);
    for (const event of events) {
      const ticket = `${day.stub}${day.weekday}${event.start} – ${event.end}${note ? NOTE : ""}0 going`;
      const { postId } = await one<{ postId: string }>(`SELECT "postId" FROM "Event" WHERE title = $1`, [event.title]);

      // The post, opened directly.
      await page.goto(`/posts/${postId}`);
      const main = page.getByRole("main");
      await expect(main).toContainText(ticket);
      await main.getByRole("button", { name: "RSVP", exact: true }).click();
      await expect(main).toContainText(ticket.replace("0 going", "1 going"));
      await main.getByRole("button", { name: "Going", exact: true }).click();
      await expect(main).toContainText(ticket);
      await expect(main.getByRole("button", { name: "RSVP", exact: true })).toBeEnabled();

      // The community's list and the home page's, opened directly.
      await page.goto(`/communities/${club}`);
      await expect(visible(page.getByRole("listitem").filter({ hasText: event.title }))).toContainText(`${day.stub}${event.title}${event.start} · 0 going`);
      await page.goto("/");
      await expect(visible(page.getByRole("complementary").getByRole("listitem").filter({ hasText: event.title }))).toContainText(day.stub);

      // And after navigating inside the site.
      const card = page.getByRole("article").filter({ hasText: event.title });
      await expect(card).toContainText(ticket);
      await card.getByRole("link", { name: event.title }).click();
      await expect(page).toHaveURL(/\/comments\//);
      await expect(main).toContainText(ticket);
    }
    expect(errors, `errors in ${zone}`).toEqual([]);
    await context.close();
  }
});

test("details that fill the counter over several lines are accepted (#416)", async ({ browser }) => {
  const club = await createClub();
  const { context, page } = await openIn(browser, "Europe/Istanbul");
  const title = `Programme ${club}`;
  const max = EVENT_LIMITS.descriptionMax;
  const programme = "18:00 Doors\n".repeat(9).padEnd(max, "x");
  const form = await schedule(page, club, { title, date: dayIn(3).value, start: "18:00", end: "20:00" });
  await form.getByLabel("Details").fill(programme);
  await expect(form).toContainText(`${max}/${max}`);
  await form.getByRole("button", { name: "Schedule event" }).click();
  await expect(visible(page.getByRole("button", { name: "Schedule", exact: true }))).toBeVisible();
  expect((await one<{ description: string }>(`SELECT description FROM "Event" WHERE title = $1`, [title])).description).toBe(programme);
  await context.close();
});

test("the form starts from today's date in Istanbul", async ({ browser }) => {
  const club = await createClub();
  const { context, page } = await openIn(browser, "America/New_York");
  // 16:30 on the 15th in New York, 00:30 on the 16th in Istanbul.
  await page.clock.setFixedTime("2030-01-15T21:30:00Z");
  await page.goto(`/communities/${club}`);
  await visible(page.getByRole("button", { name: "Schedule", exact: true })).click();
  await expect(page.getByLabel("Date")).toHaveValue("2030-01-17");
  await expect(page.getByLabel("Date")).toHaveAttribute("min", "2030-01-16");
  await context.close();
});
