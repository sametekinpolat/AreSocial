import type { Page } from "@playwright/test";
import { expect, logIn, loginTo, test } from "./fixtures";
import { E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, USERS } from "./data";
import { one, query, verificationTokenFor } from "./db";
import { createHash } from "node:crypto";

/** Every address this page opens or asks for from now on. */
function watchAddresses(page: Page) {
  const seen: string[] = [];
  page.on("request", (request) => void seen.push(request.url()));
  page.on("framenavigated", (frame) => void seen.push(frame.url()));
  return seen;
}

/** None of the addresses contains `text`, plain or encoded (#487). */
function expectNowhere(addresses: string[], text: string) {
  expect(addresses.length).toBeGreaterThan(0);
  const spellings = [text, encodeURIComponent(text), new URLSearchParams({ "": text }).toString().slice(1)];
  expect(addresses.filter((address) => spellings.some((spelling) => address.includes(spelling)))).toEqual([]);
}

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

  test("returns to the same page, query and # part after login (#402)", async ({ page }) => {
    await logIn(page, USERS.member.email, E2E_PASSWORD, loginTo("/search?q=ada&type=people#results"));
    await expect(page).toHaveURL("/search?q=ada&type=people#results");
  });

  test("goes home when the return address isn't a page of ours (#402)", async ({ page }) => {
    const unusual = loginTo("/\t/evil.example");
    await logIn(page, USERS.member.email, E2E_PASSWORD, unusual);
    await expect(page.getByRole("main").getByText(`Hey ${USERS.member.username}`)).toBeVisible();
    await expect(page).toHaveURL("/");
    // Already signed in, the route guard decides instead of the form.
    await page.goto(unusual);
    await expect(page).toHaveURL("/");
  });

  test("explains a provider sign-in whose email already has an account (#147)", async ({ page }) => {
    await page.goto("/login?error=SessionEnded");
    await expect(page.getByText("You had been signed out, so that didn't go through. Log in and try again.")).toBeVisible();
    await page.goto("/login?error=OAuthAccountNotLinked");
    await expect(page.getByText("An account with that email already exists.")).toBeVisible();
  });

  test("offers only the providers this deployment has keys for (#38)", async ({ page }) => {
    // The e2e server sets GitHub's keys and not Microsoft's.
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Continue with GitHub" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Microsoft/ })).toHaveCount(0);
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
    await expect(page).toHaveURL("/verify-email?signup=1");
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

  /** The confirm step of a sign-up link opened away from the browser that registered (#397). */
  async function confirmWithPassword(page: Page, username: string, password = E2E_PASSWORD) {
    await expect(page.getByText(`This link verifies the account u/${username}.`, { exact: false })).toBeVisible();
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Verify and log in" }).click();
  }

  test("opening the link on another device changes nothing until the password is entered (#397)", async ({ page, browser }) => {
    const username = `e2e_dev_${Date.now().toString(36)}`;
    const email = await register(page, username);
    const token = await verificationTokenFor(email);

    // Another browser (or a mail scanner) opens the link first: nothing is verified.
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(`/verify?token=${token}`);
    await expect(otherPage.getByRole("button", { name: "I didn't sign up" })).toBeVisible();
    await expect(otherPage.getByText(email)).toHaveCount(0);
    const verified = async () => (await one<{ emailVerified: Date | null }>(`SELECT "emailVerified" FROM "User" WHERE username = $1`, [username])).emailVerified;
    expect(await verified()).toBeNull();

    await confirmWithPassword(otherPage, username, "not-the-right-password");
    await expect(otherPage.getByText("That isn't this account's password.", { exact: false })).toBeVisible();
    expect(await verified()).toBeNull();

    await confirmWithPassword(otherPage, username);
    await expect(otherPage).toHaveURL(/\/$/);
    await expect(otherPage.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();
    expect(await verified()).not.toBeNull();
    await other.close();

    // The browser that registered still continues straight in.
    await page.goto(`/verify?token=${token}`);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();
  });

  test("someone who didn't sign up can cancel the sign-up from the link (#397)", async ({ page, browser }) => {
    const username = `e2e_ref_${Date.now().toString(36)}`;
    const email = await register(page, username);
    const token = await verificationTokenFor(email);

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(`/verify?token=${token}`);
    await otherPage.getByRole("button", { name: "I didn't sign up" }).click();
    await expect(otherPage.getByRole("heading", { name: "Sign-up cancelled" })).toBeVisible();
    await otherPage.goto(`/verify?token=${token}`);
    await expect(otherPage.getByRole("heading", { name: "That link didn't work" })).toBeVisible();
    await other.close();
    expect(await query(`SELECT 1 FROM "User" WHERE username = $1`, [username])).toHaveLength(0);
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

  test("the waiting page offers to log in when the email was verified on another device (#306)", async ({ page, browser }) => {
    const username = `e2e_away_${Date.now().toString(36)}`;
    const addresses = watchAddresses(page);
    const email = await register(page, username);

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(`/verify?token=${await verificationTokenFor(email)}`);
    await confirmWithPassword(otherPage, username);
    await expect(otherPage.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();
    await other.close();

    // Verified, but never signed in by itself: the email waits on the login form.
    await expect(page.getByRole("heading", { name: "Your email is verified" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Resend email" })).toHaveCount(0);
    await page.getByRole("link", { name: "Log in" }).click();
    await expect(page).toHaveURL("/login");
    await expect(page.getByLabel("Email or username")).toHaveValue(email);
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
    expectNowhere(addresses, email);

    // Used once: the tab doesn't offer it to the next person (#487).
    await page.reload();
    await expect(page.getByLabel("Email or username")).toBeFocused();
    await expect(page.getByLabel("Email or username")).toHaveValue("");
    // Signing in forgets the address that waited, too.
    await logIn(page, username);
    await expect(page.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();
    await page.goto("/verify-email");
    await expect(page.getByText("Log in to get a new link.", { exact: false })).toBeVisible();
  });

  test("the waiting page knows the address without it being in the page's address (#487)", async ({ page, context }) => {
    const username = `e2e_wait_${Date.now().toString(36)}`;
    const addresses = watchAddresses(page);
    const email = await register(page, username);
    const resend = page.getByRole("button", { name: "Resend email" });
    await expect(page.getByText(email)).toBeVisible();
    await page.reload();
    await expect(page.getByText(email)).toBeVisible();
    await expect(resend).toBeEnabled();

    // Another tab doesn't know it, also when an old link names one.
    const other = await context.newPage();
    for (const path of ["/verify-email", "/verify-email?email=someone%40e2e.test"]) {
      await other.goto(path);
      await expect(other.getByText("Log in to get a new link.", { exact: false })).toBeVisible();
      await expect(other.getByText("someone@e2e.test")).toHaveCount(0);
      await expect(other.getByRole("button", { name: "Resend email" })).toHaveCount(0);
    }

    // Logging in unverified brings it back there, by username and by email.
    const otherAddresses = watchAddresses(other);
    for (const identifier of [username, email]) {
      await logIn(other, identifier);
      await expect(other).toHaveURL("/verify-email");
      await expect(other.getByText(email)).toBeVisible();
      await expect(other.getByRole("button", { name: "Resend email" })).toBeEnabled();
    }
    expectNowhere([...addresses, ...otherAddresses], email);
  });

  test("the waiting page works when the browser blocks storage (#487)", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "sessionStorage", {
        get: () => {
          throw new DOMException("Blocked", "SecurityError");
        },
      });
    });
    const email = await register(page, `e2e_block_${Date.now().toString(36)}`);
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByRole("button", { name: "Resend email" })).toBeEnabled();
    await page.reload();
    await expect(page.getByText("Log in to get a new link.", { exact: false })).toBeVisible();
  });

  test("forms sent before the scripts load keep their fields out of the address (#487)", async ({ page, browser }) => {
    const username = `e2e_early_${Date.now().toString(36)}`;
    const email = await register(page, username);
    const token = await verificationTokenFor(email);

    const other = await browser.newContext();
    const early = await other.newPage();
    const addresses = watchAddresses(early);
    await early.route(/\/_next\/static\/.*\.js/, (route) => route.abort());
    /** Sends the form, and waits for the page the browser loads for it. */
    const submit = async (button: string) => {
      const sent = early.waitForRequest((request) => request.isNavigationRequest());
      await early.getByRole("button", { name: button }).click();
      expect((await sent).method()).toBe("POST");
      await early.waitForLoadState();
    };

    await early.goto("/login");
    await early.getByLabel("Email or username").fill(email);
    await early.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await submit("Log in");
    await expect(early.getByLabel("Email or username")).toBeVisible();

    await early.goto("/forgot-password");
    await early.getByLabel("Email").fill(email);
    await submit("Send reset link");
    await expect(early.getByLabel("Email")).toBeVisible();

    await early.goto(`/verify?token=${token}`);
    await early.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await submit("Verify and log in");
    await expect(early.getByLabel("Password", { exact: true })).toBeVisible();

    expectNowhere(addresses, email);
    expectNowhere(addresses, E2E_PASSWORD);
    await other.close();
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
    await expect(otherPage.getByText("Your old password no longer works.")).toBeVisible();
    await expect(otherPage.getByRole("link", { name: "Send a new link" })).toBeVisible();

    await page.goto("/settings/account");
    await expect(page).toHaveURL(/\/login/);
    // Used up.
    await otherPage.goto(`/security/not-me?token=${token}`);
    await expect(otherPage.getByRole("heading", { name: "That link didn't work" })).toBeVisible();
    await other.close();
  });
});
