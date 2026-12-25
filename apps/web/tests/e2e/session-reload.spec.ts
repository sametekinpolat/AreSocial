import type { Browser, Page } from "@playwright/test";
import { COMMUNITY, USERS, WELCOME_POST } from "./data";
import { idOf, one, query } from "./db";
import { as, expect, logIn, test, toast, visible } from "./fixtures";

/**
 * #423: a signed-in person's page is signed in from the first moment, and a
 * failed session check never makes it look signed out. A session that really
 * ended still does.
 */

const SESSION_URL = "**/api/auth/session";
const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 900 } };
const PASSWORD_CHANGED = "You've been signed out because your password was changed. Log in again to continue.";

const logInLinks = (page: Page) => page.getByRole("link", { name: "Log in" }).filter({ visible: true });
const greeting = (page: Page) => page.getByRole("main").getByText(`Hey ${USERS.member.username}`);
const showTab = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
const comeOnline = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("online")));

/** Your account is in the top bar, or the tab bar on a phone, and nothing offers to log in. */
async function expectSignedIn(page: Page) {
  await expect(visible(page.getByRole("button", { name: /^(Account menu|Your account)$/ }))).toBeVisible();
  await expect(logInLinks(page)).toHaveCount(0);
}

/** Ends the one open session with this user agent, as changing the password in the app does. */
async function endSession(agent: string) {
  const rows = await query(
    `UPDATE "WebSession" SET "revokedAt" = now(), "revokedReason" = 'PASSWORD_CHANGED'
     WHERE "userAgent" = $1 AND "revokedAt" IS NULL RETURNING id`,
    [agent]
  );
  expect(rows).toHaveLength(1);
}

test.describe("a signed-in page while the session check gets no answer", () => {
  test.use(as("member"));
  let conversationId: string;
  let postId: string;

  test.beforeAll(async () => {
    const [memberId, ownerId] = await Promise.all([
      idOf("User", "username", USERS.member.username),
      idOf("User", "username", USERS.owner.username),
    ]);
    postId = (await one<{ id: string }>(`SELECT id FROM "Post" WHERE title = $1`, [WELCOME_POST.title])).id;
    conversationId = (await one<{ id: string }>(`INSERT INTO "Conversation" (id) VALUES (gen_random_uuid()) RETURNING id`)).id;
    await query(`INSERT INTO "ConversationParticipant" ("conversationId", "userId") VALUES ($1, $2), ($1, $3)`, [
      conversationId,
      memberId,
      ownerId,
    ]);
    await query(
      `INSERT INTO "Message" (id, "conversationId", "senderId", body) VALUES
         (gen_random_uuid(), $1, $2, 'Written by me'), (gen_random_uuid(), $1, $3, 'Written by the other')`,
      [conversationId, memberId, ownerId]
    );
  });
  test.afterAll(async () => void (await query(`DELETE FROM "Conversation" WHERE id = $1`, [conversationId])));

  for (const [size, viewport] of Object.entries(SIZES)) {
    test(`home, a post, a community and a conversation look signed in (${size})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.route(SESSION_URL, (route) => route.abort());

      const load = async (path: string) => {
        const failed = page.waitForEvent("requestfailed", (r) => r.url().endsWith("/api/auth/session"));
        await page.goto(path);
        await failed;
        // Long enough for the page to act on the failure.
        await page.waitForTimeout(500);
        await expectSignedIn(page);
      };

      await load("/");
      await expect(greeting(page)).toBeVisible();
      await expect(page.getByRole("button", { name: "What's on your mind?" })).toBeVisible();
      await expect(page.getByRole("article").first().getByRole("button", { name: "Upvote" })).toBeEnabled();

      await load(`/communities/${COMMUNITY.name}/comments/${postId}/welcome`);
      await expect(page.getByRole("article").first().getByRole("button", { name: "Upvote" })).toBeEnabled();

      await load(`/communities/${COMMUNITY.name}`);
      await expect(visible(page.getByRole("button", { name: "Joined" }))).toBeVisible();

      await load(`/messages/${conversationId}`);
      const bubble = async (text: string) =>
        (await page.getByRole("list", { name: "Messages" }).getByText(text, { exact: true }).boundingBox())!;
      expect((await bubble("Written by me")).x).toBeGreaterThan((await bubble("Written by the other")).x);
    });
  }

  test("the first HTML is signed in and isn't cached", async ({ browser, baseURL }) => {
    // Without JavaScript the page stays as the server sent it.
    const context = await browser.newContext({ ...as("member"), baseURL, javaScriptEnabled: false });
    const page = await context.newPage();
    const response = await page.goto("/");
    expect(response!.headers()["cache-control"]).toContain("no-store");
    await expectSignedIn(page);
    // The feed arrives behind its loading placeholder, and a script would swap it in: here it stays hidden.
    await expect(page.getByText(`Hey ${USERS.member.username}`)).toBeAttached();
    await expect(page.getByText("What's on your mind?")).toBeAttached();
    await expect(page.getByText("Welcome to AreSocial")).toHaveCount(0);
    await context.close();
  });

  test("nothing moves when the check answers", async ({ page }) => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    await page.route(SESSION_URL, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/");
    const post = page.getByRole("article").first();
    await expect(greeting(page)).toBeVisible();
    await page.waitForTimeout(1_000);
    const before = await post.boundingBox();
    const answered = page.waitForResponse(SESSION_URL);
    answer();
    await answered;
    await page.waitForTimeout(500);
    expect(await post.boundingBox()).toEqual(before);
    await expectSignedIn(page);
  });

  test("a later check that fails changes nothing, and the page asks again by itself", async ({ page }) => {
    // next-auth checks twice after a load; a good answer still on its way would end the doubt this test is about.
    let answers = 0;
    page.on("requestfinished", (r) => void (r.url().endsWith("/api/auth/session") && answers++));
    await page.goto("/");
    await expect.poll(() => answers).toBe(2);
    await page.route(SESSION_URL, (route) => route.abort());
    const failed = page.waitForEvent("requestfailed", (r) => r.url().endsWith("/api/auth/session"));
    await showTab(page);
    await failed;
    await page.waitForTimeout(500);
    await expect(greeting(page)).toBeVisible();
    await expectSignedIn(page);

    await page.unroute(SESSION_URL);
    const answer = page.waitForResponse(SESSION_URL);
    await comeOnline(page);
    expect(await (await answer).json()).toMatchObject({ user: { username: USERS.member.username } });
    await expect(greeting(page)).toBeVisible();
  });

  test("a change saved before the check answers still reaches the session", async ({ page }) => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    await page.route(SESSION_URL, async (route) => {
      if (route.request().method() === "GET") await held;
      await route.continue();
    });
    await page.goto("/settings/profile");
    const name = page.getByRole("textbox", { name: "Display name (optional)" });
    const before = await name.inputValue();
    await name.fill("Max Early");
    const updated = page.waitForRequest((r) => r.url().endsWith("/api/auth/session") && r.method() === "POST");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.waitForTimeout(1_000);
    answer();
    await updated;
    await name.fill(before);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.poll(async () => (await (await page.request.get("/api/auth/session")).json()).user.name).toBe(before);
  });

  test("the check after a page load renews the session cookie", async ({ page, context }) => {
    const expiry = async () => (await context.cookies()).find((c) => c.name === "authjs.session-token")!.expires;
    await page.goto("/");
    await expect.poll(expiry).toBeGreaterThan(0);
    const before = await expiry();
    await page.waitForTimeout(2_000);
    await page.reload();
    await expect.poll(expiry).toBeGreaterThan(before + 1);
  });
});

test.describe("a session that really ended", () => {
  /** A fresh browser signed in as the outsider, with a user agent no other test uses. */
  const signedIn = async (browser: Browser, baseURL: string | undefined, agent: string) => {
    const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, userAgent: agent });
    const page = await context.newPage();
    await logIn(page, USERS.outsider.username);
    await expect(page).not.toHaveURL(/\/login/);
    return { context, page };
  };

  test("loading a page signs out with one message, and the login page opens", async ({ browser, baseURL }) => {
    const agent = "Mozilla/5.0 (e2e-423-reload) Gecko/20100101 Firefox/133.0";
    const { context, page } = await signedIn(browser, baseURL, agent);
    await page.goto("/");
    await expectSignedIn(page);
    // Away first: a check still running on the open page would notice the end and show the message there.
    await page.goto("about:blank");
    await endSession(agent);
    await page.goto("/");
    await expect(toast(page, PASSWORD_CHANGED)).toBeVisible();
    await page.waitForTimeout(1_000);
    await expect(toast(page, PASSWORD_CHANGED).filter({ visible: true })).toHaveCount(1);
    await visible(logInLinks(page)).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByLabel("Email or username")).toBeVisible();
    await context.close();
  });

  test("it is noticed once the checks get through again", async ({ browser, baseURL }) => {
    const agent = "Mozilla/5.0 (e2e-423-later) Gecko/20100101 Firefox/133.0";
    const { context, page } = await signedIn(browser, baseURL, agent);
    await page.route(SESSION_URL, (route) => route.abort());
    const failed = page.waitForEvent("requestfailed", (r) => r.url().endsWith("/api/auth/session"));
    await page.goto("/");
    await failed;
    await page.waitForTimeout(500);
    await expectSignedIn(page);

    await endSession(agent);
    await page.unroute(SESSION_URL);
    await comeOnline(page);
    await expect(toast(page, PASSWORD_CHANGED)).toBeVisible();
    await expect(visible(logInLinks(page))).toBeVisible();
    await context.close();
  });

  test("logging out in one tab signs out the other", async ({ browser, baseURL }) => {
    const { context, page } = await signedIn(browser, baseURL, "Mozilla/5.0 (e2e-423-logout) Gecko/20100101 Firefox/133.0");
    const other = await context.newPage();
    await Promise.all([page.goto("/"), other.goto("/")]);
    await expectSignedIn(other);
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Log out" }).click();
    await expect(visible(logInLinks(page))).toBeVisible();
    await expect(visible(logInLinks(other))).toBeVisible();
    await context.close();
  });
});
