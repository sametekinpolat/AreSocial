import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test } from "./fixtures";
import { centre, swipe } from "./touch";

/**
 * Scrolling a bottom sheet on a phone never closes it (#382). A swipe down does:
 * from anywhere when the content fits, else from the handle or title (#641).
 */

const PHONE = { width: 390, height: 844 };
/** The same phone on its side, where even short sheets scroll. */
const SIDEWAYS = { width: 640, height: 360 };

test.use({ ...as("member"), viewport: PHONE, hasTouch: true, isMobile: true });

/** Waits until the sheet has slid in, so its position can be compared. */
async function settled(sheet: Locator) {
  await expect(sheet).toBeVisible();
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
}

const top = async (sheet: Locator) => (await sheet.boundingBox())!.y;
const scrollTop = (box: Locator) => box.evaluate((el) => el.scrollTop);
const scrollToEnd = (box: Locator) => box.evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));

/** The part under the title, which scrolls. */
const bodyOf = (sheet: Locator) => sheet.locator('[data-slot="sheet-body"]');

/** On the handle at the top of the sheet. */
async function handleOf(sheet: Locator) {
  const box = (await sheet.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + 12 };
}

/** Still open, and back in its place. */
async function expectOpenAt(sheet: Locator, y: number) {
  await expect(sheet).toHaveAttribute("data-state", "open");
  await expect.poll(async () => Math.abs((await top(sheet)) - y)).toBeLessThan(1);
}

test.describe("the report sheet", () => {
  const RULES = 8;
  let postId: string;
  let club: string;

  test.beforeAll(async () => {
    const communityId = randomUUID();
    club = `sheet_${communityId.slice(0, 8)}`;
    postId = randomUUID();
    const ownerId = await idOf("User", "username", USERS.owner.username);
    await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [communityId, club, ownerId]);
    await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [ownerId, communityId]);
    await query(
      `INSERT INTO "CommunityRule" (id, "communityId", title, description, "displayOrder")
       SELECT gen_random_uuid(), $1, 'Rule ' || n, 'What this rule asks of everyone.', n FROM generate_series(1, $2::int) n`,
      [communityId, RULES]
    );
    await query(
      `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "updatedAt")
       VALUES ($1, $2, $3, 'Sheet post', 'Some text.', 'PUBLISHED', now())`,
      [postId, communityId, ownerId]
    );
  });

  /** Opened on the rules, with a rule and a note filled in. */
  async function openReport(page: Page) {
    await page.goto(`/posts/${postId}`);
    await page.getByRole("button", { name: "Post options" }).click();
    await page.getByRole("menuitem", { name: "Report post" }).click();
    const sheet = page.getByRole("dialog", { name: "Report post" });
    await sheet.getByRole("button", { name: `Breaks c/${club} rules` }).click();
    await sheet.getByRole("radio", { name: "Rule 2" }).click();
    await sheet.getByRole("textbox").fill("My note");
    await settled(sheet);
    await bodyOf(sheet).evaluate((el) => el.scrollTo({ top: 0, behavior: "instant" }));
    return sheet;
  }

  test("scrolling down and back up keeps the sheet, the rule and the note", async ({ page }) => {
    const sheet = await openReport(page);
    const y = await top(sheet);
    const from = await centre(sheet.getByRole("radio", { name: "Rule 5" }));

    await swipe(page, from, -200);
    await expect.poll(() => scrollTop(bodyOf(sheet))).toBeGreaterThan(100);
    await expectOpenAt(sheet, y);

    // Back up, further than the top: this finger was scrolling, so it doesn't close.
    await scrollToEnd(bodyOf(sheet));
    await swipe(page, { x: from.x, y: 250 }, 550);
    await expectOpenAt(sheet, y);
    await expect(sheet.getByRole("radio", { name: "Rule 2" })).toBeChecked();
    await expect(sheet.getByRole("textbox")).toHaveValue("My note");
  });

  test("down and back up in one touch doesn't close it either", async ({ page }) => {
    const sheet = await openReport(page);
    const y = await top(sheet);
    await swipe(page, await centre(sheet.getByRole("radio", { name: "Rule 5" })), [-150, 280]);
    await expectOpenAt(sheet, y);
  });

  test("a swipe on content that scrolls keeps it, and one on the title closes it", async ({ page }) => {
    const sheet = await openReport(page);
    const y = await top(sheet);
    await swipe(page, await centre(sheet.getByRole("radio", { name: "Rule 2" })), 150);
    await expectOpenAt(sheet, y);

    // The title closes it wherever the content is scrolled to.
    await scrollToEnd(bodyOf(sheet));
    await swipe(page, await centre(sheet.getByRole("heading", { name: "Report post" })), 150);
    await expect(sheet).toBeHidden();
  });

  test("a drag that starts in the note doesn't close it", async ({ page }) => {
    // Without the rules above it, the note is in view with nothing scrolled.
    await query(`DELETE FROM "CommunityRule" WHERE title <> 'Rule 2' AND "communityId" = (SELECT "communityId" FROM "Post" WHERE id = $1)`, [postId]);
    const sheet = await openReport(page);
    const y = await top(sheet);
    expect(await scrollTop(bodyOf(sheet))).toBe(0);
    await swipe(page, await centre(sheet.getByRole("textbox")), 150);
    await expectOpenAt(sheet, y);
    await expect(sheet.getByRole("textbox")).toHaveValue("My note");
  });

  test("when everything fits, a short or interrupted swipe springs back and a longer one closes it", async ({ page }) => {
    const sheet = await openReport(page);
    const y = await top(sheet);
    const from = await centre(sheet.getByRole("radio", { name: "Rule 2" }));
    await swipe(page, from, 60);
    await expectOpenAt(sheet, y);
    await swipe(page, from, 150, { end: "touchCancel" });
    await expectOpenAt(sheet, y);
    await swipe(page, from, 150);
    await expect(sheet).toBeHidden();
  });
});

test.describe("sheets with a box that scrolls inside", () => {
  test.use({ viewport: SIDEWAYS });

  /** Pulls back up from the end and down from the top, which must keep the sheet, then swipes on the handle, which closes it. */
  async function expectScrollsThenCloses(page: Page, sheet: Locator, box: Locator) {
    await settled(sheet);
    const y = await top(sheet);
    await scrollToEnd(box);
    expect(await scrollTop(box)).toBeGreaterThan(0);
    const from = { x: (await sheet.boundingBox())!.x + 24, y: (await centre(box)).y };
    await swipe(page, from, 150);
    await expectOpenAt(sheet, y);

    await box.evaluate((el) => el.scrollTo({ top: 0, behavior: "instant" }));
    await swipe(page, from, 150);
    await expectOpenAt(sheet, y);
    await swipe(page, await handleOf(sheet), 150);
    await expect(sheet).toBeHidden();
  }

  test("the account drawer", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Your account" }).click();
    const drawer = page.getByRole("dialog", { name: "Your account" });
    await expectScrollsThenCloses(page, drawer, bodyOf(drawer));
  });

  test("the two-factor sheet", async ({ page }) => {
    await page.goto("/settings/account");
    await page.getByRole("main").locator("#two-factor").getByRole("button", { name: "Turn on" }).click();
    const sheet = page.getByRole("dialog", { name: "Turn on two-factor authentication" });
    await expectScrollsThenCloses(page, sheet, bodyOf(sheet));
  });
});
