import type { Browser, Page } from "@playwright/test";
import { expect, logIn, test, toast, visible } from "./fixtures";
import { USERS } from "./data";
import { idOf, query } from "./db";

/**
 * #303: a session ended elsewhere (password changed in the app, signed out
 * from Settings → Devices) switches the open page to signed-out with one
 * message, without a reload.
 */

const PASSWORD_CHANGED = "You've been signed out because your password was changed. Log in again to continue.";
const ELSEWHERE = "This device was signed out from another device. Log in again to continue.";

/** A fresh browser signed in as the outsider, with a user agent no other test uses. */
async function signedInBrowser(browser: Browser, baseURL: string | undefined, agent: string) {
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, userAgent: agent });
  const page = await context.newPage();
  await logIn(page, USERS.outsider.username);
  await expect(page).not.toHaveURL(/\/login/);
  return { context, page };
}

/** Ends this browser's session the way a password change or Devices does. */
async function endSession(agent: string, reason: "PASSWORD_CHANGED" | "REVOKED") {
  const userId = await idOf("User", "username", USERS.outsider.username);
  const rows = await query<{ id: string }>(
    `UPDATE "WebSession" SET "revokedAt" = now(), "revokedReason" = $3::"SessionEnd"
     WHERE "userId" = $1 AND "userAgent" = $2 AND "revokedAt" IS NULL RETURNING id`,
    [userId, agent, reason]
  );
  expect(rows).toHaveLength(1);
}

async function expectSignedOut(page: Page, message: string) {
  await expect(toast(page, message)).toBeVisible();
  await expect(visible(page.getByRole("link", { name: "Log in" }))).toBeVisible();
}

test.describe("a session ended elsewhere (#303)", () => {
  test("a failed action switches the page to signed-out, saying the password changed", async ({ browser, baseURL }) => {
    const agent = "Mozilla/5.0 (e2e-303-action) Gecko/20100101 Firefox/133.0";
    const { context, page } = await signedInBrowser(browser, baseURL, agent);
    await page.goto("/settings/profile");
    // Typed first: any request after the session ends may be the one that
    // notices it, and then the signed-out page has no form to fill.
    await page.getByRole("textbox", { name: "Display name (optional)" }).fill("Oscar Ended");
    await endSession(agent, "PASSWORD_CHANGED");

    await page.getByRole("button", { name: "Save", exact: true }).click();
    // Settings need a session: signed out, the page refreshes into the log-in
    // page, which has no shell and so no "Log in" link to look for (#330).
    await expect(toast(page, PASSWORD_CHANGED)).toBeVisible();
    await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fsettings%2Fprofile/);
    await context.close();
  });

  test("focusing the tab notices it without a click, and tells the other tabs", async ({ browser, baseURL }) => {
    const agent = "Mozilla/5.0 (e2e-303-focus) Gecko/20100101 Firefox/133.0";
    const { context, page } = await signedInBrowser(browser, baseURL, agent);
    await page.goto("/");
    const second = await context.newPage();
    await second.goto("/");
    await expect(visible(second.getByRole("link", { name: "Log in" }))).toHaveCount(0);
    await endSession(agent, "REVOKED");

    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expectSignedOut(page, ELSEWHERE);
    await expectSignedOut(second, ELSEWHERE);
    await context.close();
  });

  test("a session that is still valid stays signed in on focus", async ({ browser, baseURL }) => {
    const agent = "Mozilla/5.0 (e2e-303-valid) Gecko/20100101 Firefox/133.0";
    const { context, page } = await signedInBrowser(browser, baseURL, agent);
    await page.goto("/");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.waitForTimeout(1_000);
    await expect(page.getByText("You've been signed out", { exact: false })).toHaveCount(0);
    await expect(visible(page.getByRole("link", { name: "Log in" }))).toHaveCount(0);
    await context.close();
  });
});
