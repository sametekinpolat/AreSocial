import { expect, test, visible } from "./fixtures";
import { storageStatePath, USERS } from "./data";
import { idOf, query } from "./db";
import { devices, type Browser, type BrowserContext, type BrowserContextOptions, type Locator, type Page } from "@playwright/test";
import { NETWORK_MESSAGE } from "@aresocial/shared/request-errors";

/** The open conversation's messages; the inbox preview repeats their text. */
const thread = (page: Page) => page.getByRole("list", { name: "Messages" });

/**
 * Direct messages on the web (#340): two people in their own browsers. One
 * starts from the other's profile, the reply arrives over the live stream
 * without a reload, and after a block neither can send.
 */
/**
 * No conversation or block between the member and the outsider, nor a
 * conversation between the member and the owner. Run before and after: later specs (search, feed) read the member's content as the
 * outsider, and a block left behind would hide it.
 */
async function clean() {
  const [memberId, outsiderId, ownerId] = await Promise.all([
    idOf("User", "username", USERS.member.username),
    idOf("User", "username", USERS.outsider.username),
    idOf("User", "username", USERS.owner.username),
  ]);
  await query(
    `DELETE FROM "Conversation" c WHERE EXISTS (SELECT 1 FROM "ConversationParticipant" p WHERE p."conversationId" = c.id AND p."userId" = $1)
       AND EXISTS (SELECT 1 FROM "ConversationParticipant" p WHERE p."conversationId" = c.id AND p."userId" = ANY($2::uuid[]))`,
    [memberId, [outsiderId, ownerId]]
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
  const open = async (browser: Browser, user: "member" | "outsider", options: BrowserContextOptions = {}) => {
    const context = await browser.newContext({ ...options, baseURL: test.info().project.use.baseURL, storageState: storageStatePath(user) });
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
    // Right after a load, React can still hold a hidden copy of the streamed page.
    await expect(visible(member.getByText("You can't message this person."))).toBeVisible();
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

  test("the recipient reports a message they can't read any more, also by holding it on a phone (#461)", async ({ browser }) => {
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
    const write = (body: string, secondsAgo: number) =>
      query(
        `INSERT INTO "Message" (id, "conversationId", "senderId", body, "createdAt")
         VALUES (gen_random_uuid(), $1, $2, $3, (now() AT TIME ZONE 'UTC') - make_interval(secs => $4))`,
        [id, memberId, body, secondsAgo]
      );
    // The first one is taller than a phone's screen.
    await write("A long line of an unpleasant message. ".repeat(110).trim(), 20);
    await write("Go away", 10);

    const phone = devices["Pixel 7"];
    const [member, outsider] = await Promise.all([
      open(browser, "member"),
      open(browser, "outsider", { viewport: phone.viewport, userAgent: phone.userAgent, hasTouch: true, isMobile: true }),
    ]);
    await Promise.all([member.goto(`/messages/${id}`), outsider.goto(`/messages/${id}`)]);

    const menu = outsider.getByRole("dialog", { name: "Message options" });
    /** Keeps a real finger on the message until its menu opens; lifting it leaves the menu open. */
    const touch = await outsider.context().newCDPSession(outsider);
    const hold = async (item: Locator) => {
      // Again while the page is still starting up.
      await expect(async () => {
        await item.scrollIntoViewIfNeeded({ timeout: 1_000 });
        const at = (await item.boundingBox({ timeout: 1_000 }))!;
        const [from, to] = [Math.max(at.y, 0), Math.min(at.y + at.height, outsider.viewportSize()!.height)];
        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at.x + 20, y: (from + to) / 2 }] });
        try {
          await expect(menu).toBeAttached({ timeout: 1_500 });
        } finally {
          await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        }
      }).toPass();
      await expect(menu.getByRole("button").first()).toBeVisible();
    };
    const box = async (slot: string) => (await outsider.locator(`[data-slot="${slot}"]`).boundingBox())!;
    /** The menu is on screen, right above or below the message. */
    const expectBeside = async () => {
      await expect(async () => {
        const [actions, copy] = [await box("focus-menu"), await box("focus-menu-item-copy")];
        const height = outsider.viewportSize()!.height;
        for (const b of [actions, copy]) {
          expect(b.y).toBeGreaterThanOrEqual(0);
          expect(b.y + b.height).toBeLessThanOrEqual(height);
        }
        const gap = Math.max(copy.y - (actions.y + actions.height), actions.y - (copy.y + copy.height));
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThan(16);
      }).toPass();
    };

    // While it can be read: copy or report. A tap outside closes the menu.
    const short = thread(outsider).getByText("Go away", { exact: true });
    await hold(short);
    await expect(menu.getByRole("button")).toHaveText(["Copy text", "Report message"]);
    await expectBeside();
    await outsider.touchscreen.tap(5, 5);
    await expect(menu).toHaveCount(0);
    await hold(thread(outsider).getByText(/^A long line/));
    await expectBeside();
    await outsider.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);

    // Deleted while the menu is open: only the report is left.
    await hold(short);
    await thread(member).getByText("Go away", { exact: true }).hover();
    await thread(member).getByRole("button", { name: "Message options" }).last().click();
    await member.getByRole("menuitem", { name: "Delete" }).click();
    await member.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(thread(member).getByText("Message deleted")).toBeVisible();
    await expect(menu.getByRole("button")).toHaveText(["Report message"]);
    await expectBeside();
    // The copy grew with the message: nothing of it is cut off.
    const cut = await outsider
      .locator('[data-slot="focus-menu-item-copy"]')
      .evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth]);
    expect(Math.max(...cut)).toBeLessThanOrEqual(1);
    // The sender has nothing left to do with it.
    await expect(thread(member).getByRole("button", { name: "Message options" })).toHaveCount(1);

    await menu.getByRole("button", { name: "Report message" }).click();
    const form = outsider.getByRole("dialog", { name: "Report message" });
    await expect(form.getByText("You can't see this message any more, but moderators can still read it.")).toBeVisible();
    await form.getByRole("button", { name: /^Spam/ }).click();
    await form.getByRole("button", { name: "Send report" }).click();
    await expect(outsider.getByText("Report sent", { exact: true })).toBeVisible();
    const reports = await query(
      `SELECT 1 FROM "Report" r JOIN "Message" m ON m.id = r."messageId" WHERE m."conversationId" = $1 AND r."reporterId" = $2`,
      [id, outsiderId]
    );
    expect(reports).toHaveLength(1);

    // A screen reader gets a button instead of holding.
    await thread(outsider).getByRole("button", { name: "Message options" }).last().press("Enter");
    await expect(menu.getByRole("button")).toHaveText(["Report message"]);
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

  /** The member's conversation with someone, and messages written straight to the database: the stream never announces them. */
  async function chatWith(other: "outsider" | "owner") {
    const memberId = await idOf("User", "username", USERS.member.username);
    const otherId = await idOf("User", "username", USERS[other].username);
    const [conversation] = await query<{ id: string }>(
      `INSERT INTO "Conversation" (id, "pairKey", "startedById", "lastMessageAt") VALUES (gen_random_uuid(), $1, $2, now()) RETURNING id`,
      [[memberId, otherId].sort().join(":"), memberId]
    );
    const id = conversation!.id;
    await query(`INSERT INTO "ConversationParticipant" ("conversationId", "userId") VALUES ($1, $2), ($1, $3)`, [id, memberId, otherId]);
    const write = async (from: "them" | "me", body: string, secondsAgo = 0) => {
      const [row] = await query<{ id: string }>(
        `INSERT INTO "Message" (id, "conversationId", "senderId", body, "createdAt")
         VALUES (gen_random_uuid(), $1, $2, $3, (now() AT TIME ZONE 'UTC') - make_interval(secs => $4)) RETURNING id`,
        [id, from === "me" ? memberId : otherId, body, secondsAgo]
      );
      await query(`UPDATE "Conversation" SET "lastMessageAt" = (now() AT TIME ZONE 'UTC') - make_interval(secs => $2) WHERE id = $1`, [id, secondsAgo]);
      return row!.id;
    };
    /** Messages the member hasn't read. */
    const unread = async () => {
      const [row] = await query<{ n: number }>(
        `SELECT COUNT(*)::int AS n FROM "Message" m JOIN "ConversationParticipant" p ON p."conversationId" = m."conversationId" AND p."userId" = $2
         WHERE m."conversationId" = $1 AND m."senderId" <> $2 AND m."createdAt" > COALESCE(p."lastReadAt", '-infinity'::timestamp)`,
        [id, memberId]
      );
      return row!.n;
    };
    return { id, write, unread };
  }
  const inboxRow = (page: Page, user: "outsider" | "owner") =>
    page.getByRole("region", { name: "Conversations" }).getByRole("listitem").filter({ hasText: `u/${USERS[user].username}` });
  const openRow = async (page: Page, user: "outsider" | "owner", id: string) => {
    await inboxRow(page, user).getByRole("link", { name: new RegExp(`u/${USERS[user].username}`) }).first().click();
    await expect(page).toHaveURL(new RegExp(`/messages/${id}$`));
  };

  for (const live of [true, false]) {
    const when = live ? "with the live connection" : "without a live connection";

    test(`Back to a chat shows what was sent, received and deleted, ${when} (#379)`, async ({ browser }) => {
      const [a, b] = [await chatWith("outsider"), await chatWith("owner")];
      await a.write("them", "Shall we meet tomorrow?", 60);
      await a.write("me", "Wrong chat, sorry", 50);
      await b.write("them", "Hello from the owner", 40);
      const member = await open(browser, "member");
      if (!live) await member.context().route("**/api/stream", (route) => route.abort());
      await member.goto(`/messages/${a.id}`);

      await member.getByLabel("Message", { exact: true }).fill("I'll bring the report");
      await member.getByRole("button", { name: "Send" }).click();
      await expect(thread(member).getByText("Sending…")).toHaveCount(0);
      const wrong = thread(member).getByRole("listitem").filter({ hasText: "Wrong chat, sorry" });
      await wrong.hover();
      await wrong.getByRole("button", { name: "Message options" }).click();
      await member.getByRole("menuitem", { name: "Delete" }).click();
      await member.getByRole("button", { name: "Delete", exact: true }).click();
      await expect(member.getByRole("dialog")).toHaveCount(0);

      await openRow(member, "owner", b.id);
      await expect(thread(member).getByText("Hello from the owner", { exact: true })).toBeVisible();
      await a.write("them", "The meeting moved to 15:00");
      await member.goBack();
      await expect(member).toHaveURL(new RegExp(`/messages/${a.id}$`));

      await expect(thread(member).getByText("The meeting moved to 15:00", { exact: true })).toBeVisible();
      await expect(thread(member).getByText("I'll bring the report", { exact: true })).toHaveCount(1);
      await expect(thread(member).getByText("Wrong chat, sorry")).toHaveCount(0);
      await expect(thread(member).getByText("Message deleted")).toBeVisible();
      await expect.poll(a.unread).toBe(0);
    });

    test(`Back to the inbox shows new messages and unread dots, ${when} (#379)`, async ({ browser }) => {
      const a = await chatWith("outsider");
      await a.write("them", "An old message", 60);
      const member = await open(browser, "member");
      if (!live) await member.context().route("**/api/stream", (route) => route.abort());
      await member.goto(`/messages/${a.id}`);
      await expect.poll(a.unread).toBe(0);
      await member.getByRole("link", { name: /^Messages/ }).first().click();
      await expect(member).toHaveURL(/\/messages$/);
      await expect(inboxRow(member, "outsider")).toContainText("An old message");

      await member.getByRole("link", { name: /Home|AreSocial/ }).first().click();
      await expect(member.getByRole("heading", { name: "Your feed" })).toBeVisible();
      await a.write("them", "A new message");
      await member.goBack();
      await expect(inboxRow(member, "outsider")).toContainText("A new message");
      await expect(inboxRow(member, "outsider").getByRole("link", { name: /1 unread/ })).toBeVisible();
      expect(await a.unread()).toBe(1);
    });
  }

  test("Back to a chat that can't load marks only what it shows as read (#379)", async ({ browser }) => {
    const [a, b] = [await chatWith("outsider"), await chatWith("owner")];
    await a.write("them", "Shall we meet tomorrow?", 60);
    await b.write("them", "Hello from the owner", 40);
    const member = await open(browser, "member");
    await member.goto(`/messages/${a.id}`);
    await expect.poll(a.unread).toBe(0);
    await openRow(member, "owner", b.id);
    await expect.poll(b.unread).toBe(0);
    await a.write("them", "The meeting moved to 15:00");

    // Loading a chat sends its id; marking it read sends the message's id too.
    let marked = 0;
    await member.route("**/messages/**", (route) => {
      const sent = route.request().method() === "POST" ? (route.request().postData() ?? "") : "";
      if (!sent.includes(a.id)) return route.fallback();
      if ((sent.match(/[0-9a-f]{8}-[0-9a-f-]{27}/g) ?? []).length < 2) return route.abort();
      marked++;
      return route.fallback();
    });
    await member.goBack();
    await expect(thread(member).getByText("Shall we meet tomorrow?", { exact: true })).toBeVisible();
    await expect.poll(() => marked).toBeGreaterThan(0);
    await member.waitForTimeout(1_000);
    expect(await a.unread()).toBe(1);
  });

  test("Back hides a message deleted since, also when newer ones pushed it off the newest page (#379)", async ({ browser }) => {
    const [a, b] = [await chatWith("outsider"), await chatWith("owner")];
    const ids: string[] = [];
    for (let i = 0; i < 55; i++) ids.push(await a.write("them", `Line ${i}.`, 600 - i));
    await b.write("them", "Hello from the owner", 700);
    const member = await open(browser, "member");
    await member.goto(`/messages/${a.id}`);
    // The first page holds lines 5 to 54.
    await expect(thread(member).getByText("Line 54.", { exact: true })).toBeVisible();
    await openRow(member, "owner", b.id);

    await query(`UPDATE "Message" SET "deletedAt" = (now() AT TIME ZONE 'UTC') WHERE id = $1`, [ids[6]]);
    for (const n of [1, 2, 3]) await a.write("them", `New ${n}.`, 10 - n);
    await member.goBack();
    await expect(thread(member).getByText("New 3.", { exact: true })).toBeVisible();
    await expect(thread(member).getByText("Line 6.", { exact: true })).toHaveCount(0);

    // Scrolling up loads the rest, without a hole.
    await expect(async () => {
      await thread(member).getByRole("listitem").first().scrollIntoViewIfNeeded();
      await expect(thread(member).getByText("Line 0.", { exact: true })).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await expect(thread(member).getByText("Message deleted")).toHaveCount(1);
    await expect(thread(member).getByText(/^Line \d+\.$/)).toHaveCount(54);
    await expect(thread(member).getByText("Line 6.", { exact: true })).toHaveCount(0);
  });
});
