import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { NETWORK_MESSAGE, UNEXPECTED_MESSAGE } from "@aresocial/shared/request-errors";
import { codeHash } from "@/lib/two-factor/crypto";
import { breakRequests, expectSamePage, mark, open, repair } from "./broken-requests";
import { E2E_PASSWORD, USERS } from "./data";
import { idOf, one, query, verificationTokenFor } from "./db";
import { as, expect, logIn, test, toast, visible } from "./fixtures";
import { newUser, signedIn } from "./new-user";

/**
 * #370, the forms: when a request fails, sign-in, onboarding, settings,
 * community, event and badge forms show an error and keep what was entered.
 */

const networkError = (scope: Page | Locator) => visible(scope.getByText(NETWORK_MESSAGE));
const home = (page: Page, username: string) => page.getByRole("main").getByText(`Hey ${username}`);

test.describe("signed out", () => {
  test("logging in keeps the name and password, and works once the connection is back", async ({ page }) => {
    await open(page, "/login");
    const identifier = page.getByLabel("Email or username");
    const password = page.getByLabel("Password", { exact: true });
    await identifier.fill(USERS.member.username);
    await password.fill(E2E_PASSWORD);

    for (const [how, message] of [
      ["offline", NETWORK_MESSAGE],
      ["bad gateway", UNEXPECTED_MESSAGE],
    ] as const) {
      await breakRequests(page, how);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(visible(page.getByText(message))).toBeVisible();
      await expect(identifier).toHaveValue(USERS.member.username);
      await expect(password).toHaveValue(E2E_PASSWORD);
      await repair(page);
    }
    await expectSamePage(page);

    await page.getByRole("button", { name: "Log in" }).click();
    await expect(home(page, USERS.member.username)).toBeVisible();
  });

  test("Continue with GitHub shows an error, then still goes to GitHub", async ({ page }) => {
    await page.route("https://github.com/**", (route) => route.fulfill({ status: 200, body: "mock GitHub" }));
    await open(page, "/login");
    await breakRequests(page);
    await page.getByRole("button", { name: "Continue with GitHub" }).click();
    await expect(networkError(page)).toBeVisible();
    await expectSamePage(page);

    await repair(page);
    await page.getByRole("button", { name: "Continue with GitHub" }).click();
    await page.waitForURL((url) => url.href.startsWith("https://github.com/login"));
  });

  test("a failed code keeps the code", async ({ page }) => {
    const user = await newUser({ twoFactorEnabledAt: new Date() });
    await query(`INSERT INTO "TwoFactorMethod" (id, "userId", type, "confirmedAt") VALUES ($1, $2, 'EMAIL', now())`, [randomUUID(), user.id]);
    await page.goto("/login");
    await logIn(page, user.username);
    await expect(page.getByText(/^We sent a code to /)).toBeVisible();
    await mark(page);
    await query(`UPDATE "VerificationToken" SET token = $2 WHERE identifier = $1`, [`2fa:${user.id}`, codeHash(user.id, "email", "246810")]);
    const code = page.getByLabel("Code from your email");
    await code.fill("246810");

    await breakRequests(page);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(code).toHaveValue("246810");
    await expectSamePage(page);

    await repair(page);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(home(page, user.username)).toBeVisible();
  });

  test("asking for a reset link keeps the email", async ({ page }) => {
    await open(page, "/forgot-password");
    await page.getByLabel("Email").fill(USERS.outsider.email);
    await breakRequests(page);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(USERS.outsider.email);
    await expectSamePage(page);
  });

  test("signing up works after failures, also of the username check; the emailed link too", async ({ page }) => {
    const username = `e2e_ff_${Date.now().toString(36)}`;
    const email = `${username}@e2e.test`;
    await open(page, "/register");
    await breakRequests(page);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByLabel("Confirm password").fill(E2E_PASSWORD);
    await page.getByRole("checkbox", { name: "I agree to the Terms of Service" }).check();
    await page.getByRole("checkbox", { name: "I have read the Privacy Policy" }).check();
    const create = page.getByRole("button", { name: "Create account" });
    await expect(page.getByLabel("Checking")).toHaveCount(0);
    await create.click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByLabel("Username")).toHaveValue(username);
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue(E2E_PASSWORD);
    await expect(page.getByRole("checkbox", { name: "I agree to the Terms of Service" })).toBeChecked();
    await expectSamePage(page);

    await repair(page);
    await create.click();
    await expect(page).toHaveURL("/verify-email?signup=1");

    // The link submits by itself. A failure says nothing about the link.
    await breakRequests(page);
    await page.goto(`/verify?token=${await verificationTokenFor(email)}`);
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByText("That link didn't work")).toHaveCount(0);
    await repair(page);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(home(page, username)).toBeVisible();
  });
});

test.describe("onboarding", () => {
  test("choosing a username survives a failed check, a failed save and a failed last step", async ({ page }) => {
    const user = await newUser({ mustChooseUsername: true });
    const newName = `ff_${Date.now().toString(36)}`;
    await logIn(page, user.email);
    await expect(page).toHaveURL(/\/onboarding\/username$/);
    await page.waitForLoadState("networkidle");
    await mark(page);

    await breakRequests(page);
    await page.getByLabel("Username").fill(newName);
    await expect(page.getByLabel("Checking")).toHaveCount(0);
    await page.getByRole("button", { name: "Save username" }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByLabel("Username")).toHaveValue(newName);
    await repair(page);

    // The name is saved, but the session can't be refreshed or ended.
    await page.route("**/api/auth/**", (route) => route.abort("internetdisconnected"));
    await page.getByRole("button", { name: "Save username" }).click();
    await expect(page.getByText(`Your new username is saved. ${NETWORK_MESSAGE}`)).toBeVisible();
    await expect(page.getByLabel("Username")).toBeDisabled();
    await expectSamePage(page);

    await page.unroute("**/api/auth/**");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(home(page, newName)).toBeVisible();
  });

  test("setting a password keeps it after a failure and finishes a saved one", async ({ page }) => {
    const user = await newUser({ mustSetPassword: true });
    const password = "Kumru-Lantern-48-Orbit!";
    await logIn(page, user.username);
    await expect(page).toHaveURL(/\/onboarding\/set-password$/);
    await page.waitForLoadState("networkidle");
    await mark(page);
    await page.getByLabel("New password").fill(password);
    await page.getByLabel("Confirm password").fill(password);

    await breakRequests(page);
    await page.getByRole("button", { name: "Save password" }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByLabel("New password")).toHaveValue(password);
    await repair(page);

    await page.route("**/api/auth/**", (route) => route.abort("internetdisconnected"));
    await page.getByRole("button", { name: "Save password" }).click();
    await expect(page.getByText(`Your new password is saved. ${NETWORK_MESSAGE}`)).toBeVisible();
    await expectSamePage(page);

    await page.unroute("**/api/auth/**");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(home(page, user.username)).toBeVisible();
  });
});

test.describe("settings", () => {
  test("the display name and a new email keep what was typed", async ({ page }) => {
    const user = await signedIn(page);
    await open(page, "/settings/profile");
    const name = page.getByRole("textbox", { name: "Display name (optional)" });
    await name.fill("Fay Retry");
    await breakRequests(page);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(name).toHaveValue("Fay Retry");
    await expectSamePage(page);
    await repair(page);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(toast(page, "Profile saved")).toBeVisible();
    expect((await one<{ name: string }>(`SELECT name FROM "User" WHERE id = $1`, [user.id])).name).toBe("Fay Retry");

    // This card refreshes the page after an answer, so a failure must not.
    await open(page, "/settings/account");
    const card = visible(page.locator("section").filter({ has: page.getByRole("heading", { name: "Contact email" }) }));
    const address = card.locator("#new-email");
    await address.fill("fay@example.org");
    await card.getByLabel("Your password").fill(E2E_PASSWORD);
    await breakRequests(page);
    await card.getByRole("button", { name: "Send link" }).click();
    await expect(networkError(card)).toBeVisible();
    await expect(address).toHaveValue("fay@example.org");
    await expect(card.getByLabel("Your password")).toHaveValue(E2E_PASSWORD);
    await page.waitForTimeout(500); // a refresh would have left the page by now
    await expectSamePage(page);

    const passwords = visible(page.locator("section").filter({ has: page.getByRole("heading", { name: "Password", exact: true }) }));
    const next = "Kumru-Lantern-49-Orbit!";
    await passwords.getByLabel("Current password").fill(E2E_PASSWORD);
    await passwords.getByLabel("New password", { exact: true }).fill(next);
    await passwords.getByLabel("Confirm new password").fill(next);
    await passwords.getByRole("button", { name: "Change password" }).click();
    await expect(networkError(passwords)).toBeVisible();
    await expect(passwords.getByLabel("New password", { exact: true })).toHaveValue(next);
    await expectSamePage(page);
  });

  test("privacy choices go back, and waiting for a data export doesn't leave the page offline", async ({ page, context }) => {
    const user = await signedIn(page);
    await query(`INSERT INTO "DataExport" (id, "userId", status) VALUES ($1, $2, 'PENDING')`, [randomUUID(), user.id]);
    await page.clock.install();
    await open(page, "/settings/privacy");
    const hidePosts = page.getByRole("switch", { name: /Hide my posts/ });
    const everyone = page.getByRole("radio", { name: /^Everyone/ });
    await expect(everyone).toHaveAttribute("aria-checked", "true");

    await breakRequests(page);
    await hidePosts.click();
    await expect(toast(page, NETWORK_MESSAGE).first()).toBeVisible();
    await expect(hidePosts).not.toBeChecked();
    await page.getByRole("radio", { name: /^People in my communities/ }).click();
    await expect(everyone).toHaveAttribute("aria-checked", "true");
    await expect(everyone).toBeEnabled();
    await repair(page);

    await expect(page.getByText("Preparing", { exact: true })).toBeVisible();
    const refresh = page.waitForRequest((request) => !!request.headers()["rsc"] && request.url().includes("/settings/privacy"));
    await page.clock.runFor(20_000);
    await refresh; // it does refresh while online
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    await page.clock.runFor(20_000);
    await page.waitForTimeout(500); // real time, for a navigation to show up
    await expectSamePage(page);
    await context.setOffline(false);
  });

  test("an emailed confirmation link can be tried again", async ({ page }) => {
    const user = await signedIn(page);
    const identifier = `email-change:${user.id}:fay.${user.username}@example.org`;
    await query(`INSERT INTO "VerificationToken" (identifier, token, expires) VALUES ($1, $1, now() + interval '1 hour')`, [identifier]);
    await open(page, `/confirm-email?token=${await verificationTokenFor(identifier)}`);
    await breakRequests(page);
    await page.getByRole("button", { name: "Confirm email" }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByText("That link didn't work")).toHaveCount(0);
    await expectSamePage(page);
    await repair(page);
    await page.getByRole("button", { name: "Confirm email" }).click();
    await expect(page.getByRole("heading", { name: "Email updated" })).toBeVisible();
  });

  test("starting two-factor authentication keeps the password", async ({ page }) => {
    await signedIn(page);
    await open(page, "/settings/account");
    await page.getByRole("main").locator("#two-factor").getByRole("button", { name: "Turn on" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Your password").fill(E2E_PASSWORD);
    await breakRequests(page);
    await sheet.getByRole("button", { name: "Continue" }).click();
    await expect(networkError(sheet)).toBeVisible();
    await expect(sheet.getByLabel("Your password")).toHaveValue(E2E_PASSWORD);
    await expectSamePage(page);
    await repair(page);
    await sheet.getByRole("button", { name: "Continue" }).click();
    await expect(sheet.getByLabel("6-digit code")).toBeVisible();
  });

  test("deleting the account and signing out show an error, then still redirect", async ({ page }) => {
    const user = await signedIn(page);
    await open(page, "/settings/account/delete");
    await page.getByLabel(/Type your username/).fill(user.username);
    await page.getByLabel("Your password").fill(E2E_PASSWORD);
    await breakRequests(page);
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByLabel(/Type your username/)).toHaveValue(user.username);
    await expectSamePage(page);
    await repair(page);
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.waitForURL(/\/login\?deletion=scheduled/);

    await logIn(page, user.username);
    await expect(page).toHaveURL(/\/account-deletion/);
    await page.waitForLoadState("networkidle");
    await mark(page);
    await breakRequests(page);
    await page.getByRole("button", { name: "Cancel deletion" }).click();
    await expect(networkError(page)).toBeVisible();
    await page.getByRole("main").getByRole("button", { name: "Sign out" }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel deletion" })).toBeEnabled();
    await expectSamePage(page);
    await repair(page);
    await page.getByRole("main").getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL(/\/login/);
  });
});

test.describe("communities", () => {
  test.use(as("owner"));

  async function makeClub() {
    const club = { id: randomUUID(), name: `ff_${randomUUID().slice(0, 8)}` };
    const ownerId = await idOf("User", "username", USERS.owner.username);
    await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
    await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [ownerId, club.id]);
    await query(`INSERT INTO "CommunityModerator" ("userId", "communityId", "canManagePosts") VALUES ($1, $2, true)`, [ownerId, club.id]);
    return club;
  }

  test("a new community keeps its name and description", async ({ page }) => {
    const name = `ff_${Date.now().toString(36)}`;
    await open(page, "/communities");
    await page.getByRole("button", { name: "New community" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Description").fill("Typed once");
    await breakRequests(page);
    await page.getByRole("button", { name: /create/i }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.getByLabel("Name")).toHaveValue(name);
    await expect(page.getByLabel("Description")).toHaveValue("Typed once");
    await expectSamePage(page);
    await repair(page);
    await page.getByRole("button", { name: /create/i }).click();
    await expect(page).toHaveURL(new RegExp(`/communities/${name}$`));
  });

  test("an event and an invite keep what was entered", async ({ page }) => {
    const club = await makeClub();
    await open(page, `/communities/${club.name}`);
    await visible(page.getByRole("button", { name: "Schedule", exact: true })).click();
    const title = visible(page.locator("#event-title"));
    await title.fill("Film night");
    const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    await visible(page.locator("#event-date")).fill(day);
    await visible(page.locator("#event-start")).fill("18:00");
    await visible(page.locator("#event-end")).fill("20:00");
    const invite = visible(page.getByLabel("Username to invite"));
    await invite.fill(USERS.outsider.username);

    await breakRequests(page);
    const schedule = visible(page.getByRole("button", { name: "Schedule event" }));
    await schedule.click();
    await expect(networkError(page.locator("form").filter({ has: title }))).toBeVisible();
    await expect(title).toHaveValue("Film night");
    await expect(visible(page.locator("#event-date"))).toHaveValue(day);
    await visible(page.getByRole("button", { name: "Invite", exact: true })).click();
    await expect(page.getByText(NETWORK_MESSAGE).filter({ visible: true })).toHaveCount(2);
    await expect(invite).toHaveValue(new RegExp(USERS.outsider.username));
    await expectSamePage(page);

    await repair(page);
    await schedule.click();
    await expect(page.locator("#event-title")).toHaveCount(0);
    expect(await query(`SELECT 1 FROM "Event" WHERE "communityId" = $1 AND title = 'Film night'`, [club.id])).toHaveLength(1);
  });

  test("rules and flairs keep their text, and a failed move goes back", async ({ page }) => {
    const club = await makeClub();
    for (const [i, title] of ["First rule", "Second rule"].entries()) {
      await query(`INSERT INTO "CommunityRule" (id, "communityId", title, "displayOrder") VALUES ($1, $2, $3, $4)`, [randomUUID(), club.id, title, i]);
    }
    await open(page, `/communities/${club.name}/settings`);
    const rules = page.getByRole("listitem").filter({ hasText: /(First|Second) rule/ });
    await breakRequests(page);

    await page.locator("#rule-title").fill("Be kind");
    await page.getByRole("button", { name: "Add rule" }).click();
    await expect(networkError(page)).toBeVisible();
    await expect(page.locator("#rule-title")).toHaveValue("Be kind");

    await rules.first().getByRole("button", { name: /down/ }).click();
    await expect(rules.first().getByRole("button", { name: /down/ })).toBeEnabled();
    await expect(rules.first()).toContainText("First rule");
    // The form keeps its own message; the move's is next to the list (#381).
    await expect(page.getByText(NETWORK_MESSAGE)).toHaveCount(2);

    await page.locator("#new-flair-name").fill("Question");
    await page.getByRole("button", { name: "Add flair" }).click();
    await expect(page.getByText(NETWORK_MESSAGE)).toHaveCount(3);
    await expect(page.locator("#new-flair-name")).toHaveValue("Question");
    await expectSamePage(page);

    await repair(page);
    await page.getByRole("button", { name: "Add rule" }).click();
    await expect(page.locator("#rule-title")).toHaveValue("");
    await page.getByRole("button", { name: "Add flair" }).click();
    await expect(page.locator("#new-flair-name")).toHaveValue("");
    expect(await query(`SELECT 1 FROM "PostFlair" WHERE "communityId" = $1 AND name = 'Question'`, [club.id])).toHaveLength(1);
  });

  test("an edited rule keeps its text, and saves once the connection is back (#677)", async ({ page }) => {
    const club = await makeClub();
    await query(`INSERT INTO "CommunityRule" (id, "communityId", title) VALUES ($1, $2, 'Be knid')`, [randomUUID(), club.id]);
    await open(page, `/communities/${club.name}/settings`);
    await page.getByRole("button", { name: 'Edit "Be knid"' }).click();
    const rule = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: "Save rule" }) });
    await rule.getByLabel("Title").fill("Be kind");
    await rule.getByLabel("Description").fill("To everyone.");

    await breakRequests(page);
    await rule.getByRole("button", { name: "Save rule" }).click();
    await expect(networkError(rule)).toBeVisible();
    await expect(rule.getByLabel("Title")).toHaveValue("Be kind");
    await expect(rule.getByLabel("Description")).toHaveValue("To everyone.");
    await expectSamePage(page);

    await repair(page);
    await rule.getByRole("button", { name: "Save rule" }).click();
    await expect(page.getByRole("button", { name: 'Edit "Be kind"' })).toBeFocused();
    expect(await query(`SELECT 1 FROM "CommunityRule" WHERE "communityId" = $1 AND title = 'Be kind' AND description = 'To everyone.'`, [club.id])).toHaveLength(1);
  });

  test("loading more communities keeps the loaded ones", async ({ page }) => {
    const prefix = `ffmore_${Date.now().toString(36)}`;
    const ownerId = await idOf("User", "username", USERS.owner.username);
    await query(
      `INSERT INTO "Community" (id, name, "ownerId") SELECT gen_random_uuid(), $1 || '_' || n, $2 FROM generate_series(1, 65) n`,
      [prefix, ownerId]
    );
    try {
      await open(page, "/communities");
      const cards = page.getByRole("main").getByRole("link", { name: new RegExp(prefix) });
      const before = await cards.count();
      expect(before).toBeGreaterThan(0);
      await breakRequests(page);
      await page.getByRole("button", { name: "Load more" }).click();
      await expect(networkError(page)).toBeVisible();
      expect(await cards.count()).toBe(before);
      await expectSamePage(page);
      await repair(page);
      await page.getByRole("button", { name: "Load more" }).click();
      await expect.poll(() => cards.count()).toBeGreaterThan(before);
      await expect(page.getByText(NETWORK_MESSAGE)).toHaveCount(0);
    } finally {
      await query(`DELETE FROM "Community" WHERE name LIKE $1 || '%'`, [prefix]);
    }
  });
});

test.describe("badges", () => {
  test.use(as("admin"));

  test("a new badge keeps its text, and a failed user search says so", async ({ page }) => {
    const name = `Tester ${Date.now().toString(36)}`;
    await open(page, "/moderation/badges");
    await breakRequests(page);
    await page.getByRole("button", { name: "New badge" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("textbox", { name: "Name" }).fill(name);
    await sheet.getByLabel("Description").fill("Tests things.");
    await sheet.getByRole("button", { name: "Create badge" }).click();
    await expect(networkError(sheet)).toBeVisible();
    await expect(sheet.getByRole("textbox", { name: "Name" })).toHaveValue(name);
    await expectSamePage(page);
    await repair(page);
    await sheet.getByRole("button", { name: "Create badge" }).click();
    await expect(page.getByRole("listitem", { name })).toBeVisible();

    await breakRequests(page);
    await page.getByRole("button", { name: "Assign", exact: true }).click();
    await sheet.getByLabel("Username").fill("e2e_mem");
    await expect(networkError(sheet)).toBeVisible();
    await repair(page);
    await sheet.getByLabel("Username").fill("e2e_memb");
    await expect(sheet.getByRole("button", { name: `u/${USERS.member.username}` })).toBeVisible();
    await expect(sheet.getByText(NETWORK_MESSAGE)).toHaveCount(0);
    await query(`DELETE FROM "Badge" WHERE name = $1`, [name]);
    await expectSamePage(page);
  });
});
