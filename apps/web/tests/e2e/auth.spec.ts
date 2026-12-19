import type { Page } from "@playwright/test";
import { expect, logIn, test, visible } from "./fixtures";
import { E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, USERS } from "./data";
import { query, verificationTokenFor } from "./db";
import { createHash } from "node:crypto";

test.describe("authentication", () => {
  test("sends guests from protected pages to login and back again", async ({ page }) => {
    await page.goto("/settings/profile");
    await expect(page).toHaveURL(/\/login\?callbackUrl=/);

    await page.getByLabel("Email or username").fill(USERS.member.email);
    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page).toHaveURL(/\/settings\/profile$/);
    await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  });

  for (const [label, path, landing] of [
    ["Notifications", "/notifications", /\/notifications$/],
    ["Profile", "/profile", new RegExp(`/u/${USERS.member.username}$`)],
  ] as const) {
    test(`a guest who clicks ${label} in the sidebar comes back to it after logging in (#148)`, async ({ page }) => {
      await page.goto("/");
      await visible(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: label })).click();
      await expect(page).toHaveURL(`/login?callbackUrl=${encodeURIComponent(path)}`);

      await page.getByLabel("Email or username").fill(USERS.member.email);
      await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(page).toHaveURL(landing);
    });
  }

  test("explains a provider sign-in whose email already has an account (#147)", async ({ page }) => {
    await page.goto("/login?error=OAuthAccountNotLinked");
    await expect(page.getByText("An account with that email already exists.")).toBeVisible();
  });

  test("rejects a wrong password", async ({ page }) => {
    await logIn(page, USERS.member.username, "not-the-right-password");
    await expect(page.getByText("Invalid credentials")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("a provisioned account sets its password and lands on the feed (#134)", async ({ page }) => {
    const newPassword = "Kumru-Lantern-47-Orbit!";

    await logIn(page, PROVISIONED.username);
    await expect(page).toHaveURL(/\/onboarding\/set-password$/);

    await page.getByLabel("New password").fill(newPassword);
    await page.getByLabel("Confirm password").fill(newPassword);
    await page.getByRole("button", { name: "Save password" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("main").getByText(`Hey ${PROVISIONED.username}`)).toBeVisible();
  });

  test("signs in by username whatever its case (#140)", async ({ page }) => {
    await logIn(page, USERS.member.username.toUpperCase());
    await expect(page.getByRole("main").getByText(`Hey ${USERS.member.username}`)).toBeVisible();
  });

  test("refuses a username that breaks the rules and never calls it available (#140)", async ({ page }) => {
    await page.goto("/register");
    const username = page.getByLabel("Username");

    // Capitals are lowercased as they are typed.
    await username.fill("Explorer One!");
    await expect(username).toHaveValue("explorer one!");
    await expect(page.getByText("Use only letters, numbers and underscores.")).toBeVisible();
    await expect(page.getByText(/is yours if you want it/)).toHaveCount(0);

    await username.fill("admin");
    await expect(page.getByText("That username is reserved.")).toBeVisible();

    await page.getByLabel("Email", { exact: true }).fill("rules@e2e.test");
    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByLabel("Confirm password").fill(E2E_PASSWORD);
    await expect(page.getByRole("button", { name: "Create account" })).toBeDisabled();
  });

  test("checks the email as it's typed, and offers only email sign-up (#274)", async ({ page }) => {
    await page.goto("/register");
    const email = page.getByLabel("Email", { exact: true });
    const create = page.getByRole("button", { name: "Create account" });
    await page.getByLabel("Username").fill(`e2e_live_${Date.now().toString(36)}`);
    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByLabel("Confirm password").fill(E2E_PASSWORD);
    // Providers never create accounts, so the page offers none.
    await expect(page.getByRole("button", { name: /GitHub/ })).toHaveCount(0);

    await email.fill("student@e2e.test");
    await expect(page.getByText("University email", { exact: true })).toBeVisible();
    await expect(page.getByText("Staff address: you can verify your staff title later.")).toHaveCount(0);

    await email.fill("teacher@staff.e2e.test");
    await expect(page.getByText("Staff address: you can verify your staff title later.")).toBeVisible();

    // Anyone else is warned, not blocked: invited addresses can still sign up.
    await email.fill("someone@example.org");
    await expect(page.getByText("Not a university email. Only invited addresses can sign up with it.")).toBeVisible();
    await expect(create).toBeEnabled();

    // A typo gets a fix; a malformed address can't be sent.
    await email.fill("studente2e.test");
    await expect(create).toBeDisabled();
    await page.getByRole("button", { name: "Did you mean student@e2e.test?" }).click();
    await expect(email).toHaveValue("student@e2e.test");
    await expect(create).toBeEnabled();
  });

  test("an account with an old invalid username must choose a new one (#140)", async ({ page }) => {
    const newName = `explorer_${Date.now().toString(36)}`;

    await page.goto("/login");
    await page.getByLabel("Email or username").fill(RENAME_REQUIRED.email);
    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/onboarding\/username$/);

    // Every other page sends the account back here until it has a new name.
    await page.goto("/settings/profile");
    await expect(page).toHaveURL(/\/onboarding\/username$/);

    await page.getByLabel("Username").fill(newName);
    await expect(page.getByText(`u/${newName} is yours if you want it.`)).toBeVisible();
    await page.getByRole("button", { name: "Save username" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("main").getByText(`Hey ${newName}`)).toBeVisible();
  });

  /** Fills in and sends the sign-up form; returns the new account's email. */
  async function register(page: Page, username: string) {
    const email = `${username}@e2e.test`;
    await page.goto("/register");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByLabel("Confirm password").fill(E2E_PASSWORD);
    // The policy boxes are required (#308): sending without them says why and stays.
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("You need to agree to the Terms of Service to create an account.")).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
    await page.getByRole("checkbox", { name: "I agree to the Terms of Service" }).check();
    await page.getByRole("checkbox", { name: "I have read the Privacy Policy" }).check();
    await expect(page.getByRole("checkbox", { name: "Email me about AreSocial updates" })).not.toBeChecked();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/verify-email\?email=/);
    return email;
  }

  test("registers, then the link in the same browser verifies and signs in (#155)", async ({ page }) => {
    const username = `e2e_new_${Date.now().toString(36)}`;
    const email = await register(page, username);

    // Unverified accounts can't sign in yet.
    await logIn(page, username);
    await expect(page).toHaveURL(/\/verify-email/);

    await page.goto(`/verify?token=${await verificationTokenFor(email)}`);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();
  });

  test("the link on another device only verifies; a scanner's visit doesn't spend it (#155)", async ({ page, browser }) => {
    const username = `e2e_dev_${Date.now().toString(36)}`;
    const email = await register(page, username);
    const token = await verificationTokenFor(email);

    // Another browser (or a mail scanner) opens the link first: verified, not signed in.
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(`/verify?token=${token}`);
    await expect(otherPage.getByText("Your email is confirmed. Log in to get started.")).toBeVisible();
    await otherPage.goto(`/verify?token=${token}`);
    await expect(otherPage.getByText("Your email was already confirmed.", { exact: false })).toBeVisible();
    await otherPage.goto("/settings/profile");
    await expect(otherPage).toHaveURL(/\/login/);
    await other.close();

    // The browser that registered still continues straight in.
    await page.goto(`/verify?token=${token}`);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();
  });

  test("the waiting tab moves on by itself when the link signs in from another tab (#306)", async ({ page, context }) => {
    const username = `e2e_tabs_${Date.now().toString(36)}`;
    const email = await register(page, username);
    await expect(page.getByText("This page moves on by itself.", { exact: false })).toBeVisible();

    // The link opened in a new tab of the same browser signs in there.
    const linkTab = await context.newPage();
    await linkTab.goto(`/verify?token=${await verificationTokenFor(email)}`);
    await expect(linkTab.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();

    // The first tab hears it and follows, without a reload.
    await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
    await expect(page.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();
  });

  test("the waiting page offers to log in when the link was opened on another device (#306)", async ({ page, browser }) => {
    const username = `e2e_away_${Date.now().toString(36)}`;
    const email = await register(page, username);

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(`/verify?token=${await verificationTokenFor(email)}`);
    await expect(otherPage.getByText("Your email is confirmed. Log in to get started.")).toBeVisible();
    await other.close();

    // Verified, but never signed in by itself: the email waits on the login form.
    await expect(page.getByRole("heading", { name: "Your email is verified" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Resend email" })).toHaveCount(0);
    await page.getByRole("link", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/login\?email=/);
    await expect(page.getByLabel("Email or username")).toHaveValue(email);
  });

  test("\"This wasn't me\" signs the account out everywhere from a signed-out browser (#266)", async ({ page, browser, baseURL }) => {
    const username = `e2e_notme_${Date.now().toString(36)}`;
    const email = await register(page, username);
    await page.goto(`/verify?token=${await verificationTokenFor(email)}`);
    await expect(page.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();

    // The emailed link's token isn't readable here, so give this session a known one.
    const token = `e2e-not-me-${Date.now().toString(36)}-0123456789abcdef`;
    await query(
      `UPDATE "WebSession" SET "notMeTokenHash" = $1, "notMeExpiresAt" = now() + interval '14 days'
       WHERE "userId" = (SELECT id FROM "User" WHERE username = $2)`,
      [createHash("sha256").update(token).digest("hex"), username]
    );

    // Opened in another, signed-out browser: the page alone changes nothing.
    const other = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
    const otherPage = await other.newPage();
    await otherPage.goto(`/security/not-me?token=${token}`);
    await expect(otherPage.getByRole("heading", { name: "Wasn't you?" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();

    await otherPage.getByRole("button", { name: "Sign out everywhere" }).click();
    await expect(otherPage.getByText("Every session on your account is signed out, on the web and in the app.")).toBeVisible();

    await page.goto("/settings/account");
    await expect(page).toHaveURL(/\/login/);
    // Used up.
    await otherPage.goto(`/security/not-me?token=${token}`);
    await expect(otherPage.getByRole("heading", { name: "That link didn't work" })).toBeVisible();
    await other.close();
  });
});
