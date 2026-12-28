import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { DISCARD_QUESTIONS } from "@aresocial/shared/composer";
import { NETWORK_MESSAGE } from "@aresocial/shared/request-errors";
import { open } from "./broken-requests";
import { COMMUNITY, USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, logIn, test, toast, visible } from "./fixtures";

/** #368: nobody loses a post or comment they wrote unless they chose to discard it. */

test.use(as("member"));

const PHONE = { width: 390, height: 844 };
const PHONE_SIDEWAYS = { width: 844, height: 390 };
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const title = (page: Page) => page.getByRole("textbox", { name: "Post title" });
const body = (page: Page) => page.getByRole("textbox", { name: "Post body" });
const prompt = (page: Page) => page.getByRole("button", { name: "What's on your mind?" });
const continueDraft = (page: Page) => page.getByRole("button", { name: "Continue your draft" });
const cancel = (page: Page) => page.getByRole("main").getByRole("button", { name: "Cancel", exact: true });
const question = (page: Page, kind: keyof typeof DISCARD_QUESTIONS) => page.getByRole("dialog", { name: DISCARD_QUESTIONS[kind].title });

/** A post by the member in the seeded community, with one comment of theirs. */
async function makePost() {
  const [communityId, userId] = await Promise.all([idOf("Community", "name", COMMUNITY.name), idOf("User", "username", USERS.member.username)]);
  const post = { id: randomUUID(), title: `Drafts ${randomUUID().slice(0, 8)}` };
  await query(
    `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "updatedAt") VALUES ($1, $2, $3, $4, 'Text.', 'PUBLISHED', now())`,
    [post.id, communityId, userId, post.title]
  );
  await query(`INSERT INTO "Comment" (id, "postId", "userId", body, "updatedAt") VALUES ($1, $2, $3, 'First comment', now())`, [
    randomUUID(),
    post.id,
    userId,
  ]);
  return post;
}

test.describe("a new post", () => {
  test("Cancel closes an empty composer at once, and asks when something is written", async ({ page }) => {
    await open(page, "/");
    await prompt(page).click();
    await cancel(page).click();
    await expect(prompt(page)).toBeVisible();

    await prompt(page).click();
    await title(page).fill("Half a thought");
    await cancel(page).click();
    await expect(question(page, "post")).toContainText(DISCARD_QUESTIONS.post.message);
    await question(page, "post").getByRole("button", { name: "Keep editing" }).click();
    await expect(title(page)).toHaveValue("Half a thought");
    await expect(title(page)).toBeFocused();

    // Escape means Keep editing too.
    await cancel(page).click();
    await expect(question(page, "post")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(question(page, "post")).toHaveCount(0);
    await expect(title(page)).toBeFocused();

    await cancel(page).click();
    await question(page, "post").getByRole("button", { name: "Discard" }).click();
    await expect(prompt(page)).toBeFocused();
    await prompt(page).click();
    await expect(title(page)).toHaveValue("");
  });

  test("turning a phone keeps the text, the photo and the cursor", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, "/");
    await prompt(page).click();
    const sheet = page.getByRole("dialog", { name: "Create a post" });
    await expect(sheet).toBeVisible();
    await expect(title(page)).toBeFocused();
    await title(page).fill("Sideways");
    await page.locator('input[type="file"][multiple]').setInputFiles({ name: "dot.png", mimeType: "image/png", buffer: PIXEL });
    const photos = page.locator('[data-slot="media-draft"] li img');
    await expect(photos).toHaveCount(1);
    await body(page).click();
    await page.keyboard.type("First half,");

    await page.setViewportSize(PHONE_SIDEWAYS);
    await expect(sheet).toHaveCount(0);
    await expect(body(page)).toBeFocused();
    await page.keyboard.type(" second half");
    await expect(title(page)).toHaveValue("Sideways");
    await expect(photos).toHaveCount(1);

    await page.setViewportSize(PHONE);
    await expect(sheet).toBeVisible();
    await expect(body(page)).toHaveText("First half, second half");
    await expect(photos).toHaveCount(1);

    await sheet.getByRole("button", { name: "Close" }).click();
    await question(page, "post").getByRole("button", { name: "Discard" }).click();
    await expect(sheet).toHaveCount(0);
  });

  test("a draft is there after a link and Back, and a reload asks first", async ({ page }) => {
    const post = await makePost();
    await open(page, `/communities/${COMMUNITY.name}`);
    await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
    await title(page).fill("Written before I left");
    await page.getByRole("link", { name: post.title }).first().click();
    await expect(page.getByRole("heading", { name: post.title, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(title(page)).toHaveCount(0);
    await continueDraft(page).click();
    await expect(title(page)).toHaveValue("Written before I left");

    const asked = page.waitForEvent("dialog");
    const reload = page.reload().catch(() => {});
    const dialog = await asked;
    expect(dialog.type()).toBe("beforeunload");
    await dialog.accept();
    await reload;
    await expect(page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` })).toBeVisible();
  });
});

test("editing a post asks only once something changed", async ({ page }) => {
  const post = await makePost();
  await open(page, `/posts/${post.id}`);
  const options = page.getByRole("button", { name: "Post options" });
  const edit = async () => {
    await options.click();
    await page.getByRole("menuitem", { name: "Edit post" }).click();
  };
  await edit();
  await cancel(page).click();
  await expect(title(page)).toHaveCount(0);

  await edit();
  await title(page).fill("Something else");
  await title(page).fill(post.title);
  await cancel(page).click();
  await expect(title(page)).toHaveCount(0);

  await edit();
  await title(page).fill("Something else");
  await cancel(page).click();
  await question(page, "edit").getByRole("button", { name: "Discard" }).click();
  await expect(page.getByRole("heading", { name: post.title, level: 1 })).toBeVisible();
  await expect(options).toBeFocused();
});

test.describe("comments", () => {
  test("Escape asks when something is written, and Discard doesn't open the box again", async ({ page }) => {
    const post = await makePost();
    await open(page, `/posts/${post.id}`);
    const box = page.getByRole("textbox", { name: "Comment", exact: true });
    const closed = page.getByRole("button", { name: "Add a comment…" });
    await closed.click();
    await box.press("Escape");
    await expect(closed).toBeVisible();

    await closed.click();
    await box.fill("Wait");
    await box.press("Escape");
    await question(page, "comment").getByRole("button", { name: "Keep editing" }).click();
    await expect(box).toBeFocused();
    await box.press("Escape");
    await question(page, "comment").getByRole("button", { name: "Discard" }).click();
    await expect(closed).toBeFocused();
    await expect(box).toHaveCount(0);
  });

  test("Reply, Edit and leaving the page keep an unsent reply", async ({ page }) => {
    const post = await makePost();
    await open(page, `/communities/${COMMUNITY.name}`);
    await page.getByRole("link", { name: post.title }).first().click();
    const reply = page.getByRole("main").getByRole("button", { name: "Reply", exact: true }).first();
    const box = page.getByRole("textbox", { name: "Reply" });
    await reply.click();
    await box.fill("Half a reply");
    await reply.click();
    await expect(box).toHaveCount(0);
    await reply.click();
    await expect(box).toHaveText("Half a reply");

    await page.getByRole("button", { name: "More comment actions" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    await page.getByRole("textbox", { name: "Edit comment" }).press("Escape");
    await reply.click();
    await expect(box).toHaveText("Half a reply");

    await page.goBack();
    await expect(page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` })).toBeVisible();
    await page.goForward();
    await reply.click();
    await expect(box).toHaveText("Half a reply");
    await box.press("Escape");
    await question(page, "reply").getByRole("button", { name: "Discard" }).click();
    await expect(reply).toBeFocused();
  });

  test("a failed send after leaving says so, keeps the text, and never posts twice", async ({ page }) => {
    const post = await makePost();
    const text = "Is this on?";
    await open(page, `/communities/${COMMUNITY.name}`);
    await page.getByRole("link", { name: post.title }).first().click();
    await page.getByRole("button", { name: "Add a comment…" }).click();
    const box = page.getByRole("textbox", { name: "Comment", exact: true });
    await box.fill(text);

    // The server gets it, but the answer is held back until the reader has left, and then lost.
    let release = () => {};
    const left = new Promise<void>((resolve) => (release = resolve));
    let lost = false;
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (lost || request.method() !== "POST" || !request.headers()["next-action"] || !request.postData()?.includes(text)) return route.fallback();
      lost = true;
      await route.fetch();
      await left;
      return route.abort("connectionreset");
    });
    const send = page.getByRole("button", { name: "Comment", exact: true });
    await send.click();
    await expect(page.getByRole("button", { name: "Posting…" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` })).toBeVisible();
    release();
    await expect(toast(page, `Your comment wasn't sent. ${NETWORK_MESSAGE}`)).toBeVisible();

    await page.goForward();
    await expect(box).toHaveText(text);
    await send.click();
    await expect(toast(page, "Comment posted")).toBeVisible();
    expect(await query(`SELECT id FROM "Comment" WHERE "postId" = $1 AND body = $2`, [post.id, text])).toHaveLength(1);
  });
});

test("signing out clears drafts without asking", async ({ browser }) => {
  // Its own session: the shared one is used by other tests.
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await logIn(page, USERS.member.username);
  await expect(prompt(page)).toBeVisible();
  await open(page, "/");
  await prompt(page).click();
  await title(page).fill("Not for the next person");
  let asked = false;
  page.on("dialog", (dialog) => {
    asked = true;
    void dialog.accept();
  });
  await visible(page.getByRole("button", { name: "Account menu" })).click();
  await page.getByRole("menuitem", { name: /log out|sign out/i }).click();
  await expect(visible(page.getByRole("link", { name: "Log in" }))).toBeVisible();
  expect(asked).toBe(false);
  await context.close();
});
