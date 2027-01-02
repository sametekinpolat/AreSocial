import { expect, test, visible } from "./fixtures";
import { storageStatePath, USERS } from "./data";
import { idOf, query } from "./db";
import { devices, type Browser, type BrowserContext, type BrowserContextOptions, type Locator, type Page } from "@playwright/test";
import { WAITING_LABEL } from "@aresocial/shared/message-sender";
import { MESSAGE_LIMITS } from "@aresocial/shared/validations/messages";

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

  const PHONE: BrowserContextOptions = {
    viewport: devices["Pixel 7"].viewport,
    userAgent: devices["Pixel 7"].userAgent,
    hasTouch: true,
    isMobile: true,
  };

  /** A message's menu on a phone, and a real finger to open it with. */
  async function messageMenu(page: Page) {
    const menu = page.getByRole("dialog", { name: "Message options" });
    const touch = await page.context().newCDPSession(page);
    const finger = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
    /** Where to touch an item: near its left edge, in the middle of the part on screen. */
    const spot = async (item: Locator) => {
      await item.scrollIntoViewIfNeeded({ timeout: 1_000 });
      const at = (await item.boundingBox({ timeout: 1_000 }))!;
      const [from, to] = [Math.max(at.y, 0), Math.min(at.y + at.height, page.viewportSize()!.height)];
      return { x: at.x + 20, y: (from + to) / 2 };
    };
    /** Keeps the finger on the message, moving it by `drift` px, until its menu opens; lifting it leaves the menu open. */
    const hold = async (item: Locator, drift = 0) => {
      // Again while the page is still starting up.
      await expect(async () => {
        const at = await spot(item);
        await finger("touchStart", at);
        try {
          if (drift) await finger("touchMove", { x: at.x + drift, y: at.y });
          await expect(menu).toBeAttached({ timeout: 1_500 });
        } finally {
          await finger("touchEnd");
        }
      }).toPass();
      await expect(menu.getByRole("button").first()).toBeVisible();
    };
    /** The same finger, for longer than a hold needs, opens nothing. */
    const holdInVain = async (item: Locator, drift = 0) => {
      const at = await spot(item);
      await finger("touchStart", at);
      if (drift) await finger("touchMove", { x: at.x, y: at.y + drift });
      await page.waitForTimeout(900);
      await expect(menu).toHaveCount(0);
      await finger("touchEnd");
    };
    const box = async (slot: string) => (await page.locator(`[data-slot="${slot}"]`).boundingBox())!;
    /** The menu is on screen, right above or below the message. */
    const expectBeside = async () => {
      await expect(async () => {
        const [actions, copy] = [await box("focus-menu"), await box("focus-menu-item-copy")];
        const { width, height } = page.viewportSize()!;
        for (const b of [actions, copy]) {
          expect(b.x).toBeGreaterThanOrEqual(0);
          expect(b.x + b.width).toBeLessThanOrEqual(width);
          expect(b.y).toBeGreaterThanOrEqual(0);
          expect(b.y + b.height).toBeLessThanOrEqual(height);
        }
        const gap = Math.max(copy.y - (actions.y + actions.height), actions.y - (copy.y + copy.height));
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThan(16);
      }).toPass();
    };
    return { menu, hold, holdInVain, expectBeside };
  }

  test("two people message each other, then one blocks the other", async ({ browser }) => {
    const [member, outsider] = await Promise.all([open(browser, "member"), open(browser, "outsider")]);

    // The outsider waits in their inbox.
    await outsider.goto("/messages");
    await expect(outsider.getByRole("heading", { name: "Messages" })).toBeVisible();

    // The member starts the conversation from the outsider's profile.
    await member.goto(`/u/${USERS.outsider.username}`);
    await member.getByRole("link", { name: "Message", exact: true }).click();
    await expect(member).toHaveURL(/\/messages\/new\?to=/);
    await member.getByRole("textbox", { name: "Message", exact: true }).fill("Hi from the e2e member");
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
    await outsider.getByRole("textbox", { name: "Message", exact: true }).fill("Hello back");
    await outsider.getByRole("button", { name: "Send" }).click();
    await expect(thread(member).getByText("Hello back", { exact: true })).toBeVisible();

    // The outsider blocks the member from the conversation's menu.
    await outsider.getByRole("button", { name: "Conversation options" }).click();
    await outsider.getByRole("menuitem", { name: `Block u/${USERS.member.username}` }).click();
    await expect(outsider.getByText("You can't message this person.")).toBeVisible();
    await expect(outsider.getByRole("button", { name: "Send" })).toHaveCount(0);
    // The conversation leaves the blocker's inbox.
    await expect(row).toHaveCount(0);

    // The member finds out while typing, on return to the tab: the reason shows and the text stays (#539).
    const box = member.getByRole("textbox", { name: "Message", exact: true });
    await box.fill("One more thing");
    await member.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(member.getByText("You can't message this person.", { exact: true })).toBeVisible();
    await expect(box).toHaveValue("One more thing");
    // Sent anyway, it stays in the chat with the reason, and can be copied.
    await member.getByRole("button", { name: "Send" }).click();
    await expect(thread(member).getByRole("alert")).toHaveText("Couldn't send. You can't message this person.");
    await expect(thread(member).getByRole("button", { name: "Retry" })).toBeVisible();
    await expect(box).toHaveCount(0);
    await member.getByRole("button", { name: /^Message options: your unsent message/ }).click();
    await expect(member.getByRole("menuitem", { name: "Copy text" })).toBeVisible();
    await member.keyboard.press("Escape");

    // The member can't send either, and isn't told who blocked whom.
    await member.reload();
    // Right after a load, React can still hold a hidden copy of the streamed page.
    await expect(visible(member.getByText("You can't message this person."))).toBeVisible();
    await expect(member.getByRole("button", { name: "Send" })).toHaveCount(0);
  });

  test("quick first messages arrive in order, also when the connection drops (#383, #539)", async ({ browser }) => {
    const member = await open(browser, "member");
    /** Requests that send a message wait here, by its text, until `release`. */
    const held = new Map<string, () => void>();
    const gates = new Map<string, { wait: Promise<void>; open: () => void }>();
    const hold = (body: string) => {
      let open = () => {};
      const wait = new Promise<void>((resolve) => (open = resolve));
      gates.set(body, { wait, open });
    };
    /** While true, no message gets out and the server can't be reached. */
    let down = false;
    const reconnect = async () => {
      down = false;
      await member.evaluate(() => window.dispatchEvent(new Event("online")));
    };
    await member.route("**/api/unread", (route) => (down ? route.abort() : route.fallback()));
    await member.route("**/messages/**", async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      const sent = route.request().postData() ?? "";
      const body = [...gates.keys()].find((b) => sent.includes(b));
      if (body) {
        const gate = gates.get(body)!;
        gates.delete(body);
        held.set(body, gate.open);
        await gate.wait;
      } else if (down) return route.abort();
      return route.fallback();
    });
    const write = async (body: string) => {
      await member.getByRole("textbox", { name: "Message", exact: true }).fill(body);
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
    await write("The exam moved to room 204");
    await write("See you there");
    await expect(thread(member).getByText("Sending…")).toHaveCount(2);
    // The second waits its turn, and the connection drops before it.
    await expect.poll(() => held.has("The exam moved to room 204")).toBe(true);
    down = true;
    await release("The exam moved to room 204");
    await expect(bubble("The exam moved to room 204")).toHaveCount(1);
    const waiting = thread(member).getByText(WAITING_LABEL, { exact: true });
    await expect(waiting).toHaveCount(1);
    await expect(bubble("See you there")).toHaveCount(1);
    await write("Never mind");
    await expect(waiting).toHaveCount(2);

    // One that waits can go. The other sends itself when the connection is back.
    await thread(member).getByRole("button", { name: "Remove unsent message" }).last().click();
    await expect(bubble("Never mind")).toHaveCount(0);
    await reconnect();
    await expect(waiting).toHaveCount(0);
    await expect(thread(member).getByText("Sending…")).toHaveCount(0);
    await expect(member).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
    await expect(bubble("See you there")).toHaveCount(1);

    await member.reload();
    await expect(thread(member).getByText(/^(The exam moved to room 204|See you there|Never mind)$/)).toHaveText([
      "The exam moved to room 204",
      "See you there",
    ]);
  });

  test("keeps what you type while a new conversation moves to its address (#539)", async ({ browser }) => {
    const member = await open(browser, "member");
    // The conversation's own page waits until the text is typed.
    let show = () => {};
    const typed = new Promise<void>((resolve) => (show = resolve));
    let asked = false;
    await member.route(/\/messages\/[0-9a-f-]{36}\?_rsc=/, async (route) => {
      asked = true;
      await typed;
      return route.fallback();
    });
    const box = member.getByRole("textbox", { name: "Message", exact: true });

    await member.goto(`/u/${USERS.outsider.username}`);
    await member.getByRole("link", { name: "Message", exact: true }).click();
    await expect(member).toHaveURL(/\/messages\/new\?to=/);
    await box.fill("Are you coming?");
    await member.getByRole("button", { name: "Send" }).click();
    await expect.poll(() => asked).toBe(true);
    await box.fill("We meet at");
    show();
    await expect(member).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
    await expect(box).toHaveValue("We meet at");
    await expect(box).toBeFocused();
    await member.keyboard.type(" eight");
    await member.getByRole("button", { name: "Send" }).click();
    await expect(thread(member).getByText("We meet at eight", { exact: true })).toBeVisible();
    await expect(box).toHaveValue("");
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

    const [member, outsider] = await Promise.all([
      open(browser, "member"),
      open(browser, "outsider", PHONE),
    ]);
    await Promise.all([member.goto(`/messages/${id}`), outsider.goto(`/messages/${id}`)]);

    const { menu, hold, expectBeside } = await messageMenu(outsider);

    // While it can be read: copy or report. A tap outside closes the menu.
    const short = thread(outsider).getByText("Go away", { exact: true });
    await hold(short);
    await expect(menu.getByRole("button")).toHaveText(["Copy text", "Report message", "Close"]);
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
    await expect(menu.getByRole("button")).toHaveText(["Report message", "Close"]);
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
    await expect(menu.getByRole("button")).toHaveText(["Report message", "Close"]);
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
    await outsider.getByRole("textbox", { name: "Message", exact: true }).fill("An unfinished reply");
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
    await expect(outsider.getByRole("textbox", { name: "Message", exact: true })).toHaveValue("An unfinished reply");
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
  test("on a phone every message shows its menu button, and focus comes back to it (#364)", async ({ browser }) => {
    const chat = await chatWith("outsider");
    await chat.write("them", "You are not welcome here", 40);
    await chat.write("them", "https://example.com/a-page", 30);
    await chat.write("me", "Please stop writing to me. ".repeat(6).trim(), 20);
    // The narrowest phone we support.
    const page = await open(browser, "member", { ...PHONE, viewport: { width: 320, height: 640 }, permissions: ["clipboard-read", "clipboard-write"] });
    await page.goto(`/messages/${chat.id}`);
    const { menu, hold, holdInVain, expectBeside } = await messageMenu(page);

    const theirs = thread(page).getByRole("listitem").filter({ hasText: "You are not welcome here" });
    const link = thread(page).getByRole("listitem").filter({ hasText: "example.com" });
    const mine = thread(page).getByRole("listitem").filter({ hasText: "Please stop writing" });
    const options = (item: Locator) => item.getByRole("button", { name: /^Message options/ });

    // In sight without holding anything, and named after its message.
    for (const item of [theirs, link, mine]) await expect(options(item)).toHaveCSS("opacity", "1");
    await expect(options(theirs)).toHaveAccessibleName(new RegExp(`^Message options: from u/${USERS.outsider.username}, \\d`));
    await expect(options(mine)).toHaveAccessibleName(/^Message options: your message, \d/);
    const sideways = await thread(page).evaluate((list) =>
      [list.parentElement!, document.documentElement].map((el) => el.scrollWidth - el.clientWidth)
    );
    expect(Math.max(...sideways)).toBeLessThanOrEqual(0);

    // A tap opens the menu beside the message; Close brings a screen reader back to the button.
    await expect(async () => {
      await options(theirs).tap();
      await expect(menu).toBeVisible({ timeout: 1_500 });
    }).toPass();
    await expect(menu.getByRole("button")).toHaveText(["Copy text", "Report message", "Close"]);
    await expectBeside();
    await menu.getByRole("button", { name: "Close" }).press("Enter");
    await expect(menu).toHaveCount(0);
    await expect(options(theirs)).toBeFocused();

    // A finger is never quite still. Moving away or holding a link is not a hold.
    await hold(theirs.getByText("You are not welcome here"), 6);
    await expectBeside();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(options(theirs)).toBeFocused();
    await holdInVain(theirs.getByText("You are not welcome here"), 40);
    await holdInVain(link.getByRole("link"));

    await options(theirs).tap();
    await menu.getByRole("button", { name: "Copy text" }).tap();
    await expect(page.getByText("Copied", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("You are not welcome here");

    await options(theirs).tap();
    await menu.getByRole("button", { name: "Report message" }).tap();
    const form = page.getByRole("dialog", { name: "Report message" });
    await expect(form.getByRole("button", { name: /^Spam/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(form).toHaveCount(0);
    await expect(options(theirs)).toBeFocused();

    // Your own: beside it too, and once deleted there is no button, so focus goes to the message.
    await options(mine).tap();
    await expect(menu.getByRole("button")).toHaveText(["Copy text", "Delete", "Close"]);
    await expectBeside();
    await menu.getByRole("button", { name: "Delete" }).tap();
    await page.getByRole("dialog", { name: "Delete this message?" }).getByRole("button", { name: "Delete", exact: true }).tap();
    const gone = thread(page).getByRole("listitem").filter({ hasText: "Message deleted" });
    await expect(gone).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(options(gone)).toHaveCount(0);
    await expect(gone).toBeFocused();
  });

  test("without a touch screen the menu button waits for the mouse or the keyboard (#364)", async ({ browser }) => {
    const chat = await chatWith("outsider");
    await chat.write("me", "See you at noon", 20);
    const page = await open(browser, "member");
    await page.goto(`/messages/${chat.id}`);
    const mine = thread(page).getByRole("listitem").filter({ hasText: "See you at noon" });
    const options = mine.getByRole("button", { name: /^Message options: your message, / });
    await expect(options).toHaveCSS("opacity", "0");
    await mine.hover();
    await expect(options).toHaveCSS("opacity", "1");
    await page.mouse.move(0, 0);
    await expect(options).toHaveCSS("opacity", "0");

    await page.getByRole("textbox", { name: "Message", exact: true }).focus();
    await page.keyboard.press("Shift+Tab");
    await expect(options).toBeFocused();
    await expect(options).toHaveCSS("opacity", "1");
    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: "Delete" }).press("Enter");
    const confirm = page.getByRole("dialog", { name: "Delete this message?" });
    await confirm.getByRole("button", { name: "Cancel" }).press("Enter");
    await expect(confirm).toHaveCount(0);
    await expect(options).toBeFocused();
  });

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

      await member.getByRole("textbox", { name: "Message", exact: true }).fill("I'll bring the report");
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

  /** Everything a live region says from now on. */
  async function listen(region: Locator) {
    const said = await region.evaluateHandle((element) => {
      const said: string[] = [];
      new MutationObserver(() => {
        if (element.textContent) said.push(element.textContent);
      }).observe(element, { childList: true, characterData: true, subtree: true });
      return said;
    });
    return () => said.jsonValue();
  }
  const newMessages = (page: Page) => page.getByRole("status", { name: "New messages" });
  const them = `u/${USERS.outsider.username}`;

  test("screen readers hear new messages from the other person, and nothing else (#424)", async ({ browser }) => {
    const a = await chatWith("outsider");
    for (let i = 0; i < 55; i++) await a.write("them", `Line ${i}.`, 600 - i);
    const [member, outsider] = [await open(browser, "member"), await open(browser, "outsider")];
    await member.goto(`/messages/${a.id}`);
    await outsider.goto(`/messages/${a.id}`);
    await expect(thread(member).getByText("Line 54.", { exact: true })).toBeVisible();
    const said = await listen(newMessages(member));

    // Older messages, and your own.
    await expect(async () => {
      await thread(member).getByRole("listitem").first().scrollIntoViewIfNeeded();
      await expect(thread(member).getByText("Line 0.", { exact: true })).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await member.getByRole("textbox", { name: "Message", exact: true }).fill("My own message");
    await member.getByRole("button", { name: "Send" }).click();
    await expect(thread(outsider).getByText("My own message", { exact: true })).toBeVisible();

    await outsider.getByRole("textbox", { name: "Message", exact: true }).fill("See you at noon");
    await outsider.getByRole("button", { name: "Send" }).click();
    await expect(newMessages(member)).toHaveText(`${them}: See you at noon`);
    expect(await said()).toEqual([`${them}: See you at noon`]);
  });

  test("screen readers hear how many messages were missed without a connection (#424)", async ({ browser }) => {
    const a = await chatWith("outsider");
    await a.write("them", "Exam at 14:00", 60);
    const member = await open(browser, "member");
    await member.context().route("**/api/stream", (route) => route.abort());
    await member.goto(`/messages/${a.id}`);
    await expect.poll(a.unread).toBe(0);
    const said = await listen(newMessages(member));

    await member.context().setOffline(true);
    await a.write("them", "The exam moved", 2);
    await a.write("them", "It is in B204 now", 1);
    await member.context().unroute("**/api/stream");
    await member.context().setOffline(false);
    await expect(newMessages(member)).toHaveText(`2 new messages from ${them}`, { timeout: 20_000 });
    expect(await said()).toEqual([`2 new messages from ${them}`]);
  });

  test("every message names its sender to screen readers, but a copied one doesn't (#424)", async ({ browser }) => {
    const a = await chatWith("outsider");
    await a.write("them", "Shall we meet tomorrow?", 60);
    await a.write("me", "See you at noon", 50);
    const member = await open(browser, "member");
    await member.goto(`/messages/${a.id}`);
    const row = (text: string) => thread(member).getByRole("listitem").filter({ hasText: text });
    await expect(row("Shall we meet tomorrow?")).toContainText(`${them}: Shall we meet tomorrow?`);
    await expect(row("See you at noon")).toContainText("You: See you at noon");

    const selected = await row("See you at noon").evaluate((element) => {
      getSelection()!.selectAllChildren(element);
      return getSelection()!.toString();
    });
    expect(selected).toContain("See you at noon");
    expect(selected).not.toContain("You:");
  });

  test("the message box's counter speaks only near the limit, at it and over it (#424)", async ({ browser }) => {
    const a = await chatWith("outsider");
    await a.write("them", "Tell me everything", 60);
    const member = await open(browser, "member");
    await member.goto(`/messages/${a.id}`);
    const box = member.getByRole("textbox", { name: "Message", exact: true });
    const region = member.locator("form", { has: box }).locator("[aria-live]");
    await expect(region).toHaveCount(1);
    const said = await listen(region);
    await box.pressSequentially("Hello");
    const steps: [length: number, message: string][] = [
      [MESSAGE_LIMITS.bodyMax - 10, "10 characters left"],
      [MESSAGE_LIMITS.bodyMax, "Character limit reached"],
      [MESSAGE_LIMITS.bodyMax + 5, "5 characters over the limit"],
    ];
    for (const [length, message] of steps) {
      await box.fill("a".repeat(length));
      await expect(region).toHaveText(message);
    }
    expect(await said()).toEqual(steps.map(([, message]) => message));
  });
});
