import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { RULE_LIMITS } from "@aresocial/shared/validations/community";
import { holdActions, repair } from "./broken-requests";
import { USERS } from "./data";
import { idOf, one, query } from "./db";
import { as, expect, test, toast, visible } from "./fixtures";
import { newUser, signedIn } from "./new-user";

/** #367: lists show what the server sends after an action, and keep what the person was doing. */

/** A community of the seeded owner's with one more member. */
async function makeClub() {
  const club = { id: randomUUID(), name: `fl_${randomUUID().slice(0, 8)}` };
  const ownerId = await idOf("User", "username", USERS.owner.username);
  const member = await newUser();
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $3), ($2, $3)`, [ownerId, member.id, club.id]);
  return { ...club, ownerId, member };
}
type Club = Awaited<ReturnType<typeof makeClub>>;

async function makePost(club: Club, title: string, authorId = club.member.id) {
  const id = randomUUID();
  await query(
    `INSERT INTO "Post" (id, title, status, "communityId", "userId", "updatedAt") VALUES ($1, $2, 'PUBLISHED', $3, $4, now())`,
    [id, title, club.id, authorId]
  );
  return id;
}

/** What another moderator's removal leaves in the database. */
const removePost = (id: string) => 
  query(`UPDATE "Post" SET status = 'REMOVED', "isDeleted" = true, "removalLevel" = 'COMMUNITY', "removedAt" = now() WHERE id = $1`, [id]);

async function openTab(page: Page, club: Club, tab: string) {
  await page.goto(`/communities/${club.name}/moderation`);
  await page.getByRole("tab", { name: tab }).click();
  return page.getByRole("tabpanel");
}

const tile = (page: Page, label: string, value: number) =>
  page.getByRole("button", { name: new RegExp(`^${label}\\s*${value}$`) });

test.describe("mod tools", () => {
  test.use(as("owner"));

  test("reports about the same post leave Pending together, and the tile agrees", async ({ page }) => {
    const club = await makeClub();
    const postId = await makePost(club, "Spam for everyone");
    for (const reporter of [club.ownerId, (await newUser()).id, (await newUser()).id]) {
      await query(
        `INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", "postId", category, status)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'SPAM', 'PENDING')`,
        [reporter, club.id, club.member.id, postId]
      );
    }
    const panel = await openTab(page, club, "Reports");
    const rows = panel.getByRole("listitem").filter({ hasText: "Spam for everyone" });
    await expect(rows).toHaveCount(3);
    await expect(tile(page, "Pending reports", 3)).toBeVisible();

    await rows.first().getByRole("button", { name: "Resolve" }).click();
    await rows.first().getByRole("button", { name: "Confirm" }).click();
    await expect(rows).toHaveCount(0);
    await expect(panel.getByText("All caught up")).toBeVisible();
    await expect(tile(page, "Pending reports", 0)).toBeVisible();
  });

  test("a form open on a report someone else handled closes and says why", async ({ page }) => {
    const club = await makeClub();
    for (const note of ["First report.", "Second report."]) {
      await query(
        `INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", category, "customReason", status)
         VALUES (gen_random_uuid(), $1, $2, $3, 'SPAM', $4, 'PENDING')`,
        [club.ownerId, club.id, club.member.id, note]
      );
    }
    const panel = await openTab(page, club, "Reports");
    const row = (note: string) => panel.getByRole("listitem").filter({ hasText: note });
    await row("First report.").getByRole("button", { name: "Resolve" }).click();
    await query(`UPDATE "Report" SET status = 'RESOLVED' WHERE "communityId" = $1 AND "customReason" = 'First report.'`, [club.id]);
    await row("Second report.").getByRole("button", { name: "Dismiss" }).click();
    await expect(row("First report.")).toHaveCount(0);
    await expect(panel.getByText(/^That report was handled .* its form was closed\.$/)).toBeVisible();
  });

  test("posts: other people's changes show, and an open form keeps its text until its post is gone", async ({ page }) => {
    const club = await makeClub();
    const [open, other, pinned] = [await makePost(club, "Open form"), await makePost(club, "Removed elsewhere"), await makePost(club, "Pin me")];
    const panel = await openTab(page, club, "Posts");
    const row = (title: string) => panel.getByRole("listitem").filter({ hasText: title });
    const reason = panel.getByLabel(/Why is this post being removed/);

    await row("Open form").getByRole("button", { name: "Remove" }).click();
    await reason.fill("Half a sentence");
    await removePost(other);
    await makePost(club, "Brand new");
    await row("Pin me").getByRole("button", { name: "Pin", exact: true }).click();
    await expect(row("Pin me").getByText("Pinned")).toBeVisible();
    await expect(row("Removed elsewhere").getByText("Removed", { exact: true })).toBeVisible();
    await expect(row("Brand new")).toBeVisible();
    await expect(panel.getByRole("radio", { name: /^Pinned\s*1$/ })).toBeVisible();
    await expect(reason).toHaveValue("Half a sentence");
    expect((await one<{ isPinned: boolean }>(`SELECT "isPinned" FROM "Post" WHERE id = $1`, [pinned])).isPinned).toBe(true);

    await removePost(open);
    await row("Pin me").getByRole("button", { name: "Unpin" }).click();
    await expect(reason).toHaveCount(0);
    await expect(panel.getByText(/^That post was removed .* its form was closed\.$/)).toBeVisible();
    await expect(row("Open form").getByText("Removed", { exact: true })).toBeVisible();

    // Your own removal closes its form without that message.
    await row("Brand new").getByRole("button", { name: "Remove" }).click();
    await page.getByRole("button", { name: "Remove post", exact: true }).click();
    await expect(toast(page, "Post removed.")).toBeVisible();
    await expect(row("Brand new").getByText("Removed", { exact: true })).toBeVisible();
    await expect(panel.getByText(/its form was closed/)).toHaveCount(0);
  });

  test("a post and a comment someone else already removed say so and show the current list", async ({ page }) => {
    const club = await makeClub();
    const postId = await makePost(club, "Too late");
    const commentId = randomUUID();
    await query(`INSERT INTO "Comment" (id, body, "postId", "userId", "updatedAt") VALUES ($1, 'Late comment', $2, $3, now())`, [
      commentId,
      postId,
      club.member.id,
    ]);

    const panel = await openTab(page, club, "Comments");
    const comment = panel.getByRole("listitem").filter({ hasText: "Late comment" });
    await comment.getByRole("button", { name: "Remove" }).click();
    await query(`UPDATE "Comment" SET "isDeleted" = true, "removedByMod" = true, "removalLevel" = 'COMMUNITY', "removedAt" = now() WHERE id = $1`, [commentId]);
    await page.getByRole("button", { name: "Remove comment", exact: true }).click();
    await expect(panel.getByText("This comment was already removed or deleted.")).toBeVisible();
    await expect(comment.getByText("Removed", { exact: true })).toBeVisible();
    await expect(comment.getByRole("button")).toHaveCount(0);

    await page.getByRole("tab", { name: "Posts" }).click();
    const post = panel.getByRole("listitem").filter({ hasText: "Too late" });
    await expect(post).toBeVisible();
    await removePost(postId);
    await post.getByRole("button", { name: "Pin", exact: true }).click();
    await expect(panel.getByText("This post was already removed or deleted.")).toBeVisible();
    await expect(post.getByText("Removed", { exact: true })).toBeVisible();
  });

  test("old posts are reached behind 100 newer ones, and the loaded pages stay after an action (#463)", async ({ page }) => {
    const club = await makeClub();
    await query(
      `INSERT INTO "Post" (id, title, status, "isPinned", "communityId", "userId", "createdAt", "updatedAt")
       SELECT gen_random_uuid(), 'Post number ' || n, 'PUBLISHED', n = 1, $1, $2, now() - (200 - n) * interval '1 minute', now() FROM generate_series(1, 105) n`,
      [club.id, club.member.id]
    );
    const panel = await openTab(page, club, "Posts");
    const row = (n: number) => panel.getByRole("listitem").filter({ hasText: new RegExp(`Post number ${n}(?!\\d)`) });
    const older = panel.getByRole("button", { name: "Show older" });
    await expect(row(105)).toBeVisible();
    await expect(row(75)).toHaveCount(0);
    await older.click();
    await row(75).getByRole("button", { name: "Pin", exact: true }).click();
    await expect(row(75).getByText("Pinned")).toBeVisible();
    await expect(panel.getByRole("radio", { name: /^Pinned\s*2$/ })).toBeVisible();
    await expect(panel.getByRole("listitem")).toHaveCount(60);

    await panel.getByRole("radio", { name: "Pinned" }).click();
    await expect(panel.getByRole("listitem")).toHaveCount(2);
    await row(1).getByRole("button", { name: "Unpin" }).click();
    await expect(row(1)).toHaveCount(0);
    await expect(panel.getByRole("radio", { name: /^Pinned\s*1$/ })).toBeVisible();

    await panel.getByRole("radio", { name: "All" }).click();
    for (const shown of [60, 90]) {
      await older.click();
      await expect(panel.getByRole("listitem")).toHaveCount(shown);
    }
    await older.click();
    await expect(row(1)).toBeVisible();
    await expect(older).toHaveCount(0);
  });

  for (const how of ["send", "lose"] as const) {
    test(`"Show older" while the list is read again ${how === "send" ? "keeps" : "and fails, then Try again, shows"} what changed (#463)`, async ({ page }) => {
      const club = await makeClub();
      await query(
        `INSERT INTO "Post" (id, title, status, "communityId", "userId", "createdAt", "updatedAt")
         SELECT gen_random_uuid(), 'Post number ' || n, 'PUBLISHED', $1, $2, now() - (200 - n) * interval '1 minute', now() FROM generate_series(1, 70) n`,
        [club.id, club.member.id]
      );
      const panel = await openTab(page, club, "Posts");
      const newest = panel.getByRole("listitem").filter({ hasText: "Post number 70" });
      await expect(newest).toBeVisible();
      // The pin goes through; reading the list again is held.
      const { waiting, release } = await holdActions(page, 1);
      await newest.getByRole("button", { name: "Pin", exact: true }).click();
      await waiting;
      await panel.getByRole("button", { name: "Show older" }).click();
      release(how);
      if (how === "lose") {
        const again = panel.getByRole("button", { name: "Try again" });
        await expect(again).toBeVisible();
        await repair(page);
        await again.click();
      }
      await expect(panel.getByRole("listitem")).toHaveCount(60);
      await expect(newest.getByRole("button", { name: "Unpin" })).toBeVisible();
    });
  }

  test("a removed post and comment are restored from the Removed filter (#454)", async ({ page }) => {
    const club = await makeClub();
    const postId = await makePost(club, "Exam guide");
    const commentId = randomUUID();
    await query(`INSERT INTO "Comment" (id, body, "postId", "userId", "updatedAt") VALUES ($1, 'Useful comment', $2, $3, now())`, [
      commentId,
      postId,
      club.member.id,
    ]);
    const deleted = await makePost(club, "Deleted by me");
    await query(`UPDATE "Post" SET status = 'REMOVED', "isDeleted" = true WHERE id = $1`, [deleted]);

    const panel = await openTab(page, club, "Comments");
    const row = (text: string) => panel.getByRole("listitem").filter({ hasText: text });
    for (const [text, what] of [["Useful comment", "comment"], ["Exam guide", "post"]] as const) {
      if (what === "post") {
        await page.getByRole("tab", { name: "Posts" }).click();
        await expect(row("Exam guide")).toBeVisible();
        await expect(row("Deleted by me")).toHaveCount(0);
      }
      await row(text).getByRole("button", { name: "Remove" }).click();
      await page.getByRole("button", { name: `Remove ${what}`, exact: true }).click();
      await expect(row(text).getByText("Removed", { exact: true })).toBeVisible();

      await panel.getByRole("radio", { name: "Removed" }).click();
      await expect(row(text)).toBeVisible();
      await expect(row("Deleted by me")).toHaveCount(0);
      await row(text).getByRole("button", { name: "Restore" }).click();
      await panel.getByLabel(/being restored/).fill("Removed by mistake");
      await page.getByRole("button", { name: `Restore ${what}`, exact: true }).click();
      await expect(panel.getByText(`No removed ${what}s`)).toBeVisible();
    }
    await page.goto(`/communities/${club.name}/comments/${postId}/exam-guide`);
    await expect(page.getByText("Useful comment")).toBeVisible();
  });

  test("a new mute shows with its tile, and lifting one that is gone shows the current list", async ({ page }) => {
    const club = await makeClub();
    const panel = await openTab(page, club, "Bans & mutes");
    const row = panel.getByRole("listitem").filter({ hasText: club.member.username });
    await panel.getByLabel("Username").fill(club.member.username);
    await panel.getByRole("button", { name: "Mute member" }).click();
    await expect(row).toBeVisible();
    await expect(tile(page, "Active restrictions", 1)).toBeVisible();

    await query(`DELETE FROM "CommunityRestriction" WHERE "communityId" = $1`, [club.id]);
    await row.getByRole("button", { name: "Unmute" }).click();
    await expect(panel.getByText("This restriction was already lifted.")).toBeVisible();
    await expect(row).toHaveCount(0);
    await expect(tile(page, "Active restrictions", 0)).toBeVisible();
  });

  test("changing one permission leaves another person's change alone, and the team follows the server", async ({ page }) => {
    const club = await makeClub();
    const panel = await openTab(page, club, "Team & community");
    await panel.locator("#assign-username").fill(club.member.username);
    await panel.getByRole("button", { name: "Add moderator" }).click();
    const row = panel.getByRole("listitem").filter({ hasText: club.member.username });
    await expect(row).toBeVisible();
    const before = Number(/\d+/.exec(await page.getByRole("button", { name: /^Moderators\s*\d+$/ }).innerText())![0]);

    const posts = row.getByRole("switch", { name: /Posts/ });
    const rules = row.getByRole("switch", { name: /Rules/ });
    await expect(posts).toBeChecked();
    // A global moderator takes "Posts" away while the owner's page is open.
    await query(`UPDATE "CommunityModerator" SET "canManagePosts" = false WHERE "userId" = $1`, [club.member.id]);
    await rules.click();
    await expect(rules).toBeChecked();
    await expect(posts).not.toBeChecked();
    expect(
      await one(`SELECT "canManagePosts", "canRestrictUsers", "canManageSettings" FROM "CommunityModerator" WHERE "userId" = $1`, [club.member.id])
    ).toEqual({ canManagePosts: false, canRestrictUsers: false, canManageSettings: true });

    await query(`DELETE FROM "CommunityModerator" WHERE "userId" = $1`, [club.member.id]);
    await row.getByRole("button", { name: "Remove" }).click();
    await row.getByRole("button", { name: "Remove?" }).click();
    await expect(panel.getByText("User is not a moderator of this community.")).toBeVisible();
    await expect(row).toHaveCount(0);
    await expect(tile(page, "Moderators", before - 1)).toBeVisible();
  });

  test("a rule shows as soon as it's added, also the first one, then moves and goes (#381)", async ({ page }) => {
    const club = await makeClub();
    const panel = await openTab(page, club, "Rules");
    const rules = panel.getByRole("listitem");
    const add = async (title: string) => {
      await panel.locator("#rule-title").fill(title);
      await panel.getByRole("button", { name: "Add rule" }).click();
    };
    await expect(panel.getByText("No rules yet")).toBeVisible();
    await add("Be kind");
    await expect(rules).toHaveText([/Be kind/]);
    await expect(tile(page, "Rules", 1)).toBeVisible();
    await expect(panel.locator("#rule-title")).toHaveValue("");
    await add("No spam");
    await expect(rules).toHaveText([/Be kind/, /No spam/]);

    await panel.getByRole("button", { name: 'Move "No spam" up' }).click();
    await expect(rules).toHaveText([/No spam/, /Be kind/]);
    await expect(panel.getByRole("button", { name: 'Move "No spam" down' })).toBeEnabled();
    await expect(rules).toHaveText([/No spam/, /Be kind/]);

    await panel.getByRole("button", { name: 'Delete "No spam"' }).click();
    await panel.getByRole("button", { name: 'Confirm delete "No spam"' }).click();
    await expect(rules).toHaveText([/Be kind/]);
    await expect(tile(page, "Rules", 1)).toBeVisible();
  });

  test("an order from an outdated page is refused, then the current rules show (#381)", async ({ page }) => {
    const club = await makeClub();
    const insert = (title: string, position: number) =>
      query(`INSERT INTO "CommunityRule" (id, "communityId", title, "displayOrder") VALUES (gen_random_uuid(), $1, $2, $3)`, [club.id, title, position]);
    await insert("Be kind", 0);
    await insert("No spam", 1);
    await page.goto(`/communities/${club.name}/settings`);
    const rules = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Move "/ }) });
    await expect(rules).toHaveText([/Be kind/, /No spam/]);

    // Another moderator adds a rule at the top while the page is open.
    await insert("No exam leaks", -1);
    await page.getByRole("button", { name: 'Move "No spam" up' }).click();
    await expect(page.getByText("The rules have changed. Check the list and try again.")).toBeVisible();
    await expect(rules).toHaveText([/No exam leaks/, /Be kind/, /No spam/]);

    await page.getByRole("button", { name: 'Move "No spam" up' }).click();
    await expect(rules).toHaveText([/No exam leaks/, /No spam/, /Be kind/]);
    await expect
      .poll(async () => (await query<{ title: string }>(`SELECT title FROM "CommunityRule" WHERE "communityId" = $1 ORDER BY "displayOrder"`, [club.id])).map((r) => r.title))
      .toEqual(["No exam leaks", "No spam", "Be kind"]);
  });

  const addRules = async (club: Club, ...titles: string[]) => {
    for (const [i, title] of titles.entries()) {
      await query(`INSERT INTO "CommunityRule" (id, "communityId", title, "displayOrder") VALUES (gen_random_uuid(), $1, $2, $3)`, [club.id, title, i]);
    }
  };

  test("an edited rule keeps its place and its reports, and shows everywhere at once (#677)", async ({ page }) => {
    const club = await makeClub();
    await addRules(club, "Be kind", "No spma", "No exam leaks");
    const postId = await makePost(club, "Buy my notes");
    await query(
      `INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", "postId", "ruleId", status)
       SELECT gen_random_uuid(), $1, $2, $3, $4, id, 'PENDING' FROM "CommunityRule" WHERE "communityId" = $2 AND title = 'No spma'`,
      [club.ownerId, club.id, club.member.id, postId]
    );
    // From here on only links, so an old copy of the page would show at the end.
    await page.goto(`/communities/${club.name}`);
    await expect(visible(page.getByText("No spma"))).toBeVisible();
    await visible(page.locator(`a[href="/communities/${club.name}/moderation"]`)).click();
    await page.getByRole("tab", { name: "Rules" }).click();
    const panel = page.getByRole("tabpanel");
    const rules = panel.getByRole("listitem");

    await panel.getByRole("button", { name: 'Edit "No spma"' }).click();
    const row = rules.nth(1);
    const title = row.getByLabel("Title");
    const save = row.getByRole("button", { name: "Save rule" });
    await expect(title).toBeFocused();
    await expect(title).toHaveValue("No spma");
    // One rule at a time, and never without a title.
    await expect(panel.getByRole("button", { name: 'Edit "Be kind"' })).toBeDisabled();
    await title.fill(" ");
    await expect(save).toBeDisabled();
    await title.fill("x".repeat(RULE_LIMITS.titleMax + 5));
    await expect(title).toHaveValue("x".repeat(RULE_LIMITS.titleMax));
    await expect(row.getByText(`${RULE_LIMITS.titleMax}/${RULE_LIMITS.titleMax}`)).toBeVisible();

    await title.fill("No spam");
    await row.getByLabel("Description").fill("Ask before you advertise.");
    await save.click();
    await expect(toast(page, "Rule updated.")).toBeVisible();
    await expect(rules).toHaveText([/Be kind/, /No spam\s*Ask before you advertise\./, /No exam leaks/]);
    await expect(panel.getByRole("button", { name: 'Edit "No spam"' })).toBeFocused();

    await page.getByRole("tab", { name: "Reports" }).click();
    await expect(page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: "Buy my notes" })).toContainText("No spam");

    await visible(page.getByRole("link", { name: `Back to c/${club.name}` })).click();
    await visible(page.getByText("No spam", { exact: true })).click();
    await expect(visible(page.getByText("Ask before you advertise."))).toBeVisible();
    await expect(page.getByText("No spma")).toHaveCount(0);

    await visible(page.getByRole("button", { name: "Post options" })).click();
    await page.getByRole("menuitem", { name: "Report post" }).click();
    const sheet = page.getByRole("dialog", { name: "Report post" });
    await sheet.getByRole("button", { name: `Breaks c/${club.name} rules` }).click();
    await expect(sheet.getByRole("radio")).toHaveText([/Be kind/, /No spam\s*Ask before you advertise\./, /No exam leaks/]);
  });

  test("cancelling an edit changes nothing, and a rule deleted meanwhile leaves the text to copy (#677)", async ({ page }) => {
    const club = await makeClub();
    await addRules(club, "Be kind", "No spam");
    await page.goto(`/communities/${club.name}/settings`);
    const rules = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Move "/ }) });
    const edit = page.getByRole("button", { name: 'Edit "No spam"' });

    await edit.click();
    await page.getByRole("listitem").getByLabel("Title").fill("Something else");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(rules).toHaveText([/Be kind/, /No spam/]);
    await expect(edit).toBeFocused();

    await edit.click();
    const form = page.locator("form").filter({ has: page.getByRole("button", { name: /Save rule|Close/ }) });
    await form.getByLabel("Title").fill("No spam or ads");
    await form.getByLabel("Description").fill("A long text.");
    await query(`DELETE FROM "CommunityRule" WHERE "communityId" = $1 AND title = 'No spam'`, [club.id]);
    await form.getByRole("button", { name: "Save rule" }).click();
    await expect(form.getByRole("alert")).toContainText("This rule was deleted while you were editing it");
    await expect(rules).toHaveText([/Be kind/]);
    await expect(form.getByLabel("Title")).toHaveValue("No spam or ads");
    await expect(form.getByLabel("Title")).toBeFocused();
    await expect(form.getByLabel("Description")).toHaveValue("A long text.");

    await form.getByRole("button", { name: "Close" }).click();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole("button", { name: 'Edit "Be kind"' })).toBeEnabled();
    expect(await query(`SELECT 1 FROM "CommunityRule" WHERE "communityId" = $1`, [club.id])).toHaveLength(1);
  });
});

test("Saved drops a deleted post from any batch and keeps the older ones loaded", async ({ page }) => {
  const user = await signedIn(page);
  const club = await makeClub();
  // Saved 1 is the newest; 20 fit in the first batch.
  await query(
    `WITH p AS (
       INSERT INTO "Post" (id, "communityId", "userId", title, status, "updatedAt")
       SELECT gen_random_uuid(), $1, $2, 'Saved ' || n || '.', 'PUBLISHED', now() FROM generate_series(1, 43) n RETURNING id, title
     )
     INSERT INTO "SavedPost" ("userId", "postId", "savedAt")
     SELECT $2, id, now() - substring(title FROM '\\d+')::int * interval '1 minute' FROM p`,
    [club.id, user.id]
  );
  await page.goto("/saved");
  const cards = page.getByRole("main").getByRole("article");
  const card = (n: number) => cards.filter({ hasText: `Saved ${n}.` });
  await expect(cards).toHaveCount(20);
  await page.getByRole("button", { name: "Show older" }).click();
  await expect(cards).toHaveCount(40);

  const remove = async (n: number) => {
    await card(n).getByRole("button", { name: "Post options" }).click();
    await page.getByRole("menuitem", { name: "Delete post" }).click();
    await page.getByRole("dialog", { name: "Delete post?" }).getByRole("button", { name: "Delete", exact: true }).click();
    await expect(card(n)).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };
  await remove(3);
  await expect(cards).toHaveCount(39);
  await remove(30);
  await expect(cards).toHaveCount(38);
  await card(5).getByRole("button", { name: "Saved", exact: true }).click();
  await expect(card(5)).toHaveCount(0);
  await expect(cards).toHaveCount(37);

  await page.getByRole("button", { name: "Show older" }).click();
  await expect(cards).toHaveCount(40);
  await expect(card(43)).toBeVisible();
  await expect(page.getByRole("button", { name: "Show older" })).toHaveCount(0);
});

test("the Join button follows the server after a refused join", async ({ page }) => {
  const user = await signedIn(page);
  const club = await makeClub();
  await page.goto(`/communities/${club.name}`);
  const main = page.getByRole("main");
  const join = visible(main.getByRole("button", { name: "Join", exact: true }));
  await expect(join).toBeEnabled();
  // Joined in another tab.
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [user.id, club.id]);
  await join.click();
  await expect(visible(page.getByText("You are already a member of this community."))).toBeVisible();
  await expect(visible(main.getByRole("button", { name: "Joined" }))).toBeEnabled();
});
