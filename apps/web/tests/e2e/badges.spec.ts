import { createHash, randomBytes } from "node:crypto";
import { as, expect, test, toast } from "./fixtures";
import { COMMUNITY, USERS } from "./data";
import { idOf, one, query } from "./db";

/**
 * User badges (#138): a staff member verifies their title through their
 * staff email, it shows next to their name on a post, and a global
 * moderator revokes it.
 */
const tag = Date.now().toString(36);
const TITLE = `E2E Lecturer ${tag}`;
const DESCRIPTION = "Verified university lecturer.";
const STAFF_EMAIL = `oscar.${tag}@staff.e2e.test`;
const POST = `Office hours ${tag}`;

/** A working link token for the user's pending staff request (only its hash is stored). */
async function staffTokenFor(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const rows = await query(`UPDATE "VerificationToken" SET token = $2 WHERE identifier LIKE $1 RETURNING identifier`, [
    `staff-verify:${userId}:%`,
    hash,
  ]);
  if (rows.length !== 1) throw new Error(`Expected one staff token, found ${rows.length}`);
  return token;
}

test.describe.serial("user badges", () => {
  let postId = "";

  test.beforeAll(async () => {
    const outsiderId = await idOf("User", "username", USERS.outsider.username);
    await query(`DELETE FROM "UserBadge" WHERE "userId" = $1`, [outsiderId]);
    await query(
      `INSERT INTO "Badge" (id, slug, name, description, icon, color, category, "sortOrder")
       VALUES (gen_random_uuid(), $1, $2, $3, 'book-open', 'tint', 'UNIVERSITY_STAFF', 0)`,
      [`e2e-lecturer-${tag}`, TITLE, DESCRIPTION]
    );
  });

  test.describe("as a staff member", () => {
    test.use(as("outsider"));

    test("verifies a title by email and sees it on their post", async ({ page }) => {
      const userId = await idOf("User", "username", USERS.outsider.username);
      await page.goto("/settings/account");
      const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "University staff" }) });
      await card.getByRole("button", { name: TITLE }).click();
      await card.getByLabel("Staff email").fill(STAFF_EMAIL);
      await card.getByRole("button", { name: "Verify" }).click();
      await expect(toast(page, `We sent a confirmation link to ${STAFF_EMAIL}.`)).toBeVisible();
      await expect(card.getByText(`Check ${STAFF_EMAIL} for a confirmation link.`, { exact: false })).toBeVisible();

      await page.goto(`/verify-staff?token=${await staffTokenFor(userId)}`);
      await expect(page.getByRole("heading", { name: "Confirm your staff title" })).toBeVisible();
      await expect(page.getByText(STAFF_EMAIL)).toBeVisible();
      await page.getByRole("button", { name: "Confirm my title" }).click();
      await expect(page.getByRole("heading", { name: "Staff email confirmed" })).toBeVisible();

      const communityId = await idOf("Community", "name", COMMUNITY.name);
      postId = (
        await one<{ id: string }>(
          `INSERT INTO "Post" (id, title, status, "communityId", "userId", "updatedAt")
           VALUES (gen_random_uuid(), $1, 'PUBLISHED', $2, $3, now()) RETURNING id`,
          [POST, communityId, userId]
        )
      ).id;
      await page.goto(`/posts/${postId}`);
      const badge = page.getByRole("button", { name: `${TITLE}: ${DESCRIPTION}` }).first();
      await expect(badge).toBeVisible();
      await badge.click();
      await expect(page.getByRole("dialog").getByText(DESCRIPTION)).toBeVisible();

      // No way to remove it yourself.
      await page.goto("/settings/account");
      await expect(card.getByText("Only moderators can remove a staff title.")).toBeVisible();
    });
  });

  test.describe("as a global moderator", () => {
    test.use(as("admin"));

    test("revokes the title with a reason", async ({ page }) => {
      await page.goto(`/u/${USERS.outsider.username}`);
      await page.getByRole("button", { name: `Remove ${TITLE} badge` }).click();
      await page.getByLabel("Reason").fill("Not on the staff list.");
      await page.getByRole("button", { name: "Remove badge" }).click();
      // The open sheet hides the page behind it from role searches, so only the message says that it's saved.
      await expect(toast(page, "Badge removed.")).toBeVisible();
      await expect(page.getByRole("button", { name: `Remove ${TITLE} badge` })).toHaveCount(0);

      await page.goto(`/posts/${postId}`);
      await expect(page.getByRole("heading", { name: POST })).toBeVisible();
      await expect(page.getByRole("button", { name: `${TITLE}: ${DESCRIPTION}` })).toHaveCount(0);
    });
  });
});
