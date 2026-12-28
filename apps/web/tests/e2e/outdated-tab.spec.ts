import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { APP_UPDATED_MESSAGE, MISSING_SCRIPT_MESSAGE } from "@aresocial/shared/request-errors";
import { EDITOR_CODE, expectSamePage, forgetActions, open, removeScripts, repair, restoreScripts } from "./broken-requests";
import { E2E_PASSWORD, USERS, WELCOME_POST } from "./data";
import { one } from "./db";
import { as, expect, test, toast, visible } from "./fixtures";
import { signedIn } from "./new-user";

/** #460: a tab opened before a deploy asks for a reload, and keeps what was written until then. */

const alert = (page: Page, text: string) => page.getByRole("alert").filter({ hasText: text });

/** Presses Reload and waits until the page has really loaded again. */
async function reload(page: Page) {
  const loaded = page.waitForEvent("load");
  await visible(page.getByRole("button", { name: "Reload" })).click();
  await loaded;
  expect(await page.evaluate(() => (window as { samePage?: boolean }).samePage)).toBeUndefined();
}

test.describe("on a post", () => {
  test.use(as("member"));

  test.beforeEach(async ({ page }) => {
    const { id } = await one<{ id: string }>(`SELECT id FROM "Post" WHERE title = $1`, [WELCOME_POST.title]);
    await open(page, `/posts/${id}`);
  });

  test("a comment the server no longer knows keeps its text and offers Reload", async ({ page }) => {
    const text = `Old tab ${randomUUID().slice(0, 8)}`;
    await page.getByRole("button", { name: "Add a comment…" }).click();
    const box = page.getByRole("textbox", { name: "Comment", exact: true });
    await box.fill(text);
    await forgetActions(page);
    await page.getByRole("button", { name: "Comment", exact: true }).click();
    await expect(alert(page, APP_UPDATED_MESSAGE)).toBeVisible();
    await expect(box).toContainText(text);
    await expectSamePage(page);

    await repair(page);
    await reload(page);
    await page.getByRole("button", { name: "Add a comment…" }).click();
    await box.fill(text);
    await page.getByRole("button", { name: "Comment", exact: true }).click();
    await expect(toast(page, "Comment posted")).toBeVisible();
  });

  test("a toast offers Reload too, and stays", async ({ page }) => {
    await forgetActions(page);
    await visible(page.getByRole("button", { name: "Upvote" })).click();
    await expect(toast(page, APP_UPDATED_MESSAGE)).toBeVisible();
    await page.waitForTimeout(7000); // longer than other errors stay
    await expect(toast(page, APP_UPDATED_MESSAGE)).toBeVisible();
    await reload(page);
  });

  test("a comment editor that can't load leaves the page alone, and loads on the next try", async ({ page }) => {
    await removeScripts(page, "");
    await page.getByRole("button", { name: "Add a comment…" }).click();
    await expect(alert(page, MISSING_SCRIPT_MESSAGE)).toBeVisible();
    await expect(page.getByRole("heading", { name: WELCOME_POST.title })).toBeVisible();
    await expectSamePage(page);

    await restoreScripts(page);
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Add a comment…" }).click();
    await expect(page.getByRole("textbox", { name: "Comment", exact: true })).toBeVisible();
    await expect(alert(page, MISSING_SCRIPT_MESSAGE)).toHaveCount(0);
    await expectSamePage(page);

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("button", { name: "Add a comment…" })).toBeVisible();
  });

  test("Reload helps when the comment editor can't load", async ({ page }) => {
    await removeScripts(page, "");
    await page.getByRole("button", { name: "Add a comment…" }).click();
    await expect(alert(page, MISSING_SCRIPT_MESSAGE)).toBeVisible();
    await restoreScripts(page);
    await reload(page);
    await page.getByRole("button", { name: "Add a comment…" }).click();
    await expect(page.getByRole("textbox", { name: "Comment", exact: true })).toBeVisible();
  });
});

test.describe("when the post editor can't load (#422)", () => {
  test.use(as("member"));

  test("the page keeps working, and opening the editor again loads it", async ({ page }) => {
    await open(page, "/");
    await removeScripts(page, EDITOR_CODE);
    const box = page.getByRole("button", { name: "What's on your mind?" });
    const title = page.getByRole("textbox", { name: "Post title" });
    await box.click();
    await expect(alert(page, MISSING_SCRIPT_MESSAGE)).toBeVisible();
    await expect(visible(page.getByRole("button", { name: "Reload" }))).toBeVisible();
    await expect(page.getByRole("button", { name: "Post", exact: true })).toBeDisabled();
    await expectSamePage(page);

    await restoreScripts(page);
    await page.getByRole("main").getByRole("button", { name: "Cancel" }).click();
    await box.click();
    await expect(title).toBeFocused();
    await expect(alert(page, MISSING_SCRIPT_MESSAGE)).toHaveCount(0);
    await expectSamePage(page);
  });
});

test("a password can be changed when the strength check can't load; the server still refuses a weak one", async ({ page }) => {
  await signedIn(page);
  await removeScripts(page, "iloveyou"); // only in the strength check's word list
  await open(page, "/settings/account");
  const card = page.locator("form").filter({ has: page.getByRole("button", { name: "Change password" }) });
  const submit = card.getByRole("button", { name: "Change password" });
  const fill = async (password: string) => {
    await card.getByLabel("Current password", { exact: true }).fill(E2E_PASSWORD);
    await card.getByLabel("New password", { exact: true }).fill(password);
    await card.getByLabel("Confirm new password", { exact: true }).fill(password);
  };

  await fill("short");
  await expect(card.getByText("The strength is checked when you continue.")).toBeVisible();
  await expect(submit).toBeDisabled();
  await fill("password123456");
  await submit.click();
  await expect(alert(page, "Password is too easy to guess.")).toBeVisible();

  // Typing tries again once the file can be reached.
  await restoreScripts(page);
  await fill(`${USERS.owner.name}-${randomUUID()}`);
  await expect(card.getByText("Time to crack", { exact: false })).toBeVisible();
  await submit.click();
  await expect(alert(page, "Password is too easy to guess.")).toHaveCount(0);
  await expect(card.getByLabel("New password", { exact: true })).toHaveValue("");
});
