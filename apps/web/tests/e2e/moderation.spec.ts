import { as, expect, test, toast, visible } from "./fixtures";
import { COMMUNITY, USERS, WELCOME_POST } from "./data";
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

test.describe("banning a member (#401)", () => {
  test.use(as("owner"));
  const BANNED = "You are banned from this community.";
  const target = USERS.outsider.username;

  const clearBan = async () =>
    query(`DELETE FROM "CommunityRestriction" WHERE "userId" = $1`, [await idOf("User", "username", target)]);
  test.beforeEach(async () => {
    await clearBan();
    const ids = await Promise.all([idOf("User", "username", target), idOf("Community", "name", COMMUNITY.name)]);
    await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2) ON CONFLICT DO NOTHING`, ids);
  });
  test.afterEach(async () => {
    await clearBan();
    await query(`DELETE FROM "CommunityMember" WHERE "userId" = $1`, [await idOf("User", "username", target)]);
  });

  test("updates the list and the member count without a reload, and tells the banned person", async ({ page, browser }) => {
    const members = async () => Number((await page.getByText(/^\s*\d+ members?$/).first().innerText()).trim().split(" ")[0]);
    await page.goto(`/communities/${COMMUNITY.name}`);
    const before = await members();

    await page.getByRole("link", { name: "Moderation panel" }).filter({ visible: true }).first().click();
    await page.getByRole("tab", { name: "Bans & mutes" }).click();
    const panel = page.getByRole("tabpanel");
    await panel.getByRole("tab", { name: "Ban", exact: true }).click();
    await expect(panel.getByText("Removed from the community. Can't join, post or comment.")).toBeVisible();
    await panel.getByLabel("Username").fill(target);
    await panel.getByRole("button", { name: "Ban member" }).click();
    await expect(toast(page, "User banned.")).toBeVisible();
    const row = panel.getByRole("listitem").filter({ hasText: target });
    await expect(row).toBeVisible();

    await page.getByRole("link", { name: `Back to c/${COMMUNITY.name}` }).click();
    await expect.poll(members).toBe(before - 1);

    const theirs = await browser.newContext(as("outsider"));
    const their = await theirs.newPage();
    await their.goto(`/communities/${COMMUNITY.name}`);
    // Right after a load, React can still hold a hidden copy of the streamed page.
    await expect(visible(their.getByText(BANNED))).toBeVisible();
    await expect(their.getByRole("button", { name: "Join" })).toHaveCount(0);
    await visible(their.getByRole("link", { name: WELCOME_POST.title })).click();
    await expect(visible(their.getByLabel(BANNED))).toBeVisible();
    await expect(their.getByRole("button", { name: `Join c/${COMMUNITY.name}` })).toHaveCount(0);
    await theirs.close();

    await page.goto(panelUrl);
    await page.getByRole("tab", { name: "Bans & mutes" }).click();
    await row.getByRole("button", { name: "Unban" }).click();
    await expect(row).toHaveCount(0);
  });
});

test.describe("reports about the owner (#142)", () => {
  test.use(as("owner"));

  test("show in the owner's queue without the reporter or any action", async ({ page }) => {
    const title = `Owner's own post ${Date.now()}`;
    const [ownerId, memberId, communityId] = await Promise.all([
      idOf("User", "username", USERS.owner.username),
      idOf("User", "username", USERS.member.username),
      idOf("Community", "name", COMMUNITY.name),
    ]);
    // Filed the way createReport files a report about a moderator.
    await query(
      `WITH p AS (
         INSERT INTO "Post" (id, title, status, "communityId", "userId", "updatedAt")
         VALUES (gen_random_uuid(), $1, 'PUBLISHED', $2, $3, now()) RETURNING id
       )
       INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", "postId", category, status, "platformStatus", "aboutModerator")
       SELECT gen_random_uuid(), $4, $2, $3, p.id, 'SPAM', 'PENDING', 'PENDING', true FROM p`,
      [title, communityId, ownerId, memberId]
    );

    await page.goto(panelUrl);
    await page.getByRole("tab", { name: "Reports" }).click();
    const row = page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: title });

    await expect(row.getByText("About you · handled by others")).toBeVisible();
    await expect(row.getByText("reporter hidden")).toBeVisible();
    await expect(row.getByText(USERS.member.username)).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Resolve" })).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Dismiss" })).toHaveCount(0);
  });
});
