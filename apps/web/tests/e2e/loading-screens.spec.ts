import type { Page } from "@playwright/test";
import { Pool } from "pg";
import { COMMUNITY, USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test, visible } from "./fixtures";

/** Every page shows its own loading screen, and taps in Settings and Messages show one at once (#486). */

const TEXT = "Is the library open on Sunday?";

/** The member's conversation with the owner. */
async function people() {
  return Promise.all([idOf("User", "username", USERS.member.username), idOf("User", "username", USERS.owner.username)]);
}
async function clean() {
  await query(`DELETE FROM "Conversation" WHERE "pairKey" = $1`, [(await people()).sort().join(":")]);
}
async function makeConversation() {
  const [memberId, ownerId] = await people();
  const [conversation] = await query<{ id: string }>(
    `INSERT INTO "Conversation" (id, "pairKey", "startedById", "lastMessageAt") VALUES (gen_random_uuid(), $1, $2, now()) RETURNING id`,
    [[memberId, ownerId].sort().join(":"), memberId]
  );
  const id = conversation!.id;
  await query(`INSERT INTO "ConversationParticipant" ("conversationId", "userId") VALUES ($1, $2), ($1, $3)`, [id, memberId, ownerId]);
  await query(
    `INSERT INTO "Message" (id, "conversationId", "senderId", body, "createdAt")
     VALUES (gen_random_uuid(), $1, $2, $3, (now() AT TIME ZONE 'UTC'))`,
    [id, memberId, TEXT]
  );
  return id;
}

/** Pages that read `table` keep loading while `during` runs. */
async function whileLocked(table: "Message" | "UserBlock", during: () => Promise<void>) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const holder = await pool.connect();
  try {
    await holder.query(`BEGIN; LOCK TABLE "${table}" IN ACCESS EXCLUSIVE MODE`);
    await during();
  } finally {
    await holder.query("ROLLBACK").catch(() => {});
    holder.release();
    await pool.end();
  }
}

const loading = (page: Page, label: string) => page.getByRole("status").filter({ hasText: `${label}…` });

test.describe("loading screens", () => {
  test.use(as("member"));
  test.beforeEach(clean);
  test.afterEach(clean);

  test("the feed's is only for Home", async ({ page }) => {
    const html = async (path: string) => (await page.request.get(path)).text();
    expect(await html("/")).toContain("Loading your feed");
    for (const path of ["/settings/profile", "/settings/account/delete", "/messages", "/does-not-exist", `/communities/${COMMUNITY.name}`])
      expect(await html(path), path).not.toContain("Loading your feed");
  });

  test("a settings section shows its link as current and placeholders until it arrives", async ({ page }) => {
    await page.goto("/settings/profile");
    await expect(page.getByRole("heading", { name: "Avatar & banner" })).toBeVisible();
    const link = page.getByRole("navigation", { name: "Settings sections" }).getByRole("link", { name: "Privacy" });
    await whileLocked("UserBlock", async () => {
      await link.click();
      await expect(loading(page, "Loading settings")).toBeVisible();
      await expect(link).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
    });
    await expect(page.getByRole("heading", { name: "Blocked users" })).toBeVisible();
    await expect(loading(page, "Loading settings")).toHaveCount(0);
  });

  test("Messages shows its frame first, then the inbox and the conversation", async ({ page }) => {
    const id = await makeConversation();
    const inbox = page.getByRole("region", { name: "Conversations" });
    const row = inbox.getByRole("link", { name: new RegExp(`u/${USERS.owner.username}`) });

    await page.goto("/communities");
    const icon = visible(page.getByRole("banner").getByRole("link", { name: /^Messages/ }));
    await expect(icon).toBeVisible();
    // The icon's preload includes the unread count in the title.
    await page.waitForLoadState("networkidle");
    await whileLocked("Message", async () => {
      await icon.click();
      await expect(inbox.getByRole("heading", { name: "Messages" })).toBeVisible();
      await expect(loading(page, "Loading conversations")).toBeVisible();
    });
    await expect(row).toBeVisible();
    await expect(loading(page, "Loading conversations")).toHaveCount(0);

    await whileLocked("Message", async () => {
      await row.click();
      await expect(loading(page, "Loading conversation")).toBeVisible();
      // The inbox stays.
      await expect(row).toBeVisible();
    });
    await expect(page).toHaveURL(new RegExp(`/messages/${id}$`));
    await expect(page.getByRole("list", { name: "Messages" }).getByText(TEXT)).toBeVisible();
    await expect(page).toHaveTitle("Messages · AreSocial");
  });

  test("on a phone the conversation's takes the inbox's place", async ({ page }) => {
    await makeConversation();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/messages");
    const inbox = page.getByRole("region", { name: "Conversations" });
    const row = inbox.getByRole("link", { name: new RegExp(`u/${USERS.owner.username}`) });
    await expect(row).toBeVisible();
    await whileLocked("Message", async () => {
      await row.click();
      await expect(loading(page, "Loading conversation")).toBeVisible();
      await expect(inbox).toBeHidden();
    });
    await expect(page.getByRole("list", { name: "Messages" }).getByText(TEXT)).toBeVisible();
  });

  test("the first message of a chat stays on screen while the chat moves to its address", async ({ page }) => {
    await page.goto(`/messages/new?to=${(await people())[1]}`);
    await page.getByRole("textbox", { name: "Message", exact: true }).fill(TEXT);
    /** Whether a conversation's loading screen showed up from here on. */
    const seen = await page.evaluateHandle(() => {
      const found = { loading: false };
      new MutationObserver(() => {
        if (document.querySelector("main")?.textContent?.includes("Loading conversation…")) found.loading = true;
      }).observe(document.body, { childList: true, subtree: true });
      return found;
    });
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("list", { name: "Messages" }).getByText(TEXT)).toBeVisible();
    expect(await seen.jsonValue()).toEqual({ loading: false });
  });

  test("Home, a profile and Notifications don't load the inbox in the background", async ({ page }) => {
    const id = await makeConversation();
    const [memberId, ownerId] = await people();
    await query(
      `INSERT INTO "Notification" (id, "userId", "actorId", type, "conversationId") VALUES (gen_random_uuid(), $1, $2, 'DIRECT_MESSAGE', $3)`,
      [memberId, ownerId, id]
    );
    const loaded: Promise<{ url: string; text: string }>[] = [];
    page.on("response", (r) => {
      if (new URL(r.url()).pathname.startsWith("/messages")) loaded.push(r.text().then((text) => ({ url: r.url(), text }), () => ({ url: r.url(), text: "" })));
    });
    for (const [path, name] of [
      ["/", /^Messages/],
      [`/u/${USERS.owner.username}`, "Message"],
      ["/notifications", /sent you a message/],
    ] as const) {
      await page.goto(path);
      await expect(visible(page.getByRole("link", { name, exact: typeof name === "string" }))).toBeVisible();
      await page.waitForLoadState("networkidle");
    }
    const responses = await Promise.all(loaded);
    expect(responses.filter((r) => new URL(r.url).pathname !== "/messages")).toEqual([]);
    expect(responses.filter((r) => r.text.includes(TEXT))).toEqual([]);
  });
});
