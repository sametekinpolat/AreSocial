import { as, expect, test, toast } from "./fixtures";
import { COMMUNITY, USERS } from "./data";
import { idOf, query } from "./db";

const panelUrl = `/communities/${COMMUNITY.name}/moderation`;

test.describe("moderation access", () => {
  test.describe("as a member", () => {
    test.use(as("member"));

    test("is kept out of the moderation panel", async ({ page }) => {
      await page.goto(`/communities/${COMMUNITY.name}`);
      await expect(page.getByRole("link", { name: "Moderation panel" })).toHaveCount(0);

      await page.goto(panelUrl);
      await expect(page).toHaveURL(new RegExp(`/communities/${COMMUNITY.name}$`));
    });
  });
});

test.describe("moderation as the owner", () => {
  test.use(as("owner"));

  test("removes a member's post, which then disappears from the community", async ({ page }) => {
    const title = `Off-topic ${Date.now()}`;
    const [memberId, communityId] = await Promise.all([
      idOf("User", "username", USERS.member.username),
      idOf("Community", "name", COMMUNITY.name),
    ]);
    await query(
      `INSERT INTO "Post" (id, title, status, "communityId", "userId", "updatedAt")
       VALUES (gen_random_uuid(), $1, 'PUBLISHED', $2, $3, now())`,
      [title, communityId, memberId]
    );

    await page.goto(panelUrl);
    await expect(page.getByRole("heading", { name: "Mod tools", level: 1 })).toBeVisible();
    await page.getByRole("tab", { name: "Posts" }).click();

    const row = page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: title });
    await row.getByRole("button", { name: "Remove" }).click();
    await page.getByLabel(/Why is this .* being removed/).fill("Off-topic");
    await page.getByRole("button", { name: /^Remove post$/ }).click();
    await expect(toast(page, "Post removed.")).toBeVisible();

    await page.getByRole("tab", { name: "Mod log" }).click();
    await expect(page.getByRole("tabpanel")).toContainText(/remov/i);

    await page.goto(`/communities/${COMMUNITY.name}`);
    await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(0);
  });
});
