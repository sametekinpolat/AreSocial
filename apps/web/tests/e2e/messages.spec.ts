import { expect, test } from "./fixtures";
import { storageStatePath, USERS } from "./data";
import { idOf, query } from "./db";
import type { Browser, BrowserContext, Page } from "@playwright/test";
import { NETWORK_MESSAGE } from "@aresocial/shared/request-errors";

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

  /** Someone in their own browser, signed in by auth.setup. */
  const open = async (browser: Browser, user: "member" | "outsider") => {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, storageState: storageStatePath(user) });
    contexts.push(context);
    return context.newPage();
  };

  test("two people message each other, then one blocks the other", async ({ browser }) => {
    const [member, outsider] = await Promise.all([open(browser, "member"), open(browser, "outsider")]);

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

  test("quick first messages each end as sent or not sent, in order (#383)", async ({ browser }) => {
    const member = await open(browser, "member");
    /** Requests that send a message wait here, by its text, until `release`; then they go on or are lost. */
    const held = new Map<string, () => void>();
    const gates = new Map<string, { wait: Promise<void>; open: () => void; lose: boolean }>();
    const hold = (body: string, lose = false) => {
      let open = () => {};
      const wait = new Promise<void>((resolve) => (open = resolve));
      gates.set(body, { wait, open, lose });
    };
    await member.route("**/messages/**", async (route) => {
      const sent = route.request().method() === "POST" ? (route.request().postData() ?? "") : "";
      const body = [...gates.keys()].find((b) => sent.includes(b));
      if (!body) return route.fallback();
      const gate = gates.get(body)!;
      gates.delete(body);
      held.set(body, gate.open);
      await gate.wait;
      return gate.lose ? route.abort() : route.fallback();
    });
    const write = async (body: string) => {
      await member.getByLabel("Message", { exact: true }).fill(body);
      await member.getByRole("button", { name: "Send" }).click();
    };
    const release = async (body: string) => {
      await expect.poll(() => held.has(body)).toBe(true);
      held.get(body)!();
    };
    const bubble = (body: string) => thread(member).getByText(body, { exact: true });

    await member.goto(`/u/${USERS.outsider.username}`);
    await member.getByRole("link", { name: "Message", exact: true }).click();
    await expect(member).toHaveURL(/\/messages\/new\?to=/);
    hold("The exam moved to room 204");
    hold("See you there", true);
    await write("The exam moved to room 204");
    await write("See you there");
    await expect(thread(member).getByText("Sending…")).toHaveCount(2);
    // The second waits its turn.
    await expect.poll(() => held.has("The exam moved to room 204")).toBe(true);
    expect(held.has("See you there")).toBe(false);

    // The first arrives, with the second still on its way.
    await release("The exam moved to room 204");
    await expect(thread(member).getByText("Sending…")).toHaveCount(1);
    await expect(bubble("The exam moved to room 204")).toHaveCount(1);
    await expect(bubble("See you there")).toHaveCount(1);

    // The second is lost. The chat has moved to its address (Next waits for a running action), and it can be
    // retried there, also after leaving the chat and coming back.
    await release("See you there");
    await expect(member).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
    const retry = thread(member).getByRole("button", { name: "Not sent. Retry" });
    await expect(retry).toBeVisible();
    await expect(member.getByText(NETWORK_MESSAGE, { exact: true })).toBeVisible();
    const chat = member.url();
    await member.getByRole("link", { name: /^Messages/ }).first().click();
    await expect(member).toHaveURL(/\/messages$/);
    await member
      .getByRole("region", { name: "Conversations" })
      .getByRole("link", { name: new RegExp(`u/${USERS.outsider.username}`) })
      .click();
    await expect(member).toHaveURL(chat);
    await retry.click();
    await expect(retry).toHaveCount(0);
    await expect(thread(member).getByText("Sending…")).toHaveCount(0);
    await expect(bubble("See you there")).toHaveCount(1);

    // One that won't be retried can go.
    hold("Never mind", true);
    await write("Never mind");
    await release("Never mind");
    await thread(member).getByRole("button", { name: "Remove unsent message" }).click();
    await expect(bubble("Never mind")).toHaveCount(0);

    await member.reload();
    await expect(thread(member).getByText(/^(The exam moved to room 204|See you there|Never mind)$/)).toHaveText([
      "The exam moved to room 204",
      "See you there",
    ]);
  });

  test("an open chat catches up after a gap, and only then is it read (#377)", async ({ browser }) => {
    const [memberId, outsiderId] = await Promise.all([
      idOf("User", "username", USERS.member.username),
      idOf("User", "username", USERS.outsider.username),
    ]);
    const [conversation] = await query<{ id: string }>(
      `INSERT INTO "Conversation" (id, "pairKey", "startedById", "lastMessageAt") VALUES (gen_random_uuid(), $1, $2, now()) RETURNING id`,
      [[memberId, outsiderId].sort().join(":"), memberId]
    );
    const id = conversation!.id;
    await query(`INSERT INTO "ConversationParticipant" ("conversationId", "userId") VALUES ($1, $2), ($1, $3)`, [id, memberId, outsiderId]);
    /** Written straight to the database: the stream never announces it, like a message sent during a gap. */
    const write = async (body: string) => {
      const [row] = await query<{ id: string }>(
        `INSERT INTO "Message" (id, "conversationId", "senderId", body, "createdAt")
         VALUES (gen_random_uuid(), $1, $2, $3, (now() AT TIME ZONE 'UTC')) RETURNING id`,
        [id, memberId, body]
      );
      await query(`UPDATE "Conversation" SET "lastMessageAt" = (now() AT TIME ZONE 'UTC') WHERE id = $1`, [id]);
      return row!.id;
    };
    const unread = async () => {
      const [row] = await query<{ n: number }>(
        `SELECT COUNT(*)::int AS n FROM "Message" m JOIN "ConversationParticipant" p ON p."conversationId" = m."conversationId" AND p."userId" = $2
         WHERE m."conversationId" = $1 AND m."senderId" <> $2 AND m."createdAt" > COALESCE(p."lastReadAt", '-infinity'::timestamp)`,
        [id, outsiderId]
      );
      return row!.n;
    };
    const first = await write("Exam at 14:00 in A101");

    // The outsider reads the chat while their stream can't connect.
    const outsider = await open(browser, "outsider");
    await outsider.context().route("**/api/stream", (route) => route.abort());
    await outsider.goto(`/messages/${id}`);
    await expect(thread(outsider).getByText("Exam at 14:00 in A101", { exact: true })).toBeVisible();
    await expect.poll(unread).toBe(0);

    // Meanwhile the message is deleted and another one sent. Going offline hides both.
    // The session check still gets its answer: failing it makes the header look signed out until a reload (#423).
    const session = await (await outsider.request.get("/api/auth/session")).json();
    await outsider.context().route("**/api/auth/session", (route) => route.fulfill({ json: session }));
    await outsider.context().setOffline(true);
    await query(`UPDATE "Message" SET "deletedAt" = (now() AT TIME ZONE 'UTC') WHERE id = $1`, [first]);
    await write("The exam moved to B204");
    await outsider.getByLabel("Message", { exact: true }).fill("An unfinished reply");
    // Coming back to the tab while still offline marks nothing read and breaks nothing.
    await outsider.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await outsider.waitForTimeout(1_500);
    await expect(thread(outsider).getByText("Exam at 14:00 in A101", { exact: true })).toBeVisible();
    expect(await unread()).toBe(1);

    // Back online, the stream reconnects by itself and the chat catches up.
    await outsider.context().unroute("**/api/stream");
    await outsider.context().setOffline(false);
    await expect(thread(outsider).getByText("The exam moved to B204", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(thread(outsider).getByText("Exam at 14:00 in A101", { exact: true })).toHaveCount(0);
    await expect(thread(outsider).getByText("Message deleted")).toBeVisible();
    await expect(outsider.getByLabel("Message", { exact: true })).toHaveValue("An unfinished reply");
    const inbox = outsider.getByRole("region", { name: "Conversations" });
    await expect(inbox.getByText("The exam moved to B204")).toBeVisible();
    await expect.poll(unread).toBe(0);
    await expect(outsider.locator('header a[aria-label="Messages"]')).toBeVisible();
  });
});
