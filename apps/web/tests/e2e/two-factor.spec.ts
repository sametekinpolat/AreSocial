import { randomBytes } from "node:crypto";
import type { Page } from "@playwright/test";
import { codeHash, hashToken } from "@/lib/two-factor/crypto";
import { totpCode, totpStep } from "@/lib/two-factor/totp";
import {
  COMMUNITY,
  E2E_PASSWORD,
  MODERATOR_WITHOUT_2FA,
  TWO_FACTOR_EMAIL,
  TWO_FACTOR_LOCKED_OUT,
  TWO_FACTOR_NEW,
  TWO_FACTOR_RECOVERY,
  TWO_FACTOR_RECOVERY_CODES,
} from "./data";
import { idOf, one, query } from "./db";
import { as, expect, logIn, loginTo, test, toast } from "./fixtures";

/** Two-factor authentication on the web (#349): turning it on, each way to sign in, and the moderator prompt. */

const userId = (username: string) => idOf("User", "username", username);
/** `ahead` picks the next step's code, which is accepted too: a used code never works twice. */
const appCode = (secret: string, ahead = 0) => totpCode(secret, totpStep(Date.now()) + ahead);
const homeOf = (page: Page, username: string) => page.getByRole("main").getByText(`Hey ${username}`);
const codeStep = (page: Page) => page.getByRole("heading", { name: "Two-factor authentication" });

/**
 * Ends the session in this browser and keeps the remembered-device cookie, like logging out.
 * The session itself stays valid, so a refetch still in flight would write its cookie back and
 * /login would redirect home: leaving the page first cancels it.
 */
async function signOut(page: Page) {
  await page.goto("about:blank");
  await page.context().clearCookies({ name: /session-token/ });
}

/** The database keeps only a hash of an emailed code, so this swaps in the hash of a known one. */
async function emailedCode(username: string) {
  const id = await userId(username);
  const code = "246810";
  const rows = await query(`UPDATE "VerificationToken" SET token = $2 WHERE identifier = $1 RETURNING identifier`, [
    `2fa:${id}`,
    codeHash(id, "email", code),
  ]);
  expect(rows).toHaveLength(1);
  return code;
}

test.describe("two-factor authentication (#349)", () => {
  test("turns on the authenticator app, then signs in with its code", async ({ page }) => {
    const { username } = TWO_FACTOR_NEW;
    await logIn(page, username);
    await expect(homeOf(page, username)).toBeVisible();
    await page.goto("/settings/account");
    const card = page.getByRole("main").locator("#two-factor");
    await card.getByRole("button", { name: "Turn on" }).click();

    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Your password").fill("not-the-right-password");
    await sheet.getByRole("button", { name: "Continue" }).click();
    await expect(sheet.getByText("Your password is incorrect.")).toBeVisible();
    await sheet.getByLabel("Your password").fill(E2E_PASSWORD);
    await sheet.getByRole("button", { name: "Continue" }).click();

    const qr = sheet.getByRole("img", { name: "QR code for your authenticator app" });
    await expect(qr).toBeVisible();
    // Drawn on our server and loaded: a blocked or broken image has no size.
    expect(await qr.evaluate((img: HTMLImageElement) => img.src.startsWith("data:image/svg+xml") && img.naturalWidth > 0)).toBe(true);
    const secret = (await sheet.getByTestId("totp-secret").innerText()).replace(/\s/g, "");
    await sheet.getByLabel("6-digit code").fill(appCode(secret));
    await sheet.getByRole("button", { name: "Turn on" }).click();

    await expect(toast(page, "Two-factor authentication is on. Other devices were signed out.")).toBeVisible();
    await expect(sheet.getByRole("list", { name: "Recovery codes" }).getByRole("listitem")).toHaveCount(10);
    // They can't be shown again, so Escape doesn't lose them.
    await page.keyboard.press("Escape");
    await expect(sheet.getByRole("button", { name: "Done" })).toBeDisabled();
    const download = page.waitForEvent("download");
    await sheet.getByRole("button", { name: "Download" }).click();
    expect((await download).suggestedFilename()).toBe("aresocial-recovery-codes.txt");
    await sheet.getByLabel("I've saved them").check();
    await sheet.getByRole("button", { name: "Done" }).click();

    // This browser stays signed in.
    await expect(card.getByText("10 left")).toBeVisible();
    await page.reload();
    await expect(card.getByText("On", { exact: true })).toBeVisible();

    await signOut(page);
    await logIn(page, username, E2E_PASSWORD, loginTo("/settings/account#two-factor"));
    await expect(codeStep(page)).toBeVisible();
    await expect(page.getByLabel("Remember this device for 30 days")).not.toBeChecked();
    // Only the authenticator is set up, so there is no code to email.
    await expect(page.getByRole("button", { name: "Email me a code" })).toHaveCount(0);
    await page.getByLabel("Authenticator code").fill("000000");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(page.getByText("That code isn't right. Check it and try again.")).toBeVisible();
    await page.getByLabel("Authenticator code").fill(appCode(secret, 1));
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    // The code step keeps the return address (#402).
    await expect(page).toHaveURL("/settings/account#two-factor");
  });

  test("signs in with an emailed code, and an expired sign-in goes back to the password", async ({ page }) => {
    const { username } = TWO_FACTOR_EMAIL;
    // Not a page of ours, so it ends on the home page (#402).
    await logIn(page, username, E2E_PASSWORD, loginTo("/\t/evil.example"));
    // Email codes are its only method, so the first code is sent at once.
    await expect(page.getByText(/^We sent a code to /)).toBeVisible();
    await query(`UPDATE "TwoFactorChallenge" SET "expiresAt" = now() - interval '1 minute' WHERE "userId" = $1`, [await userId(username)]);
    await page.getByLabel("Code from your email").fill(await emailedCode(username));
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(page.getByText("This sign-in has expired. Enter your password again.")).toBeVisible();
    await expect(page.getByLabel("Email or username")).toHaveValue(username);

    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText(/^We sent a code to /)).toBeVisible();
    await page.getByLabel("Code from your email").fill(await emailedCode(username));
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(homeOf(page, username)).toBeVisible();
  });

  test("signs in with a recovery code, remembers the device, and forgets it from Settings", async ({ page }) => {
    const { username } = TWO_FACTOR_RECOVERY;
    await logIn(page, username);
    await expect(codeStep(page)).toBeVisible();
    await page.getByRole("button", { name: "Lost access?" }).click();
    await expect(page.getByText(/you got 10 recovery codes/)).toBeVisible();
    await page.getByRole("button", { name: "Use a recovery code" }).click();
    await page.getByLabel("Recovery code", { exact: true }).fill(TWO_FACTOR_RECOVERY_CODES[0]);
    await page.getByLabel("Remember this device for 30 days").check();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(homeOf(page, username)).toBeVisible();

    // The password is enough here now.
    await signOut(page);
    await logIn(page, username);
    await expect(homeOf(page, username)).toBeVisible();

    await page.goto("/settings/account#devices");
    const devices = page.getByRole("region", { name: "Remembered devices" });
    await expect(devices.getByText("This device")).toBeVisible();
    await devices.getByRole("button", { name: /^Forget / }).click();
    await devices.getByRole("button", { name: /^Tap again to forget / }).click();
    await expect(toast(page, "Device forgotten. It will be asked for a code next time.")).toBeVisible();
    await expect(devices).toHaveCount(0);

    // A reset the owner didn't ask for shows here too, with a way to stop it.
    const card = page.getByRole("main").locator("#two-factor");
    await query(`UPDATE "User" SET "twoFactorResetAt" = now() + interval '2 days' WHERE username = $1`, [username]);
    await page.reload();
    await expect(card.getByText(/The AreSocial team was asked to turn this off/)).toBeVisible();
    await card.getByRole("button", { name: "Cancel the reset" }).click();
    await expect(toast(page, "Reset cancelled. Your two-factor authentication stays on.")).toBeVisible();
    await expect(card.getByRole("button", { name: "Cancel the reset" })).toHaveCount(0);

    // Turning it off needs the password and a code.
    await card.getByRole("button", { name: "Turn off" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Your password").fill(E2E_PASSWORD);
    await sheet.getByRole("button", { name: "Use a recovery code" }).click();
    await sheet.getByLabel("Recovery code", { exact: true }).fill(TWO_FACTOR_RECOVERY_CODES[1]);
    await sheet.getByRole("button", { name: "Turn off" }).click();
    await expect(toast(page, "Two-factor authentication is off. Other devices were signed out.")).toBeVisible();
    await expect(card.getByRole("button", { name: "Turn on" })).toBeVisible();
    const { on } = await one<{ on: boolean }>(`SELECT "twoFactorEnabledAt" IS NOT NULL AS on FROM "User" WHERE username = $1`, [username]);
    expect(on).toBe(false);
  });

  test("a global moderator without an authenticator app gets the set-up prompt, not the tools", async ({ page }) => {
    await logIn(page, MODERATOR_WITHOUT_2FA.username);
    await expect(homeOf(page, MODERATOR_WITHOUT_2FA.username)).toBeVisible();
    for (const path of ["/moderation", "/moderation/badges", "/moderation/evidence", "/moderation/uploads", "/moderation/accounts"]) {
      await page.goto(path);
      await expect(page.getByText("Set up two-factor authentication")).toBeVisible();
    }
    await page.getByRole("link", { name: "Set it up" }).click();
    await expect(page).toHaveURL(/\/settings\/account#two-factor$/);
    await expect(page.getByText(/Global moderators need an authenticator app/)).toBeVisible();
  });
});

test.describe("resetting someone's two-factor authentication (#349)", () => {
  test.use(as("admin"));

  test("waits 72 hours, and the emailed link cancels it signed out", async ({ page, browser, baseURL }) => {
    const { username } = TWO_FACTOR_LOCKED_OUT;
    // Counted in the database, whose timestamps are UTC whatever this machine's time zone.
    const hoursLeft = () =>
      one<{ hours: number | null }>(
        `SELECT extract(epoch FROM "twoFactorResetAt" - (now() AT TIME ZONE 'UTC'))::float / 3600 AS hours FROM "User" WHERE username = $1`,
        [username]
      ).then((row) => row.hours);
    const request = async () => {
      await page.getByLabel("How did you check who they are?").fill("Student ID at the desk");
      await page.getByRole("button", { name: "Reset two-factor authentication" }).click();
      await page.getByRole("button", { name: "Tap again: resets in 72 hours" }).click();
      await expect(page.getByText(/^It will be reset on /)).toBeVisible();
    };

    await page.goto("/moderation");
    await page.getByRole("link", { name: "Accounts" }).click();
    await page.getByLabel("Username").fill("nobody_has_this_name");
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await expect(page.getByText("No account called u/nobody_has_this_name.")).toBeVisible();
    await page.getByLabel("Username").fill(username);
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await request();
    expect(await hoursLeft()).toBeGreaterThan(71);

    // The email holds the token; the database only its hash, so this swaps in a known one.
    const token = randomBytes(32).toString("base64url");
    await query(`UPDATE "User" SET "twoFactorResetCancelHash" = $2 WHERE username = $1`, [username, hashToken(token)]);
    const guest = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
    const email = await guest.newPage();
    await email.goto(`/security/two-factor-reset?token=${token}`);
    await expect(email.getByRole("heading", { name: "Didn't ask for this?" })).toBeVisible();
    expect(await hoursLeft()).not.toBeNull();
    await email.getByRole("button", { name: "Cancel the reset" }).click();
    await expect(email.getByText("Reset cancelled. Your two-factor authentication stays on.")).toBeVisible();
    expect(await hoursLeft()).toBeNull();
    await email.goto(`/security/two-factor-reset?token=${token}`);
    await expect(email.getByRole("heading", { name: "That link didn't work" })).toBeVisible();
    await guest.close();

    // A moderator can stop one as well.
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await request();
    await page.getByRole("button", { name: "Cancel the reset" }).click();
    await page.getByRole("button", { name: "Tap again to cancel the reset" }).click();
    await expect(toast(page, "Reset cancelled.")).toBeVisible();
    await expect(page.getByLabel("How did you check who they are?")).toBeVisible();
    expect(await hoursLeft()).toBeNull();
  });
});

test.describe("Protect your account (#349)", () => {
  test.use(as("owner"));

  test("is shown to a community's moderators until they dismiss it", async ({ page }) => {
    const prompt = page.getByRole("main").getByRole("heading", { name: "Protect your account" });
    await page.goto(`/communities/${COMMUNITY.name}/moderation`);
    await expect(prompt).toBeVisible();
    await page.goto("/");
    await expect(prompt).toBeVisible();
    await page.getByRole("button", { name: "Not now" }).click();
    await expect(prompt).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Your feed" })).toBeVisible();
    await expect(prompt).toHaveCount(0);
  });
});
