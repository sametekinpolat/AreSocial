import { randomBytes, randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { MESSAGE_LIMITS } from "@aresocial/shared/validations/messages";
import { NETWORK_MESSAGE, UNEXPECTED_MESSAGE } from "@aresocial/shared/request-errors";
import { breakRequests, expectSamePage, mark, open, repair } from "./broken-requests";
import { E2E_PASSWORD, USERS } from "./data";
import { idOf, one, query } from "./db";
import { as, expect, test, toast, visible } from "./fixtures";
import { newUser, signedIn } from "./new-user";

/**
 * #370, the last part: moderation, notifications, chat, signing out and the
 * Saved page keep the page and what was entered when a request fails.
 */

const networkError = (page: Page) => visible(page.getByText(NETWORK_MESSAGE));

/** A community of the owner's with one more member, and a post and a reported comment by them. */
async function makeClub() {
  const ownerId = await idOf("User", "username", USERS.owner.username);
  const author = await newUser();
  const club = { id: randomUUID(), name: `fm_${randomUUID().slice(0, 8)}` };
  const postId = randomUUID();
  const commentId = randomUUID();
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $3), ($2, $3)`, [ownerId, author.id, club.id]);
  await query(
    `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "updatedAt") VALUES ($1, $2, $3, $4, 'Some text.', 'PUBLISHED', now())`,
    [postId, club.id, author.id, `Post ${club.name}`]
  );
  await query(`INSERT INTO "Comment" (id, body, "postId", "userId", "updatedAt") VALUES ($1, $2, $3, $4, now())`, [
    commentId,
    `Comment ${club.name}`,
    postId,
    author.id,
  ]);
  // Resolving the report removes that one, so there is another to remove.
  await query(`INSERT INTO "Comment" (id, body, "postId", "userId", "updatedAt") VALUES (gen_random_uuid(), $1, $2, $3, now())`, [
    `Another comment ${club.name}`,
    postId,
    author.id,
  ]);
  await query(
    `INSERT INTO "Report" (id, "reporterId", "communityId", "reportedUserId", "commentId", category, status)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, 'SPAM', 'PENDING')`,
    [ownerId, club.id, author.id, commentId]
  );
  return { ...club, author, postId };
}

test.describe("community moderation", () => {
  test.use(as("owner"));

  test("posts, comments and reports keep the reason, and work once the connection is back", async ({ page }) => {
    const club = await makeClub();
    await open(page, `/communities/${club.name}/moderation`);
    const panel = page.getByRole("tabpanel");

    await page.getByRole("tab", { name: "Reports" }).click();
    await panel.getByRole("button", { name: "Resolve" }).click();
    await panel.getByRole("radio", { name: /Mute 1 day/ }).click();
    await panel.locator('input[id^="reason-"]').fill("Kept report reason");
    await breakRequests(page);
    const confirm = panel.locator('div:has(> button:text-is("Cancel")) > button').first();
    await confirm.click();
    await expect(networkError(page)).toBeVisible();
    await expect(panel.locator('input[id^="reason-"]')).toHaveValue("Kept report reason");
    await repair(page);
    await confirm.click();
    // The open form hides "Resolve" before the server answers; the number changes with the new page.
    await expect(page.getByRole("button", { name: "Pending reports 0" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Resolve" })).toHaveCount(0);

    await page.getByRole("tab", { name: "Posts" }).click();
    await expect(panel.getByRole("button", { name: "Pin", exact: true })).toBeVisible();
    await breakRequests(page, "bad gateway");
    await panel.getByRole("button", { name: "Pin", exact: true }).click();
    await expect(page.getByText(UNEXPECTED_MESSAGE)).toBeVisible();
    await panel.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByLabel(/Why is this .* being removed/).fill("Kept post reason");
    await page.getByRole("button", { name: /^Remove post$/ }).click();
    await expect(page.getByText(UNEXPECTED_MESSAGE)).toBeVisible();
    await expect(page.getByLabel(/Why is this .* being removed/)).toHaveValue("Kept post reason");
    await expectSamePage(page);
    await repair(page);
    await page.getByRole("button", { name: /^Remove post$/ }).click();
    await expect(toast(page, "Post removed.")).toBeVisible();
    await expect(panel.getByRole("listitem").getByText("Removed", { exact: true })).toBeVisible();

    await page.getByRole("tab", { name: "Comments" }).click();
    await panel.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByLabel(/Why is this .* being removed/).fill("Kept comment reason");
    await breakRequests(page);
    await page.getByRole("button", { name: /^Remove comment$/ }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByLabel(/Why is this .* being removed/)).toHaveValue("Kept comment reason");
    await expectSamePage(page);
  });

  test("a ban, a new moderator and closing the community keep what was entered", async ({ page }) => {
    const club = await makeClub();
    await open(page, `/communities/${club.name}/moderation`);
    const panel = page.getByRole("tabpanel");

    await page.getByRole("tab", { name: "Bans & mutes" }).click();
    await panel.getByLabel("Username").fill(club.author.username);
    await panel.locator("#restrict-reason").fill("Kept mute reason");
    await breakRequests(page);
    const mute = panel.getByRole("button", { name: "Mute member" });
    await mute.click();
    await expect(networkError(page)).toBeVisible();
    await expect(panel.locator("#restrict-reason")).toHaveValue("Kept mute reason");
    await expectSamePage(page);
    await repair(page);
    await mute.click();
    await expect(panel.locator("#restrict-reason")).toHaveValue("");
    await expect(panel.getByRole("listitem").filter({ hasText: club.author.username })).toBeVisible();
    await breakRequests(page);
    await panel.getByRole("button", { name: "Unmute" }).click();
    await expect(networkError(page)).toBeVisible();
    await repair(page);

    await page.getByRole("tab", { name: "Team & community" }).click();
    await panel.locator("#assign-username").fill(club.author.username);
    await breakRequests(page);
    const add = panel.getByRole("button", { name: "Add moderator" });
    await add.click();
    await expect(networkError(page)).toBeVisible();
    await expect(panel.locator("#assign-username")).toHaveValue(new RegExp(club.author.username));
    await panel.getByLabel("Reason for closing (optional)").fill("Exam week");
    await panel.getByRole("button", { name: "Close community" }).click();
    await panel.getByRole("button", { name: "Tap again to close" }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(panel.getByLabel("Reason for closing (optional)")).toHaveValue("Exam week");
    await expectSamePage(page);

    await repair(page);
    await add.click();
    await expect(panel.locator("#assign-username")).toHaveValue("");
    await expectSamePage(page);
    expect(await query(`SELECT 1 FROM "CommunityModerator" WHERE "communityId" = $1 AND "userId" = $2`, [club.id, club.author.id])).toHaveLength(1);
  });
});

test.describe("global moderation", () => {
  test.use(as("admin"));

  test("evidence and activity records keep the search, the reason and the log's filter", async ({ page }) => {
    const sha256 = randomBytes(32).toString("hex");
    await query(
      `INSERT INTO "MediaEvidence" (id, "userId", purpose, access, location, sha256, "uploadedAt", "attachedAt")
       VALUES ($1, $2, 'AVATAR', 'PUBLIC', 'VAULT', $3, now(), now())`,
      [randomUUID(), await idOf("User", "username", USERS.owner.username), sha256]
    );
    await open(page, "/moderation/evidence");
    const main = page.getByRole("main");
    const search = main.getByRole("searchbox", { name: /Username, email/ });
    await search.fill(sha256);
    await breakRequests(page);
    await main.getByRole("button", { name: "Search" }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(search).toHaveValue(sha256);
    await repair(page);
    await main.getByRole("button", { name: "Search" }).click();
    const records = main.getByRole("list", { name: "Evidence records" });
    await expect(records.getByRole("listitem")).toHaveCount(1);
    await expect(networkError(page)).toHaveCount(0);

    await records.getByRole("button", { name: "Legal hold" }).click();
    await records.getByLabel("Why is it on legal hold?").fill("Court order e2e/370");
    await breakRequests(page);
    await records.getByRole("button", { name: "Put on legal hold" }).click();
    await expect(records.getByText(NETWORK_MESSAGE)).toBeVisible();
    await expect(records.getByLabel("Why is it on legal hold?")).toHaveValue("Court order e2e/370");

    const lookUp = main.getByRole("form", { name: "Look up activity records" });
    await lookUp.locator("#records-q").fill(USERS.owner.username);
    await lookUp.locator("#records-reason").fill("Legal request e2e/370");
    await lookUp.getByRole("button").first().click();
    await expect(page.getByText(NETWORK_MESSAGE)).toHaveCount(2);
    await expect(lookUp.locator("#records-reason")).toHaveValue("Legal request e2e/370");

    // The entries stay the old filter's, so its name does too.
    const log = main.getByRole("list", { name: "Access log" });
    const entries = await log.getByRole("listitem").count();
    await main.getByRole("button", { name: "All actions" }).click();
    await page.getByRole("menuitemradio", { name: "Files blocked" }).click();
    await expect(page.getByText(NETWORK_MESSAGE)).toHaveCount(3);
    await expect(main.getByRole("button", { name: "All actions" })).toBeVisible();
    await expect(log.getByRole("listitem")).toHaveCount(entries);
    await expectSamePage(page);

    await repair(page);
    await main.getByRole("button", { name: "All actions" }).click();
    await page.getByRole("menuitemradio", { name: "Searches" }).click();
    await expect(main.getByRole("button", { name: "Searches" })).toBeVisible();
    await expect(page.getByText(NETWORK_MESSAGE)).toHaveCount(2);
  });

  test("a failed account lookup keeps the account shown", async ({ page }) => {
    const user = await newUser();
    await open(page, "/moderation/accounts");
    const find = page.getByRole("button", { name: "Find", exact: true });
    await page.getByLabel("Username").fill(user.username);
    await find.click();
    const shown = page.getByRole("main").getByText(`u/${user.username}`, { exact: true });
    await expect(shown).toBeVisible();
    await breakRequests(page);
    await page.getByLabel("Username").fill(USERS.owner.username);
    await find.click();
    await expect(networkError(page)).toBeVisible();
    await expect(shown).toBeVisible();
    await expect(page.getByLabel("Username")).toHaveValue(new RegExp(USERS.owner.username));
    await expectSamePage(page);
    await repair(page);
    await find.click();
    await expect(page.getByRole("main").getByText(`u/${USERS.owner.username}`, { exact: true })).toBeVisible();
    await expect(networkError(page)).toHaveCount(0);
  });
});

test("an invite can be answered again, and a failed Mark all read goes back without a message", async ({ page }) => {
  const user = await signedIn(page);
  const club = await makeClub();
  const inviteId = randomUUID();
  await query(
    `INSERT INTO "CommunityInvite" (id, "communityId", "inviterId", "inviteeId", "updatedAt")
     SELECT $1, id, "ownerId", $3, now() FROM "Community" WHERE id = $2`,
    [inviteId, club.id, user.id]
  );
  await query(`INSERT INTO "Notification" (id, "userId", type, "inviteId", "isRead") VALUES (gen_random_uuid(), $1, 'COMMUNITY_INVITE', $2, false)`, [
    user.id,
    inviteId,
  ]);
  await query(`INSERT INTO "Notification" (id, "userId", type, "isRead") VALUES (gen_random_uuid(), $1, 'REPLY', true)`, [user.id]);
  await open(page, "/notifications");

  await breakRequests(page);
  const failed = page.waitForEvent("requestfailed", (request) => !!request.headers()["next-action"]);
  await page.getByRole("button", { name: "Mark all read" }).click();
  await failed;
  await expect(page.getByRole("button", { name: "Mark all read" })).toBeVisible();
  // Only the one that was unread before.
  await expect(page.getByText("1 unread", { exact: true })).toBeVisible();
  await expect(page.getByText(NETWORK_MESSAGE)).toHaveCount(0);

  await page.getByRole("button", { name: "Accept" }).click();
  await expect(networkError(page)).toBeVisible();
  await expectSamePage(page);

  await repair(page);
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect
    .poll(async () => (await one<{ n: number }>(`SELECT count(*)::int AS n FROM "Notification" WHERE "userId" = $1 AND NOT "isRead"`, [user.id])).n)
    .toBe(0);
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(toast(page, `You joined c/${club.name}`)).toBeVisible();
});

test.describe("chat", () => {
  /** A conversation between the two, with `count` numbered messages from the first, oldest first. */
  async function makeConversation(senderId: string, otherId: string, count: number) {
    const id = randomUUID();
    await query(`INSERT INTO "Conversation" (id, "pairKey", "startedById", "lastMessageAt") VALUES ($1, $2, $3, now())`, [
      id,
      [senderId, otherId].sort().join(":"),
      senderId,
    ]);
    await query(`INSERT INTO "ConversationParticipant" ("conversationId", "userId") VALUES ($1, $2), ($1, $3)`, [id, senderId, otherId]);
    await query(
      `INSERT INTO "Message" (id, "conversationId", "senderId", body, "createdAt")
       SELECT gen_random_uuid(), $1, $2, 'Line ' || n, now() - ($3::int - n) * interval '1 second' FROM generate_series(1, $3::int) n`,
      [id, senderId, count]
    );
    return id;
  }

  test("older messages wait for Try again, and a failed delete says so", async ({ page }) => {
    const user = await signedIn(page);
    const other = await newUser();
    const id = await makeConversation(user.id, other.id, MESSAGE_LIMITS.pageSize + 10);
    await open(page, `/messages/${id}`);
    const thread = page.getByRole("list", { name: "Messages" });
    const last = thread.getByRole("listitem").filter({ hasText: `Line ${MESSAGE_LIMITS.pageSize + 10}` });
    await expect(last).toBeVisible();

    await breakRequests(page);
    let failures = 0;
    page.on("requestfailed", (request) => void (request.headers()["next-action"] && failures++));
    await last.hover();
    await last.getByRole("button", { name: "Message options" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Delete/ }).click();
    await expect(networkError(page)).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("textbox", { name: "Message", exact: true }).fill("An unfinished message");
    await thread.getByText("Line 11", { exact: true }).scrollIntoViewIfNeeded();
    await thread.evaluate((list) => (list.parentElement!.scrollTop = 0));
    const again = page.getByRole("button", { name: "Try again" });
    await expect(again).toBeVisible();
    // Still in view, but nothing is asked until the tap.
    const before = failures;
    await page.waitForTimeout(1_500);
    expect(failures).toBe(before);
    await again.click();
    await expect.poll(() => failures).toBe(before + 1);
    await expect(again).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Message", exact: true })).toHaveValue("An unfinished message");
    await expectSamePage(page);

    await repair(page);
    await again.click();
    await expect(thread.getByText("Line 1", { exact: true })).toBeAttached();
    await expect(again).toHaveCount(0);
  });

  test("loading more conversations keeps the loaded ones", async ({ page }) => {
    const user = await signedIn(page);
    for (let i = 0; i <= MESSAGE_LIMITS.inboxPageSize; i++) await makeConversation((await newUser()).id, user.id, 1);
    await open(page, "/messages");
    const rows = page.getByRole("region", { name: "Conversations" }).getByRole("listitem");
    await expect(rows).toHaveCount(MESSAGE_LIMITS.inboxPageSize);
    await breakRequests(page);
    const more = page.getByRole("button", { name: "Load more" });
    await more.click();
    await expect(networkError(page)).toBeVisible();
    await expect(rows).toHaveCount(MESSAGE_LIMITS.inboxPageSize);
    await expectSamePage(page);
    await repair(page);
    await more.click();
    await expect(rows).toHaveCount(MESSAGE_LIMITS.inboxPageSize + 1);
  });
});

test("signing out says when it failed, then works, from both account menus", async ({ page }) => {
  const user = await signedIn(page);
  const signOut = "**/api/auth/signout";
  await open(page, "/communities");
  await page.route(signOut, (route) => route.abort("internetdisconnected"));
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(networkError(page)).toBeVisible();
  await expectSamePage(page);
  await page.unroute(signOut);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(visible(page.getByRole("link", { name: "Log in" }))).toBeVisible();

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.username);
  await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForLoadState("networkidle");
  await mark(page);
  await page.route(signOut, (route) => route.fulfill({ status: 502, contentType: "text/html", body: "<h1>Bad gateway</h1>" }));
  await page.getByRole("button", { name: "Your account" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(visible(page.getByText(UNEXPECTED_MESSAGE))).toBeVisible();
  await expectSamePage(page);
});

test("Show older on the Saved page keeps the list", async ({ page }) => {
  const user = await signedIn(page);
  const club = await makeClub();
  await query(
    `WITH p AS (
       INSERT INTO "Post" (id, "communityId", "userId", title, status, "updatedAt")
       SELECT gen_random_uuid(), $1, $2, 'Saved ' || n, 'PUBLISHED', now() FROM generate_series(1, 21) n RETURNING id
     )
     INSERT INTO "SavedPost" ("userId", "postId", "savedAt") SELECT $3, id, now() - row_number() OVER () * interval '1 minute' FROM p`,
    [club.id, club.author.id, user.id]
  );
  await open(page, "/saved");
  const posts = page.getByRole("main").getByRole("article");
  await expect(posts).toHaveCount(20);
  await breakRequests(page);
  await page.getByRole("button", { name: "Show older" }).click();
  await expect(networkError(page)).toBeVisible();
  await expect(posts).toHaveCount(20);
  await expectSamePage(page);
  await repair(page);
  await page.getByRole("button", { name: "Show older" }).click();
  await expect(posts).toHaveCount(21);
});

test("a photo that can't be uploaded shows our message, not the browser's", async ({ page }) => {
  await signedIn(page);
  await open(page, "/settings/profile");
  await breakRequests(page);
  await page.locator('input[type="file"]').first().setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64"
    ),
  });
  const save = page.locator("section, div").filter({ has: page.locator('input[type="file"]') }).last().getByRole("button", { name: /^Save/ });
  await save.click();
  await expect(networkError(page)).toBeVisible();
  await expect(save).toBeEnabled();
  await expectSamePage(page);
});
