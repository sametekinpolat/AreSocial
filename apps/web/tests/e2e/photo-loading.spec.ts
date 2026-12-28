import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test } from "./fixtures";

/** #366: a feed downloads only the photos on or near the screen, each in one size. */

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
async function makeAlbums() {
  const club = `ph_${randomUUID().slice(0, 8)}`;
  const communityId = randomUUID();
  const ownerId = await idOf("User", "username", USERS.owner.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [communityId, club, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [ownerId, communityId]);
  for (let post = 0; post < POSTS; post++) {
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

test("a feed asks only for the photos near the screen, each in one size", async ({ page }) => {
  const club = await makeAlbums();
  const files = await photoRequests(page);
  const asked = (post: number, photo: number) => files.some((file) => file.startsWith(`${keyOf(club, post, photo)}/`));
  const card = (post: number) => page.getByRole("main").getByRole("article").filter({ hasText: titleOf(post) });

  await page.goto(`/communities/${club}`);
  await expect(card(LAST_POST)).toHaveCount(1);
  // The first two cards' first photos load at once; once they and the network are quiet, look at what else did.
  await expect.poll(() => asked(0, 0) && asked(1, 0)).toBe(true);
  await page.waitForLoadState("networkidle");
  expect(asked(0, LAST_PHOTO)).toBe(false);
  expect(files.filter((file) => file.startsWith(`${club}/${LAST_POST}-`))).toEqual([]);

  // Swiping to the last photo loads it.
  const next = card(0).getByRole("button", { name: "Next photo" });
  for (let photo = 1; photo < PHOTOS; photo++) await next.click();
  await expect(card(0).getByText(`${PHOTOS}/${PHOTOS}`)).toBeVisible();
  await expect.poll(() => asked(0, LAST_PHOTO)).toBe(true);

  // Scrolling to the last post loads its first photo.
  await card(LAST_POST).scrollIntoViewIfNeeded();
  await expect.poll(() => asked(LAST_POST, 0)).toBe(true);

  // No photo was asked for in two sizes, or twice.
  const photosAsked = files.map((file) => file.slice(0, file.lastIndexOf("/")));
  expect(photosAsked).toHaveLength(new Set(photosAsked).size);
});
