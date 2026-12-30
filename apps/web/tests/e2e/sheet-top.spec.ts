import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test } from "./fixtures";

/**
 * The handle, the title and the X of a sheet stay in view while its content
 * scrolls, and everything in it can be reached (#641).
 */

const PHONE = { width: 390, height: 844 };
const SCREENS: { name: string; width: number; height: number; largeText?: boolean }[] = [
  { name: "a phone", ...PHONE },
  { name: "a small phone", width: 320, height: 568 },
  { name: "a phone with large text", ...PHONE, largeText: true },
  { name: "a phone on its side", width: 640, height: 360 },
  // Wide enough for the side panel.
  { name: "a large phone on its side", width: 844, height: 390 },
  { name: "a wide screen", width: 1280, height: 720 },
  { name: "a wide screen with large text", width: 1280, height: 720, largeText: true },
];

const tag = randomUUID().slice(0, 8);
const BADGE = `Top ${tag}`;
const postId = randomUUID();
const ownPostId = randomUUID();
/** The full address: the short one forwards to it. */
const postAddress = (id: string) => `/communities/top_${tag}/comments/${id}/sheet-top`;

test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

test.beforeAll(async () => {
  const [ownerId, memberId, outsiderId] = await Promise.all(
    [USERS.owner, USERS.member, USERS.outsider].map((u) => idOf("User", "username", u.username))
  );
  const communityId = randomUUID();
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [communityId, `top_${tag}`, ownerId]);
  for (const [id, userId] of [[postId, ownerId], [ownPostId, memberId]]) {
    await query(
      `INSERT INTO "Post" (id, "communityId", "userId", title, status, "updatedAt") VALUES ($1, $2, $3, 'Sheet top', 'PUBLISHED', now())`,
      [id, communityId, userId]
    );
  }

  const badgeId = randomUUID();
  await query(
    `INSERT INTO "Badge" (id, slug, name, description, icon, color, category) VALUES ($1, $2, $3, 'For tests.', 'star', 'tint', 'UNIVERSITY_STAFF')`,
    [badgeId, `top-${tag}`, BADGE]
  );
  await query(`INSERT INTO "UserBadge" (id, "userId", "badgeId", source) VALUES (gen_random_uuid(), $1, $2, 'MANUAL')`, [outsiderId, badgeId]);

  const conversationId = randomUUID();
  const messageId = randomUUID();
  await query(`INSERT INTO "Conversation" (id) VALUES ($1)`, [conversationId]);
  await query(`INSERT INTO "ConversationParticipant" ("conversationId", "userId") VALUES ($1, $2), ($1, $3)`, [conversationId, memberId, outsiderId]);
  await query(
    `INSERT INTO "Message" (id, "conversationId", "senderId", body, "createdAt")
     SELECT CASE n WHEN 5 THEN $1::uuid ELSE gen_random_uuid() END, $2, $3, 'Message ' || n, now() - (20 - n) * interval '1 minute'
     FROM generate_series(1, 10) n`,
    [messageId, conversationId, outsiderId]
  );
  await query(
    `INSERT INTO "Report" (id, "reporterId", "reportedUserId", "messageId", category, "platformStatus") VALUES (gen_random_uuid(), $1, $2, $3, 'SPAM', 'PENDING')`,
    [memberId, outsiderId, messageId]
  );
});

test.afterAll(async () => {
  await query(`DELETE FROM "UserBadge" WHERE "badgeId" IN (SELECT id FROM "Badge" WHERE slug = $1)`, [`top-${tag}`]);
  await query(`DELETE FROM "Badge" WHERE slug = $1`, [`top-${tag}`]);
});

/** Phones have a card for it instead of the header's button. */
const newCommunity = (page: Page) => page.getByRole("button", { name: /New community|Start a community/ }).filter({ visible: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();

const sheets: { what: string; user: "member" | "admin"; path: string; open: (page: Page) => Promise<void>; closeButton?: false }[] = [
  {
    what: "report",
    user: "member",
    path: postAddress(postId),
    open: async (page) => {
      await button(page, "Post options").click();
      await page.getByRole("menuitem", { name: "Report post" }).click();
      await expect(page.getByRole("dialog").getByRole("listitem").first()).toBeVisible();
    },
  },
  {
    what: "confirmation",
    user: "member",
    path: postAddress(ownPostId),
    closeButton: false,
    open: async (page) => {
      await button(page, "Post options").click();
      await page.getByRole("menuitem", { name: "Delete post" }).click();
    },
  },
  { what: "new community", user: "member", path: "/communities", open: (page) => newCommunity(page).click() },
  {
    what: "two-factor",
    user: "member",
    path: "/settings/account",
    open: (page) => page.getByRole("main").locator("#two-factor").getByRole("button", { name: "Turn on" }).click(),
  },
  // Opened with the keyboard: with large text these pages are much wider than a phone, so a tap can miss.
  { what: "new badge", user: "admin", path: "/moderation/badges", open: (page) => button(page, "New badge").press("Enter") },
  { what: "assign badge", user: "admin", path: "/moderation/badges", open: (page) => button(page, "Assign").press("Enter") },
  { what: "assign badge on a profile", user: "admin", path: `/u/${USERS.outsider.username}`, open: (page) => button(page, "Assign badge").press("Enter") },
  { what: "remove badge", user: "admin", path: `/u/${USERS.outsider.username}`, open: (page) => button(page, `Remove ${BADGE} badge`).press("Enter") },
  {
    what: "reported message",
    user: "admin",
    path: "/moderation",
    open: async (page) => {
      await button(page, "Open messages").click();
      await expect(page.getByRole("dialog").getByText("Message 5")).toBeVisible();
    },
  },
];

const bodyOf = (sheet: Locator) => sheet.locator('[data-slot="sheet-body"]');

async function settled(sheet: Locator) {
  await expect(sheet).toBeVisible();
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
}

/** Buttons grow to the new size in a transition. Someone's text size is there before the page is. */
async function useLargeText(page: Page) {
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = "200%";
    await Promise.allSettled(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished));
  });
}

/** How far the sheet's content goes past the visible part of the screen. */
const pastTheEdge = (sheet: Locator) =>
  bodyOf(sheet).evaluate((el) => {
    const { bottom, right } = el.getBoundingClientRect();
    const view = window.visualViewport!;
    return { bottom: bottom - view.offsetTop - view.height, right: right - view.offsetLeft - view.width };
  });

/** The title and the X are in view, apart, and above content that has room to show. */
async function expectTopInView(sheet: Locator, closeButton: boolean) {
  const title = sheet.getByRole("heading").first();
  await expect(title).toBeInViewport({ ratio: 1 });
  const heading = (await title.boundingBox())!;
  const body = (await bodyOf(sheet).boundingBox())!;
  expect(heading.y + heading.height).toBeLessThanOrEqual(body.y);
  expect(body.height).toBeGreaterThan(80);
  if (closeButton) {
    const close = sheet.getByRole("button", { name: "Close" });
    await expect(close).toBeInViewport({ ratio: 1 });
    expect((await close.boundingBox())!.x).toBeGreaterThanOrEqual(heading.x + heading.width);
  }
}

for (const { what, user, path, open, closeButton = true } of sheets) {
  test.describe(`the ${what} sheet`, () => {
    test.use(as(user));

    for (const { name, largeText, ...size } of SCREENS) {
      test(`keeps its top in view and its end in reach on ${name}`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.goto(path);
        if (largeText) await useLargeText(page);
        await open(page);
        const sheet = page.getByRole("dialog");
        const body = bodyOf(sheet);
        await settled(sheet);

        await expectTopInView(sheet, closeButton);
        await body.evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
        await expectTopInView(sheet, closeButton);
        await expect(body.locator(":scope > *").last()).toBeInViewport();

        // Nothing hangs over the edge, even when the page behind is wider than the screen.
        const over = await pastTheEdge(sheet);
        expect(over.bottom).toBeLessThan(1);
        expect(over.right).toBeLessThan(1);
      });
    }
  });
}

test.describe("when the page behind gets wider than the screen", () => {
  test.use(as("member"));

  for (const { name, ...size } of [
    { name: "a bottom sheet", ...PHONE },
    { name: "a side panel", width: 844, height: 390 },
  ]) {
    test(`${name} stays in view`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto("/communities");
      await newCommunity(page).click();
      const sheet = page.getByRole("dialog", { name: "New community" });
      await settled(sheet);
      await page.evaluate(() => (document.body.style.minWidth = "150vw"));
      await expect.poll(() => page.evaluate(() => innerHeight)).toBeGreaterThan(size.height);

      await expect.poll(async () => (await pastTheEdge(sheet)).bottom).toBeLessThan(1);
      expect((await pastTheEdge(sheet)).right).toBeLessThan(1);
      await expectTopInView(sheet, true);
    });
  }
});

test.describe("with the keyboard", () => {
  test.use(as("member"));

  async function openNewCommunity(page: Page) {
    await page.goto("/communities");
    await newCommunity(page).click();
    const sheet = page.getByRole("dialog", { name: "New community" });
    await settled(sheet);
    return sheet;
  }

  /** A browser test has no phone keyboard, so this shrinks the visible part as one does. iPhones also move it down. */
  async function showKeyboard(page: Page, height: number, movedDown = 0) {
    await page.evaluate(
      ([height, movedDown]) => {
        const view = window.visualViewport!;
        Object.defineProperty(view, "height", { configurable: true, value: innerHeight - height });
        Object.defineProperty(view, "offsetTop", { configurable: true, value: movedDown });
        view.dispatchEvent(new Event("resize"));
      },
      [height, movedDown]
    );
  }

  for (const { name, size, keyboard, movedDown } of [
    { name: "a bottom sheet", size: PHONE, keyboard: 336, movedDown: 0 },
    { name: "a bottom sheet on an iPhone, which moves the page", size: PHONE, keyboard: 336, movedDown: 200 },
    { name: "a side panel", size: { width: 844, height: 390 }, keyboard: 200, movedDown: 0 },
  ]) {
    test(`${name} fits above it, with the focused field in view`, async ({ page }) => {
      await page.setViewportSize(size);
      const sheet = await openNewCommunity(page);
      const before = await sheet.boundingBox();
      const field = sheet.getByLabel("Description");
      await field.focus();
      await showKeyboard(page, keyboard, movedDown);

      const visible = { top: movedDown, bottom: movedDown + size.height - keyboard };
      for (const part of [sheet, sheet.getByRole("heading").first(), sheet.getByRole("button", { name: "Close" })]) {
        const box = (await part.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(visible.top - 1);
        expect(box.y + box.height).toBeLessThanOrEqual(visible.bottom + 1);
      }
      const [box, body] = [(await field.boundingBox())!, (await bodyOf(sheet).boundingBox())!];
      expect(box.y).toBeGreaterThanOrEqual(body.y - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(visible.bottom + 1);

      await showKeyboard(page, 0);
      expect(await sheet.boundingBox()).toEqual(before);
    });
  }

  test("Tab goes through the content first and the X last", async ({ page }) => {
    const sheet = await openNewCommunity(page);
    await sheet.getByLabel("Name").focus();
    await page.keyboard.press("Tab");
    await expect(sheet.getByLabel("Description")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(sheet.getByRole("button", { name: "Close" })).toBeFocused();
  });
});
