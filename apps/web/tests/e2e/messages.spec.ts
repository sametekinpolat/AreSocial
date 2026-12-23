import { expect, test } from "./fixtures";
import { storageStatePath, USERS } from "./data";
import { idOf, query } from "./db";
import type { BrowserContext, Page } from "@playwright/test";

/** The open conversation's messages; the inbox preview repeats their text. */
const thread = (page: Page) => page.getByRole("list", { name: "Messages" });

/**
 * Direct messages on the web (#340): two people in their own browsers. One
 * starts from the other's profile, the reply arrives over the live stream
 * without a reload, and after a block neither can send.
 */
/**
 * No conversation or block between the member and the outsider. Run before
 * and after: later specs (search, feed) read the member's content as the
 * outsider, and a block left behind would hide it.
 */
async function clean() {
  const [memberId, outsiderId] = await Promise.all([
    idOf("User", "username", USERS.member.username),
    idOf("User", "username", USERS.outsider.username),
  ]);
  await query(
    `DELETE FROM "Conversation" c WHERE EXISTS (SELECT 1 FROM "ConversationParticipant" p WHERE p."conversationId" = c.id AND p."userId" = $1)
       AND EXISTS (SELECT 1 FROM "ConversationParticipant" p WHERE p."conversationId" = c.id AND p."userId" = $2)`,
    [memberId, outsiderId]
  );
  await query(`DELETE FROM "UserBlock" WHERE "blockerId" IN ($1, $2) AND "blockedId" IN ($1, $2)`, [memberId, outsiderId]);
  await query(`UPDATE "UserPreference" SET "whoCanMessage" = 'EVERYONE' WHERE "userId" = $1`, [outsiderId]);
}

test.describe("direct messages", () => {
  const contexts: BrowserContext[] = [];
  test.beforeEach(clean);
  // Also when the test fails partway.
  test.afterEach(async () => {
    await Promise.all(contexts.splice(0).map((c) => c.close()));
    await clean();
  });

  test("two people message each other, then one blocks the other", async ({ browser, baseURL }) => {
    // Each person in their own browser, both signed in by auth.setup.
    const open = async (user: "member" | "outsider") => {
      const context = await browser.newContext({ baseURL, storageState: storageStatePath(user) });
      contexts.push(context);
      return context.newPage();
    };
    const [member, outsider] = await Promise.all([open("member"), open("outsider")]);

    // The outsider waits in their inbox.
    await outsider.goto("/messages");
    await expect(outsider.getByRole("heading", { name: "Messages" })).toBeVisible();

    // The member starts the conversation from the outsider's profile.
    await member.goto(`/u/${USERS.outsider.username}`);
    await member.getByRole("link", { name: "Message", exact: true }).click();
    await expect(member).toHaveURL(/\/messages\/new\?to=/);
    await member.getByLabel("Message", { exact: true }).fill("Hi from the e2e member");
    await member.getByRole("button", { name: "Send" }).click();
    await expect(member).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
    await expect(thread(member).getByText("Hi from the e2e member", { exact: true })).toBeVisible();

    // It shows up in the outsider's inbox and header without a reload.
    // The inbox row, not the conversation header's profile link of the same name.
    const row = outsider
      .getByRole("region", { name: "Conversations" })
      .getByRole("link", { name: new RegExp(`u/${USERS.member.username}`) });
    await expect(row).toBeVisible();
    await expect(outsider.locator('header a[aria-label^="Messages, 1 unread"]')).toBeVisible();

    // The outsider opens it and replies; the reply reaches the member live.
    await row.click();
    await expect(thread(outsider).getByText("Hi from the e2e member", { exact: true })).toBeVisible();
    await expect(outsider.locator('header a[aria-label="Messages"]')).toBeVisible();
    await outsider.getByLabel("Message", { exact: true }).fill("Hello back");
    await outsider.getByRole("button", { name: "Send" }).click();
    await expect(thread(member).getByText("Hello back", { exact: true })).toBeVisible();

    // The outsider blocks the member from the conversation's menu.
    await outsider.getByRole("button", { name: "Conversation options" }).click();
    await outsider.getByRole("menuitem", { name: `Block u/${USERS.member.username}` }).click();
    await expect(outsider.getByText("You can't message this person.")).toBeVisible();
    await expect(outsider.getByRole("button", { name: "Send" })).toHaveCount(0);
    // The conversation leaves the blocker's inbox.
    await expect(row).toHaveCount(0);

    // The member can't send either, and isn't told who blocked whom.
    await member.reload();
    await expect(member.getByText("You can't message this person.")).toBeVisible();
    await expect(member.getByRole("button", { name: "Send" })).toHaveCount(0);
  });
});
