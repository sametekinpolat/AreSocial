import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { deletePostHint, EVENT_SCHEDULED_MESSAGE, EVENT_TAKEN_DOWN_HINT } from "@aresocial/shared/validations/events";
import { NETWORK_MESSAGE } from "@aresocial/shared/request-errors";
import { breakRequests, expectSamePage, open } from "./broken-requests";
import { as, expect, test, toast, visible } from "./fixtures";
import { USERS } from "./data";
import { idOf, query } from "./db";

/** #482: a new event shows without a reload, and the events panel and the event's post agree on an RSVP. */

async function makeClub() {
  const club = { id: randomUUID(), name: `ep_${randomUUID().slice(0, 8)}` };
  const ownerId = await idOf("User", "username", USERS.owner.username);
  const memberId = await idOf("User", "username", USERS.member.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $3), ($2, $3)`, [ownerId, memberId, club.id]);
  await query(`INSERT INTO "CommunityModerator" ("userId", "communityId", "canManagePosts") VALUES ($1, $2, true)`, [ownerId, club.id]);
  return { ...club, ownerId };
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

async function makeEvent(club: Club, title: string, { minutesAgo = 0, inDays = 2 } = {}) {
  const postId = await makePost(club, title, minutesAgo);
  const id = randomUUID();
  await query(
    `INSERT INTO "Event" (id, "communityId", "creatorId", "postId", title, "startTime", "endTime")
     VALUES ($1, $2, $3, $4, $5, now() + $6 * interval '1 day', now() + ($6 + 1) * interval '1 day')`,
    [id, club.id, club.ownerId, postId, title, inDays]
  );
  return id;
}

const row = (page: Page, title: string) => visible(page.getByRole("listitem").filter({ hasText: title }));
const card = (page: Page, title: string) => page.getByRole("article").filter({ hasText: title });
const rsvpButton = (at: Locator, name: "RSVP" | "Going") => at.getByRole("button", { name, exact: true });

/** Both the panel and the post show the same button and count. */
async function expectBoth(page: Page, title: string, button: "RSVP" | "Going", count: number) {
  for (const at of [row(page, title), card(page, title)]) {
    await expect(rsvpButton(at, button)).toBeEnabled();
    await expect(at).toContainText(`${count} going`);
  }
}

async function schedule(page: Page, title: string, inDays: number) {
  await visible(page.getByRole("button", { name: "Schedule", exact: true })).click();
  await visible(page.locator("#event-title")).fill(title);
  await visible(page.locator("#event-date")).fill(new Date(Date.now() + inDays * 86_400_000).toISOString().slice(0, 10));
  await visible(page.getByRole("button", { name: "Schedule event" })).click();
}

test.describe("scheduling", () => {
  test.use(as("owner"));

  for (const size of ["wide", "phone"] as const) {
    test(`a community's first event shows at once on a ${size} screen`, async ({ page }) => {
      if (size === "phone") await page.setViewportSize({ width: 390, height: 844 });
      const club = await makeClub();
      const title = `First night ${club.name}`;
      await open(page, `/communities/${club.name}`);
      if (size === "phone") await page.getByRole("tab", { name: "About" }).click();
      await expect(visible(page.getByText("No upcoming events yet."))).toBeVisible();

      await schedule(page, title, 3);
      await expect(toast(page, EVENT_SCHEDULED_MESSAGE)).toBeVisible();
      await expect(row(page, title)).toContainText("0 going");
      await expect(page.getByText("1 upcoming", { exact: true })).toBeVisible();
      await expectSamePage(page);

      await page.getByRole("button", { name: "View", exact: true }).click();
      await expect(page.getByRole("heading", { name: `[Event] ${title}`, level: 1 })).toBeVisible();
    });
  }

  test("an event after the next five isn't in the panel, but the message leads to it", async ({ page }) => {
    const club = await makeClub();
    for (let i = 1; i <= 5; i++) await makeEvent(club, `Event ${i} ${club.name}`, { inDays: i });
    const title = `Later ${club.name}`;
    await open(page, `/communities/${club.name}`);
    await schedule(page, title, 30);
    await expect(toast(page, EVENT_SCHEDULED_MESSAGE)).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: title })).toHaveCount(0);
    await page.getByRole("button", { name: "View", exact: true }).click();
    await expect(page.getByRole("heading", { name: `[Event] ${title}`, level: 1 })).toBeVisible();
  });
});

test.describe("taking down an announcement (#411)", () => {
  test.use(as("owner"));

  test("says that the event goes too, and it leaves the panel without a reload", async ({ page }) => {
    const club = await makeClub();
    const title = `Wrong date ${club.name}`;
    await makeEvent(club, title);
    await open(page, `/communities/${club.name}`);
    await expect(row(page, title)).toBeVisible();

    await card(page, title).getByRole("button", { name: "Post options" }).click();
    await page.getByRole("menuitem", { name: "Delete post" }).click();
    await expect(page.getByText(deletePostHint(true))).toBeVisible();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(toast(page, "Post deleted")).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: title })).toHaveCount(0);
    await expect(page.getByText("1 upcoming", { exact: true })).toHaveCount(0);
    await expectSamePage(page);
  });

  test("as a moderator, it is gone from the community page", async ({ page }) => {
    const club = await makeClub();
    const title = `Removed ${club.name}`;
    await makeEvent(club, title);
    await open(page, `/communities/${club.name}/moderation`);
    await page.getByRole("tab", { name: "Posts" }).click();
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(page.getByText(EVENT_TAKEN_DOWN_HINT)).toBeVisible();
    await page.getByRole("button", { name: "Remove post" }).click();
    await expect(toast(page, "Post removed.")).toBeVisible();
    await page.goto(`/communities/${club.name}`);
    await expect(visible(page.getByText("No upcoming events yet."))).toBeVisible();
  });
});

test.describe("RSVP", () => {
  test.use(as("member"));

  test("the panel and the post agree, also after Back", async ({ page }) => {
    const club = await makeClub();
    const title = `Film night ${club.name}`;
    await makeEvent(club, title);
    await open(page, `/communities/${club.name}`);

    await rsvpButton(row(page, title), "RSVP").click();
    await expect(toast(page, "You're going! 🎉")).toBeVisible();
    await expectBoth(page, title, "Going", 1);

    await rsvpButton(card(page, title), "Going").click();
    await expect(toast(page, "You're no longer going")).toBeVisible();
    await expectBoth(page, title, "RSVP", 0);

    // On the post's own page, then Back.
    await card(page, title).getByRole("link", { name: title }).click();
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await rsvpButton(card(page, title), "RSVP").click();
    await expect(rsvpButton(card(page, title), "Going")).toBeEnabled();
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/communities/${club.name}$`));
    await expectBoth(page, title, "Going", 1);
    await expectSamePage(page);
  });

  test("a post loaded by scrolling follows the panel, and keeps its own RSVP", async ({ page }) => {
    const club = await makeClub();
    const title = `Old plan ${club.name}`;
    for (let i = 0; i < 30; i++) await makePost(club, `Post ${i} ${club.name}`, i + 1);
    await makeEvent(club, title, { minutesAgo: 60 });
    await open(page, `/communities/${club.name}`);
    await expect(async () => {
      await page.mouse.wheel(0, 20_000);
      await expect(card(page, title)).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 20_000 });

    await rsvpButton(row(page, title), "RSVP").click();
    await expectBoth(page, title, "Going", 1);
    await rsvpButton(card(page, title), "Going").click();
    await expectBoth(page, title, "RSVP", 0);
    await rsvpButton(card(page, title), "RSVP").click();
    await expectBoth(page, title, "Going", 1);
  });

  test("a failed RSVP goes back in both places and says why", async ({ page }) => {
    const club = await makeClub();
    const title = `Offline ${club.name}`;
    await makeEvent(club, title);
    await open(page, `/communities/${club.name}`);
    await breakRequests(page);
    await rsvpButton(row(page, title), "RSVP").click();
    await expect(toast(page, NETWORK_MESSAGE)).toBeVisible();
    await expectBoth(page, title, "RSVP", 0);
    await expectSamePage(page);
  });

  for (const how of ["ended", "deleted"] as const) {
    test(`an RSVP to an event that has ${how === "ended" ? "ended" : "been deleted"} says so, and the event leaves the panel`, async ({ page }) => {
      const club = await makeClub();
      const title = `Too late ${club.name}`;
      const id = await makeEvent(club, title);
      await open(page, `/communities/${club.name}`);
      await expect(page.getByText("1 upcoming", { exact: true })).toBeVisible();
      if (how === "ended") {
        await query(`UPDATE "Event" SET "startTime" = now() - interval '2 hours', "endTime" = now() - interval '1 hour' WHERE id = $1`, [id]);
      } else {
        await query(`DELETE FROM "Event" WHERE id = $1`, [id]);
      }

      await rsvpButton(row(page, title), "RSVP").click();
      await expect(toast(page, how === "ended" ? "This event has already ended." : "This event doesn't exist.")).toBeVisible();
      await expect(page.getByRole("listitem").filter({ hasText: title })).toHaveCount(0);
      await expect(page.getByText("1 upcoming", { exact: true })).toHaveCount(0);
      await expectSamePage(page);
    });
  }
});
