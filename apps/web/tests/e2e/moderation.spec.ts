import { as, expect, test, toast, visible } from "./fixtures";
import { COMMUNITY, USERS, WELCOME_POST } from "./data";
import { idOf, query } from "./db";
import { resolveBlockedReason } from "@aresocial/shared/reports/permissions";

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
    await panel.getByRole("radio", { name: "Ban", exact: true }).click();
    await expect(panel.getByText("Removed from the community. Can't join, post or comment.")).toBeVisible();
    await panel.getByLabel("Username").fill(target);
    // Shown to them, and a ban needs one (#537).
    await expect(panel.getByRole("button", { name: "Ban member" })).toBeDisabled();
    await panel.getByLabel("Reason (shown to the user)").fill("Threats");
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
    await their.goto("/notifications");
    await expect(visible(their.getByText(`A moderator banned you from c/${COMMUNITY.name}. Reason: Threats`)).first()).toBeVisible();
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

test.describe("a queue with several pages (#410)", () => {
  test.use(as("owner"));
  const NOTE = "Queue report";
  const clear = () => query(`DELETE FROM "Report" WHERE "customReason" LIKE $1`, [`${NOTE} %`]);
  test.beforeEach(async () => {
    await clear();
    const [ownerId, memberId, communityId] = await Promise.all([
      idOf("User", "username", USERS.owner.username),
      idOf("User", "username", USERS.member.username),
      idOf("Community", "name", COMMUNITY.name),
    ]);
    // Urgent and older than every other report, so they come first.
    await query(
      `INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", category, "customReason", status, "createdAt")
       SELECT gen_random_uuid(), $1, $2, $3, 'VIOLENCE', $4 || ' ' || i || '.', 'PENDING', timestamp '2020-01-01' + i * interval '1 minute'
       FROM generate_series(1, 61) i`,
      [ownerId, communityId, memberId, NOTE]
    );
  });
  test.afterEach(clear);

  test("loads the next page, and a report decided there leaves the list", async ({ page }) => {
    await page.goto(panelUrl);
    const panel = page.getByRole("tabpanel");
    const row = (i: number) => panel.getByRole("listitem").filter({ hasText: `${NOTE} ${i}.` });
    const pending = panel.getByRole("radio", { name: "Pending" });
    const total = async () => Number(/\d+/.exec(await pending.innerText())?.[0]);
    await expect(row(30)).toBeVisible();
    await expect(row(31)).toHaveCount(0);
    const before = await total();
    expect(before).toBeGreaterThanOrEqual(61);

    await panel.getByRole("button", { name: "Load more" }).click();
    await expect(row(60)).toBeVisible();
    await expect(row(61)).toHaveCount(0);

    await row(45).getByRole("button", { name: "Dismiss" }).click();
    await expect(toast(page, "Report dismissed.")).toBeVisible();
    await expect(row(45)).toHaveCount(0);
    // Both pages stay loaded, and the next report moves up.
    await expect(row(61)).toBeVisible();
    await expect(row(1)).toBeVisible();
    await expect.poll(total).toBe(before - 1);

    await panel.getByRole("radio", { name: "Dismissed" }).click();
    await expect(row(1)).toHaveCount(0);
    await expect.poll(async () => {
      if (await row(45).count()) return true;
      await panel.getByRole("button", { name: "Load more" }).click({ timeout: 1000 }).catch(() => {});
      return false;
    }).toBe(true);
  });

  test("a report someone else handled meanwhile leaves the list", async ({ page }) => {
    await page.goto(panelUrl);
    const panel = page.getByRole("tabpanel");
    const row = (i: number) => panel.getByRole("listitem").filter({ hasText: `${NOTE} ${i}.` });
    await expect(row(2)).toBeVisible();
    await query(`UPDATE "Report" SET status = 'RESOLVED' WHERE "customReason" = $1`, [`${NOTE} 2.`]);

    await row(2).getByRole("button", { name: "Dismiss" }).click();
    await expect(panel.getByText("This report has already been reviewed.")).toBeVisible();
    await expect(row(2)).toHaveCount(0);
    await expect(row(31)).toBeVisible();
  });

  test("only global moderators have Mod tools in the account menu (#603)", async ({ browser }) => {
    for (const [role, links] of [["admin", 1], ["owner", 0], ["member", 0]] as const) {
      for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
        const context = await browser.newContext({ ...as(role), viewport });
        const page = await context.newPage();
        await page.goto("/saved");
        await page.getByRole("button", { name: viewport.width > 768 ? "Account menu" : "Your account" }).click();
        await expect(page.getByRole("link", { name: "Settings" }).or(page.getByRole("menuitem", { name: "Settings" }))).toBeVisible();
        const entry = page.getByRole("link", { name: "Mod tools" }).or(page.getByRole("menuitem", { name: "Mod tools" }));
        await expect(entry).toHaveCount(links);
        if (links) {
          await entry.click();
          await expect(page.getByRole("region", { name: "Site-wide reports" })).toBeVisible();
        }
        await context.close();
      }
    }
  });

  test("the site-wide queue loads more too", async ({ browser }) => {
    await query(`UPDATE "Report" SET "platformStatus" = 'PENDING' WHERE "customReason" LIKE $1`, [`${NOTE} %`]);
    const context = await browser.newContext(as("admin"));
    const page = await context.newPage();
    await page.goto("/moderation");
    const queue = page.getByRole("region", { name: "Site-wide reports" });
    const row = (i: number) => queue.getByRole("listitem").filter({ hasText: `${NOTE} ${i}.` });
    await expect(row(30)).toBeVisible();
    await expect(row(31)).toHaveCount(0);
    await queue.getByRole("button", { name: "Load more" }).click();
    await row(31).getByRole("button", { name: "Dismiss" }).click();
    await expect(toast(page, "Report dismissed.")).toBeVisible();
    await expect(row(31)).toHaveCount(0);
    await expect(row(61)).toBeVisible();
    await context.close();
  });
});

test.describe("reports about removed content (#456)", () => {
  test.use(as("owner"));

  /** A member's post with two pending reports; `isDeleted` as if its author had deleted it. */
  async function reportedPost(isDeleted = false) {
    const title = `Reported post ${Date.now()}`;
    const [memberId, outsiderId, ownerId, communityId] = await Promise.all([
      idOf("User", "username", USERS.member.username),
      idOf("User", "username", USERS.outsider.username),
      idOf("User", "username", USERS.owner.username),
      idOf("Community", "name", COMMUNITY.name),
    ]);
    await query(
      `WITH p AS (
         INSERT INTO "Post" (id, title, status, "isDeleted", "communityId", "userId", "updatedAt")
         VALUES (gen_random_uuid(), $1, $6::"PostStatus", $7, $2, $3, now()) RETURNING id
       )
       INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", "postId", category, status)
       SELECT gen_random_uuid(), r::uuid, $2, $3, p.id, 'SPAM', 'PENDING' FROM p, unnest(ARRAY[$4, $5]) r`,
      [title, communityId, memberId, outsiderId, ownerId, isDeleted ? "REMOVED" : "PUBLISHED", isDeleted]
    );
    return title;
  }

  test("removing a post on the Posts tab closes its reports", async ({ page }) => {
    const title = await reportedPost();
    await page.goto(panelUrl);
    const panel = page.getByRole("tabpanel");
    const row = panel.getByRole("listitem").filter({ hasText: title });
    await expect(row).toHaveCount(2);

    await page.getByRole("tab", { name: "Posts" }).click();
    await row.getByRole("button", { name: "Remove" }).click();
    await page.getByRole("button", { name: /^Remove post$/ }).click();
    await expect(toast(page, "Post removed. 2 reports closed.")).toBeVisible();

    await page.getByRole("tab", { name: "Reports" }).click();
    await expect(panel.getByRole("radio", { name: "Pending" })).toBeVisible();
    await expect(row).toHaveCount(0);
    await panel.getByRole("radio", { name: "Resolved" }).click();
    await expect(row).toHaveCount(2);
    await expect(row.first().getByText("Removed", { exact: true })).toBeVisible();
  });

  test("a post its author deleted is marked, and resolving one report updates the others", async ({ page }) => {
    const title = await reportedPost(true);
    await page.goto(panelUrl);
    const row = page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: title });
    await expect(row).toHaveCount(2);
    await expect(row.first().getByText("Removed", { exact: true })).toBeVisible();

    await row.first().getByRole("button", { name: "Resolve" }).click();
    await expect(row.first().getByRole("radio", { name: /No action/ })).toContainText("Mark as handled");
    await expect(row.first().getByText(/Resolving removes/)).toHaveCount(0);
    await row.first().getByRole("button", { name: "Confirm" }).click();
    await expect(toast(page, "Report resolved.")).toBeVisible();
    await expect(row).toHaveCount(0);
  });
});

test.describe("resolving reports with fewer permissions (#407)", () => {
  test.use(as("member"));

  const setModerator = async (canManagePosts: boolean, canRestrictUsers: boolean) =>
    query(
      `INSERT INTO "CommunityModerator" ("userId", "communityId", "canManagePosts", "canRestrictUsers", "canManageSettings")
       VALUES ($1, $2, $3, $4, false)
       ON CONFLICT ("userId", "communityId") DO UPDATE SET "canManagePosts" = $3, "canRestrictUsers" = $4`,
      [...(await Promise.all([idOf("User", "username", USERS.member.username), idOf("Community", "name", COMMUNITY.name)])), canManagePosts, canRestrictUsers]
    );
  test.afterEach(async () => {
    await query(`DELETE FROM "CommunityModerator" WHERE "userId" = $1`, [await idOf("User", "username", USERS.member.username)]);
  });

  /** A comment by the outsider on a new post, reported by the owner; returns its text. */
  async function reportedComment() {
    const text = `Reported comment ${Date.now()}`;
    const [outsiderId, ownerId, communityId] = await Promise.all([
      idOf("User", "username", USERS.outsider.username),
      idOf("User", "username", USERS.owner.username),
      idOf("Community", "name", COMMUNITY.name),
    ]);
    await query(
      `WITH p AS (
         INSERT INTO "Post" (id, title, status, "communityId", "userId", "updatedAt")
         VALUES (gen_random_uuid(), $1, 'PUBLISHED', $2, $3, now()) RETURNING id
       ), c AS (
         INSERT INTO "Comment" (id, body, "postId", "userId", "updatedAt")
         SELECT gen_random_uuid(), $1, p.id, $4, now() FROM p RETURNING id
       )
       INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", "commentId", category, status)
       SELECT gen_random_uuid(), $3, $2, $4, c.id, 'SPAM', 'PENDING' FROM c`,
      [text, communityId, ownerId, outsiderId]
    );
    return text;
  }

  test("without 'manage posts', Resolve is off with the reason and Dismiss works", async ({ page }) => {
    await setModerator(false, true);
    const text = await reportedComment();
    await page.goto(panelUrl);
    const row = page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: text });

    await expect(row.getByRole("button", { name: "Resolve" })).toBeDisabled();
    await expect(row.getByText(resolveBlockedReason("comment", false)!)).toBeVisible();
    await row.getByRole("button", { name: "Dismiss" }).click();
    await expect(toast(page, "Report dismissed.")).toBeVisible();
  });

  test("without 'restrict users', resolving offers only No action", async ({ page }) => {
    await setModerator(true, false);
    const text = await reportedComment();
    await page.goto(panelUrl);
    const row = page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: text });

    await row.getByRole("button", { name: "Resolve" }).click();
    await expect(row.getByRole("radio")).toHaveCount(1);
    await expect(row.getByRole("radio", { name: /No action/ })).toBeVisible();
    await row.getByRole("button", { name: "Confirm" }).click();
    await expect(toast(page, "Report resolved.")).toBeVisible();
  });
});

test.describe("the panel's lists (#470)", () => {
  test.use(as("member"));

  const clear = async () => {
    await query(`DELETE FROM "CommunityModerator" WHERE "userId" = $1`, [await idOf("User", "username", USERS.member.username)]);
    await query(`DELETE FROM "CommunityRestriction" WHERE "userId" = $1`, [await idOf("User", "username", USERS.outsider.username)]);
  };
  test.beforeEach(clear);
  test.afterEach(clear);

  test("the page holds only what the moderator's permissions cover", async ({ page }) => {
    const [memberId, outsiderId, ownerId, communityId] = await Promise.all([
      idOf("User", "username", USERS.member.username),
      idOf("User", "username", USERS.outsider.username),
      idOf("User", "username", USERS.owner.username),
      idOf("Community", "name", COMMUNITY.name),
    ]);
    const comment = `Panel comment ${Date.now()}`;
    const reason = `Panel reason ${Date.now()}`;
    await query(
      `WITH p AS (
         INSERT INTO "Post" (id, title, status, "communityId", "userId", "updatedAt")
         VALUES (gen_random_uuid(), 'Panel lists', 'PUBLISHED', $2, $3, now()) RETURNING id
       )
       INSERT INTO "Comment" (id, body, "postId", "userId", "updatedAt")
       SELECT gen_random_uuid(), $1, p.id, $3, now() FROM p`,
      [comment, communityId, outsiderId]
    );
    await query(
      `INSERT INTO "CommunityRestriction" (id, "communityId", "userId", "moderatorId", type, reason)
       VALUES (gen_random_uuid(), $1, $2, $3, 'MUTE', $4)`,
      [communityId, outsiderId, ownerId, reason]
    );
    await query(
      `INSERT INTO "CommunityModerator" ("userId", "communityId", "canManagePosts", "canRestrictUsers", "canManageSettings")
       VALUES ($1, $2, false, false, true)`,
      [memberId, communityId]
    );

    // The Comments tab loads its own list (#463), so the page never holds that one.
    const html = async () => (await page.goto(panelUrl))!.text();
    const limited = await html();
    await expect(page.getByRole("heading", { name: "Mod tools", level: 1 })).toBeVisible();
    expect(limited).not.toContain(comment);
    expect(limited).not.toContain(reason);
    await expect(page.getByRole("tab", { name: "Comments" })).toHaveCount(0);

    // The same page with the permissions does hold them.
    await query(`UPDATE "CommunityModerator" SET "canManagePosts" = true, "canRestrictUsers" = true WHERE "userId" = $1`, [memberId]);
    const full = await html();
    expect(full).not.toContain(comment);
    expect(full).toContain(reason);
    await page.getByRole("tab", { name: "Comments" }).click();
    await expect(page.getByRole("tabpanel").getByText(comment)).toBeVisible();
  });
});

test.describe("the site-wide report queue (#537)", () => {
  test.use(as("admin"));

  test("removing needs a reason, which the author then reads", async ({ page, browser }) => {
    const title = `Site-wide report ${Date.now()}`;
    const [ownerId, memberId, communityId] = await Promise.all([
      idOf("User", "username", USERS.owner.username),
      idOf("User", "username", USERS.member.username),
      idOf("Community", "name", COMMUNITY.name),
    ]);
    await query(
      `WITH p AS (
         INSERT INTO "Post" (id, title, status, "communityId", "userId", "updatedAt")
         VALUES (gen_random_uuid(), $1, 'PUBLISHED', $2, $3, now()) RETURNING id
       )
       INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", "postId", category, status, "platformStatus")
       SELECT gen_random_uuid(), $4, $2, $3, p.id, 'HATE', 'PENDING', 'PENDING' FROM p`,
      [title, communityId, memberId, ownerId]
    );

    await page.goto("/moderation");
    const row = page.getByRole("listitem").filter({ hasText: title });
    await row.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(row.getByRole("button", { name: "Remove post" })).toBeDisabled();
    await row.getByLabel("Why is this post being removed? (shown to the user)").fill("Hate speech");
    await row.getByRole("button", { name: "Remove post" }).click();
    await expect(toast(page, "Removed and resolved.")).toBeVisible();
    await expect(row).toHaveCount(0);

    const theirs = await browser.newContext(as("member"));
    const their = await theirs.newPage();
    await their.goto("/notifications");
    const notice = visible(their.getByRole("link", { name: `The AreSocial team removed your post “${title}” from c/${COMMUNITY.name}. Reason: Hate speech` }));
    await notice.click();
    await expect(their).toHaveURL(new RegExp(`/communities/${COMMUNITY.name}$`));
    await theirs.close();
  });
});

test.describe("closing a community for AreSocial (#408)", () => {
  test.use(as("admin"));
  const REASON = "Used to harass a student";

  test("needs a reason, and the owner reads it instead of being able to reopen", async ({ page, browser }) => {
    const club = `closed_${Date.now()}`;
    await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES (gen_random_uuid(), $1, $2)`, [
      club,
      await idOf("User", "username", USERS.owner.username),
    ]);
    const panel = page.getByRole("tabpanel");
    await page.goto(`/communities/${club}/moderation`);
    await page.getByRole("tab", { name: "Team & community" }).click();
    await expect(panel.getByRole("button", { name: "Close community" })).toBeDisabled();
    await panel.getByLabel("Reason (shown to the owner)").fill(REASON);
    await panel.getByRole("button", { name: "Close community" }).click();
    await panel.getByRole("button", { name: "Tap again to close" }).click();
    await expect(toast(page, "Community closed.")).toBeVisible();
    await expect(panel.getByText("Closed by AreSocial")).toBeVisible();
    await expect(panel.getByRole("button", { name: "Reopen community" })).toBeVisible();
    await page.goto("/moderation");
    await expect(page.getByRole("link", { name: new RegExp(club) })).toContainText("Closed by AreSocial");

    const context = await browser.newContext(as("owner"));
    const owner = await context.newPage();
    await owner.goto("/notifications");
    // Right after a load, React can still hold a hidden copy of the streamed page, outside "main".
    await expect(owner.getByRole("main").getByText(`The AreSocial team closed your community c/${club}. Reason: ${REASON}`)).toBeVisible();
    await owner.goto(`/communities/${club}/moderation`);
    await owner.getByRole("tab", { name: "Team & community" }).click();
    await expect(owner.getByText("The AreSocial team closed this community. Its owner can't reopen it.")).toContainText(`Reason: ${REASON}`);
    await expect(owner.getByRole("button", { name: "Reopen community" })).toHaveCount(0);
    await owner.getByRole("tab", { name: "Mod log" }).click();
    await expect(owner.getByRole("tabpanel")).toContainText("closed the community for AreSocial");
    await expect(owner.getByRole("tabpanel")).toContainText(REASON);
    await context.close();
  });
});
