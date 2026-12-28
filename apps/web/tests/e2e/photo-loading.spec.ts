import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test } from "./fixtures";
import { centre, swipe } from "./touch";

/** Albums in a feed: which photos download (#366), and moving through them by click, key and finger (#668). */

test.use(as("member"));

const POSTS = 20;
const PHOTOS = 8;
const LAST_POST = POSTS - 1;
const LAST_PHOTO = PHOTOS - 1;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
);

const titleOf = (post: number) => `Album ${post} of ${POSTS}`;
const keyOf = (club: string, post: number, photo: number) => `${club}/${post}-${photo}`;

/** A community with albums only, every photo in all three sizes. Dated in the past, so they stay out of other specs' home feed. */
async function makeAlbums(posts = POSTS) {
  const club = `ph_${randomUUID().slice(0, 8)}`;
  const communityId = randomUUID();
  const ownerId = await idOf("User", "username", USERS.owner.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [communityId, club, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [ownerId, communityId]);
  for (let post = 0; post < posts; post++) {
    const postId = randomUUID();
    await query(
      `INSERT INTO "Post" (id, "communityId", "userId", title, status, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, 'PUBLISHED', timestamp '2002-01-01' - $5 * interval '1 minute', now())`,
      [postId, communityId, ownerId, titleOf(post), post]
    );
    for (let photo = 0; photo < PHOTOS; photo++) {
      const size = (name: string, width: number) => ({
        [name]: { key: `${keyOf(club, post, photo)}/${name}.webp`, width, height: (width * 3) / 4, bytes: 1, mime: "image/webp" },
      });
      await query(
        `INSERT INTO "Media" (id, "userId", "postId", type, purpose, status, "sourceKey", "declaredMime", "declaredSize",
                              width, height, position, variants, "processedAt", "attachedAt")
         VALUES (gen_random_uuid(), $1, $2, 'IMAGE', 'POST_IMAGE', 'READY', $3, 'image/webp', 1, 2048, 1536, $4, $5, now(), now())`,
        [ownerId, postId, keyOf(club, post, photo), photo, JSON.stringify({ ...size("sm", 640), ...size("md", 1280), ...size("lg", 2048) })]
      );
    }
  }
  return club;
}

/** Answers every photo and keeps the files asked for, as "<club>/<post>-<photo>/<size>.webp". */
async function photoRequests(page: Page) {
  const files: string[] = [];
  await page.route("https://media.e2e.test/**", (route) => {
    files.push(new URL(route.request().url()).pathname.slice(1));
    return route.fulfill({ contentType: "image/png", headers: { "cache-control": "public, max-age=31536000, immutable" }, body: PNG });
  });
  return files;
}

const cardOf = (page: Page, post: number) => page.getByRole("main").getByRole("article").filter({ hasText: titleOf(post) });

test("a feed asks only for the photos near the screen, each in one size", async ({ page }) => {
  const club = await makeAlbums();
  const files = await photoRequests(page);
  const asked = (post: number, photo: number) => files.some((file) => file.startsWith(`${keyOf(club, post, photo)}/`));
  const card = (post: number) => cardOf(page, post);

  await page.goto(`/communities/${club}`);
  await expect(card(LAST_POST)).toHaveCount(1);
  // The first two cards' first photos load at once; once they and the network are quiet, look at what else did.
  await expect.poll(() => asked(0, 0) && asked(1, 0)).toBe(true);
  await page.waitForLoadState("networkidle");
  expect(asked(0, LAST_PHOTO)).toBe(false);
  expect(files.filter((file) => file.startsWith(`${club}/${LAST_POST}-`))).toEqual([]);

  // Swiping to the last photo loads it.
  await card(0).getByRole("group", { name: `${PHOTOS} of ${PHOTOS}` }).scrollIntoViewIfNeeded();
  await expect(card(0).getByText(`${PHOTOS}/${PHOTOS}`)).toBeVisible();
  await expect.poll(() => asked(0, LAST_PHOTO)).toBe(true);

  // Scrolling to the last post loads its first photo.
  await card(LAST_POST).scrollIntoViewIfNeeded();
  await expect.poll(() => asked(LAST_POST, 0)).toBe(true);

  // No photo was asked for in two sizes, or twice.
  const photosAsked = files.map((file) => file.slice(0, file.lastIndexOf("/")));
  expect(photosAsked).toHaveLength(new Set(photosAsked).size);
});

const ALL = Array.from({ length: PHOTOS }, (_, i) => `${i + 1}/${PHOTOS}`);

/** Opens a community with a few albums, and returns the first one's card. */
async function openAlbum(page: Page) {
  const club = await makeAlbums(3);
  await photoRequests(page);
  await page.goto(`/communities/${club}`);
  const card = cardOf(page, 0);
  await expect(card.getByText(ALL[0], { exact: true })).toBeVisible();
  return card;
}

/** Everything the counter in `scope` shows from now on, starting with what it shows now. */
async function watchCounter(scope: Locator) {
  const counter = scope.getByText(new RegExp(`^\\d+/${PHOTOS}$`));
  const seen = await counter.evaluateHandle((el) => {
    const shown = [el.textContent!];
    new MutationObserver(() => {
      if (el.textContent !== shown.at(-1)) shown.push(el.textContent!);
    }).observe(el, { childList: true, characterData: true, subtree: true });
    return shown;
  });
  return () => seen.jsonValue();
}

const slide = (scope: Locator, photo: number) => scope.getByRole("group", { name: `${photo} of ${PHOTOS}`, exact: true });

/** Clicks one spot quickly, whatever is there by then. */
async function clickQuickly(page: Page, button: Locator, times: number) {
  // The mouse only reaches what is on the screen.
  await button.scrollIntoViewIfNeeded();
  const { x, y } = await centre(button);
  for (let i = 0; i < times; i++) await page.mouse.click(x, y);
}

/** Through the whole album and back, with extra clicks at both ends. */
async function clickThrough(page: Page, scope: Locator) {
  const shown = await watchCounter(scope);
  await clickQuickly(page, scope.getByRole("button", { name: "Next photo" }), PHOTOS + 2);
  await expect(slide(scope, PHOTOS)).toBeInViewport({ ratio: 0.99 });
  await expect(scope.getByRole("button", { name: "Next photo" })).toHaveCount(0);
  expect(await shown()).toEqual(ALL);

  await clickQuickly(page, scope.getByRole("button", { name: "Previous photo" }), PHOTOS + 2);
  await expect(slide(scope, 1)).toBeInViewport({ ratio: 0.99 });
  await expect(scope.getByRole("button", { name: "Previous photo" })).toHaveCount(0);
  expect(await shown()).toEqual([...ALL, ...ALL.toReversed().slice(1)]);
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`quick clicks, with motion: ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } });

    test("every click counts, and extra ones at the ends neither open nor upvote", async ({ page }) => {
      const card = await openAlbum(page);
      await clickThrough(page, card);
      // Longer than a photo waits for a second click before it opens.
      await page.waitForTimeout(400);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(card.getByRole("button", { name: "Upvote" })).toHaveAttribute("aria-pressed", "false");

      // After that moment, a click on the same spot is for the photo again.
      await clickQuickly(page, card.getByRole("button", { name: "Next photo" }), PHOTOS - 1);
      await expect(slide(card, PHOTOS)).toBeInViewport({ ratio: 0.99 });
      const spot = await centre(card.getByRole("button", { name: `View photo ${PHOTOS} full screen` }));
      await page.mouse.click(spot.x, spot.y);
      await expect(page.getByRole("dialog")).toBeVisible();
    });

    test("the full-screen viewer counts them too, and closes on its photo", async ({ page }) => {
      const card = await openAlbum(page);
      await card.getByRole("button", { name: "View photo 1 full screen" }).click();
      const viewer = page.getByRole("dialog");
      await clickThrough(page, viewer);
      await clickQuickly(page, viewer.getByRole("button", { name: "Next photo" }), 3);
      await viewer.getByRole("button", { name: "Close" }).click();
      await expect(card.getByText(ALL[3], { exact: true })).toBeVisible();
      await expect(slide(card, 4)).toBeInViewport({ ratio: 0.99 });
    });
  });
}

test("quick arrow keys count in the album and in the viewer", async ({ page }) => {
  const card = await openAlbum(page);
  const press = async (key: string) => {
    for (let i = 1; i < PHOTOS; i++) await page.keyboard.press(key);
  };

  const inAlbum = await watchCounter(card);
  await card.getByRole("button", { name: "View photo 1 full screen" }).focus();
  await press("ArrowRight");
  await expect(slide(card, PHOTOS)).toBeInViewport({ ratio: 0.99 });
  expect(await inAlbum()).toEqual(ALL);

  await card.getByRole("button", { name: `View photo ${PHOTOS} full screen` }).click();
  const viewer = page.getByRole("dialog");
  const inViewer = await watchCounter(viewer);
  await press("ArrowLeft");
  await expect(slide(viewer, 1)).toBeInViewport({ ratio: 0.99 });
  expect(await inViewer()).toEqual(ALL.toReversed());
});

test("scrolling by hand during a slide takes over, and the counter follows", async ({ page }) => {
  const card = await openAlbum(page);
  await clickQuickly(page, card.getByRole("button", { name: "Next photo" }), 4);
  await expect(card.getByText(ALL[4], { exact: true })).toBeVisible();
  await page.mouse.wheel(-3000, 0);
  await expect
    .poll(async () => {
      const [shown, position] = await Promise.all([
        card.getByText(new RegExp(`^\\d+/${PHOTOS}$`)).textContent(),
        slide(card, 1).evaluate((el) => 1 + el.parentElement!.scrollLeft / el.parentElement!.clientWidth),
      ]);
      return Number.parseInt(shown!, 10) - position;
    })
    .toBeCloseTo(0, 2);
});

test.describe("with a finger", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("scrolling the feed or swiping the album on a photo never opens or upvotes it", async ({ page }) => {
    const card = await openAlbum(page);
    const upvote = card.getByRole("button", { name: "Upvote" });
    const photo = card.getByRole("button", { name: "View photo 1 full screen" });

    const before = await page.evaluate(() => window.scrollY);
    await swipe(page, await centre(photo), -150);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 50);

    await photo.scrollIntoViewIfNeeded();
    await swipe(page, await centre(photo), -250, { axis: "x" });
    await expect(card.getByText(ALL[1], { exact: true })).toBeVisible();

    await page.waitForTimeout(400);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(upvote).toHaveAttribute("aria-pressed", "false");
  });

  test("a swipe down closes the viewer on its photo, and a short one springs back", async ({ page }) => {
    const card = await openAlbum(page);
    await card.getByRole("button", { name: "View photo 1 full screen" }).tap();
    const viewer = page.getByRole("dialog");
    await expect(viewer).toBeVisible();
    const middle = { x: 195, y: 422 };

    await swipe(page, middle, -250, { axis: "x" });
    await expect(viewer.getByText(ALL[1], { exact: true })).toBeVisible();
    await expect(slide(viewer, 2)).toBeInViewport({ ratio: 0.99 });

    await swipe(page, middle, 25);
    await swipe(page, middle, 200, { end: "touchCancel" });
    await swipe(page, middle, -200);
    await expect(viewer.getByRole("button", { name: "Close" })).toBeVisible();
    await expect.poll(async () => (await slide(viewer, 2).boundingBox())!.y).toBe(0);

    await swipe(page, middle, 200);
    await expect(viewer).toHaveCount(0);
    await expect(card.getByText(ALL[1], { exact: true })).toBeVisible();
  });
});
