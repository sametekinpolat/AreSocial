import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { as, expect, test, toast, visible } from "./fixtures";
import { COMMUNITY, USERS, WELCOME_POST } from "./data";
import { idOf, one, query } from "./db";

test.describe("communities", () => {
  test.use(as("outsider"));

  test("creates a community and becomes its owner", async ({ page }) => {
    const name = `e2e_${Date.now().toString(36)}`;

    await page.goto("/communities");
    await page.getByRole("button", { name: "New community" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Description").fill("Made by the e2e suite");
    await page.getByRole("button", { name: /create/i }).click();

    await expect(page).toHaveURL(new RegExp(`/communities/${name}$`));
    await expect(page.getByRole("heading", { name: `c/${name}`, level: 1 })).toBeVisible();
    await expect(visible(page.getByRole("main").getByText("Owner", { exact: true }))).toBeVisible();
    await expect(page.getByRole("link", { name: "Moderation panel" })).toBeVisible();
  });

  test("joins and leaves a community", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    const sidebar = page.getByRole("navigation", { name: "Main" });
    // The header renders separate mobile and desktop layouts; act on the visible one.
    const join = visible(page.getByRole("main").getByRole("button", { name: "Join", exact: true }));
    const joined = visible(page.getByRole("main").getByRole("button", { name: "Joined" }));

    await join.click();
    await expect(joined).toBeEnabled();
    await expect(sidebar.getByRole("link", { name: new RegExp(`c/${COMMUNITY.name}`) })).toBeVisible();

    await joined.click();
    await page.getByRole("menuitem", { name: `Leave c/${COMMUNITY.name}` }).click();
    await expect(join).toBeEnabled();
    await expect(sidebar.getByRole("link", { name: new RegExp(`c/${COMMUNITY.name}`) })).toHaveCount(0);
  });
});

test.describe("searching every community (#421)", () => {
  test.use(as("outsider"));
  // By role, not by label: while the page streams in, a hidden copy of the box can stay behind for a moment, and getByLabel finds both.
  const searchBox = (page: Page) => page.getByRole("searchbox", { name: "Search communities" });

  /** The oldest community, and enough newer ones to fill the first page of New. */
  async function makeTarget() {
    const ownerId = await idOf("User", "username", USERS.owner.username);
    const name = `Rare_${randomUUID().slice(0, 8)}`;
    await query(`INSERT INTO "Community" (id, name, "ownerId", "createdAt") VALUES ($1, $2, $3, '2020-01-01')`, [randomUUID(), name, ownerId]);
    await query(
      `INSERT INTO "Community" (id, name, "ownerId") SELECT gen_random_uuid(), 'fill_' || n, $1 FROM generate_series(1, 60) n ON CONFLICT DO NOTHING`,
      [ownerId]
    );
    return name;
  }
  test.afterEach(async () => {
    await query(`DELETE FROM "Community" WHERE name LIKE 'fill\\_%' OR name LIKE 'Rare\\_%'`);
  });

  test("finds one that isn't loaded, joins it and keeps the search after Back", async ({ page }) => {
    const name = await makeTarget();
    const main = page.getByRole("main");
    const link = main.getByRole("link", { name: `c/${name}` });
    await page.goto("/communities");
    await main.getByRole("radio", { name: "New" }).click();
    await expect(main.getByRole("button", { name: "Load more" })).toBeVisible();
    await expect(link).toHaveCount(0);

    const box = searchBox(page);
    await box.fill(name.replace("_", " ").toLowerCase());
    await expect(link).toBeVisible();
    await expect(main.getByText("1 community found.")).toBeAttached();
    await expect(main.getByRole("button", { name: /^Create c/ })).toHaveCount(0);

    await main.getByRole("button", { name: `Join c/${name}` }).click();
    await expect(toast(page, `Joined c/${name}`)).toBeVisible();
    await expect(main.getByText("1 member", { exact: true })).toBeVisible();

    await link.click();
    await expect(page.getByRole("heading", { name: `c/${name}`, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(box).toHaveValue(name.replace("_", " ").toLowerCase());
    await expect(main.getByRole("button", { name: `Leave c/${name}` })).toBeVisible();

    await box.fill("");
    await expect(main.getByRole("link", { name: /^c\/fill_/ }).first()).toBeVisible();
    await expect(page).toHaveURL(/\/communities$/);
  });

  test("searches the others from Joined, offers only free names and links to a taken one", async ({ page }) => {
    const name = await makeTarget();
    const main = page.getByRole("main");
    await page.goto("/communities");
    await main.getByRole("radio", { name: /Joined/ }).click();
    const box = searchBox(page);
    await box.fill(name);
    await expect(main.getByRole("heading", { name: "Other communities" })).toBeVisible();
    await expect(main.getByRole("link", { name: `c/${name}` })).toBeVisible();

    await box.fill("Çok Özel Kulüp");
    await expect(main.getByText("Nothing matches")).toBeVisible();
    await main.getByRole("button", { name: "Create c/Cok_Ozel_Kulup" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByLabel("Name")).toHaveValue("Cok_Ozel_Kulup");

    await sheet.getByLabel("Name").fill(name.toLowerCase());
    await sheet.getByRole("button", { name: "Create community" }).click();
    await expect(sheet.getByText("This community name is already taken.")).toBeVisible();
    await sheet.getByRole("link", { name: `Open c/${name}` }).click();
    await expect(page).toHaveURL(new RegExp(`/communities/${name}$`));
  });

  test("never says nothing matches when the search failed", async ({ page }) => {
    await page.goto("/communities");
    await page.route("**/api/communities/search?*", (route) => route.abort());
    await searchBox(page).fill("e2e club");
    const main = page.getByRole("main");
    await expect(main.getByText("Can't reach AreSocial. Check your connection and try again.")).toBeVisible();
    await expect(main.getByText("Nothing matches")).toHaveCount(0);
    await page.unroute("**/api/communities/search?*");
    await main.getByRole("button", { name: "Try again" }).click();
    await expect(main.getByRole("link", { name: `c/${COMMUNITY.name}` })).toBeVisible();
  });
});

test.describe("the owner (#148)", () => {
  test.use(as("owner"));

  test("sees Owner instead of a Leave button on the post page", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("article").filter({ hasText: WELCOME_POST.title }).getByRole("link", { name: WELCOME_POST.title }).click();
    await expect(page).toHaveURL(/\/comments\//);

    await expect(visible(page.getByLabel(`You own c/${COMMUNITY.name}`))).toBeVisible();
    await expect(page.getByRole("button", { name: `Leave c/${COMMUNITY.name}` })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Joined" })).toHaveCount(0);
  });

  test("deletes a community, whose page and posts are then gone (#399)", async ({ page }) => {
    const name = `gone_${Date.now().toString(36)}`;
    const [ownerId, communityId, postId] = [
      (await one<{ id: string }>(`SELECT id FROM "User" WHERE username = $1`, [USERS.owner.username])).id,
      randomUUID(),
      randomUUID(),
    ];
    await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [communityId, name, ownerId]);
    await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [ownerId, communityId]);
    await query(
      `INSERT INTO "Post" (id, title, body, status, "communityId", "userId", "updatedAt") VALUES ($1, 'Soon gone', 'Text', 'PUBLISHED', $2, $3, now())`,
      [postId, communityId, ownerId]
    );
    await page.goto(`/posts/${postId}`);
    await expect(page.getByRole("heading", { name: "Soon gone" })).toBeVisible();
    const postUrl = page.url();

    await page.goto(`/communities/${name}/moderation`);
    await page.getByRole("tab", { name: "Team & community" }).click();
    await expect(page.getByText("Nothing is erased.")).toBeVisible();
    const remove = page.getByRole("button", { name: "Delete community" });
    await expect(remove).toBeDisabled();
    await page.getByLabel(`Type ${name} to confirm`).fill(name);
    await remove.click();
    await expect(page).toHaveURL(/\/communities$/);

    const main = page.getByRole("main");
    for (const url of [`/communities/${name}`, `/communities/${name}/moderation`]) {
      await page.goto(url);
      await expect(main.getByText("This community doesn't exist or was removed")).toBeVisible();
    }
    await page.goto(postUrl);
    await expect(main.getByText("This post doesn't exist or was removed")).toBeVisible();
  });
});

test.describe("restoring a deleted community (#399)", () => {
  test.use(as("admin"));

  test("a global moderator brings it back with a reason, which the mod log shows", async ({ page }) => {
    const name = `back_${Date.now().toString(36)}`;
    const ownerId = await idOf("User", "username", USERS.owner.username);
    await query(
      `INSERT INTO "Community" (id, name, "ownerId", "deletedAt", "deletedById") VALUES (gen_random_uuid(), $1, $2, now(), $2)`,
      [name, ownerId]
    );

    await page.goto("/moderation");
    const row = page.getByRole("region", { name: "Deleted communities" }).getByRole("listitem").filter({ hasText: name });
    await expect(row).toContainText(`deleted by ${USERS.owner.username}`);
    await row.getByRole("button", { name: "Restore" }).click();
    await row.getByLabel(/Why are you restoring/).fill("Deleted by mistake");
    await row.getByRole("button", { name: "Restore community" }).click();
    await expect(toast(page, `c/${name} is back.`)).toBeVisible();
    await expect(row).toHaveCount(0);

    await page.goto(`/communities/${name}/moderation`);
    await page.getByRole("tab", { name: "Mod log" }).click();
    await expect(page.getByRole("tabpanel")).toContainText("restored the community");
    await expect(page.getByRole("tabpanel")).toContainText("Deleted by mistake");
  });
});
