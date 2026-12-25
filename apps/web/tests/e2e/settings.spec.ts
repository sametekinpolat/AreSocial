import { as, expect, logIn, test, toast, visible } from "./fixtures";
import { E2E_PASSWORD, USERS } from "./data";
import { idOf, query, verificationTokenFor } from "./db";

test.describe("settings", () => {
  test.use(as("outsider"));

  test("changes the display name, shown on the profile", async ({ page }) => {
    const name = `Oscar ${Date.now().toString(36)}`;

    await page.goto("/settings/profile");
    const field = page.getByRole("textbox", { name: "Display name (optional)" });
    await field.fill(name);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(toast(page, "Profile saved")).toBeVisible();

    await page.reload();
    await expect(field).toHaveValue(name);
    await page.goto(`/u/${USERS.outsider.username}`);
    await expect(page.getByRole("main")).toContainText(name);
  });

  test("shows a new display name and contact email in the shell without signing in again (#287)", async ({ page }) => {
    const { email } = USERS.outsider;
    const userId = await idOf("User", "username", USERS.outsider.username);
    const stamp = Date.now().toString(36);
    const name = `Olive ${stamp}`;
    const personal = `olive.${stamp}@example.org`;
    const menuEmail = async (address: string) => {
      await page.getByRole("button", { name: "Account menu" }).click();
      await expect(page.getByRole("menu").getByText(address, { exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
    };

    try {
      await query(`UPDATE "User" SET "universityEmail" = $2, "universityEmailVerifiedAt" = now() WHERE id = $1`, [userId, email]);

      await page.goto("/settings/profile");
      await page.getByRole("textbox", { name: "Display name (optional)" }).fill(name);
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(toast(page, "Profile saved")).toBeVisible();
      // Only the phone layout's account drawer shows the display name.
      const desktop = page.viewportSize()!;
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: "Your account" }).click();
      await expect(page.getByRole("link", { name: `${name}, view your profile` })).toBeVisible();
      await page.keyboard.press("Escape");
      await page.setViewportSize(desktop);

      // Opening the emailed link is a full page load: the session is still loading when the page mounts.
      const identifier = `email-change:${userId}:${personal}`;
      await query(`INSERT INTO "VerificationToken" (identifier, token, expires) VALUES ($1, $1, now() + interval '1 hour')`, [identifier]);
      await page.goto(`/confirm-email?token=${await verificationTokenFor(identifier)}`);
      await page.getByRole("button", { name: "Confirm email" }).click();
      await expect(page.getByRole("heading", { name: "Email updated" })).toBeVisible();
      await page.getByRole("link", { name: "Back to settings" }).click();
      await menuEmail(personal);

      await page.getByRole("button", { name: "Use my university email" }).click();
      await expect(toast(page, `Emails now go to ${email}.`)).toBeVisible();
      await menuEmail(email);
    } finally {
      await query(`UPDATE "User" SET name = $2, email = $3 WHERE id = $1`, [userId, USERS.outsider.name, email]);
    }
  });

  test("saves the theme to the account", async ({ page }) => {
    await page.goto("/settings/preferences");
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.reload();
    await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();

    await page.getByRole("radio", { name: "Auto" }).click();
    await page.reload();
    await expect(page.getByRole("radio", { name: "Auto" })).toBeChecked();
  });

  test("requests a copy of the user's data (#157)", async ({ page }) => {
    const userId = await idOf("User", "username", USERS.outsider.username);
    await query(`DELETE FROM "DataExport" WHERE "userId" = $1`, [userId]);

    await page.goto("/settings/privacy");
    const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "Download your data" }) });
    await card.getByRole("button", { name: "Request my data" }).click();
    await expect(toast(page, "We're preparing your data. We'll email you when it's ready.")).toBeVisible();
    await expect(card.getByText("Preparing", { exact: true })).toBeVisible();
    await expect(card.getByRole("button", { name: /Request/ })).toHaveCount(0);

    // What the worker does when it finishes (no worker runs in e2e).
    await query(
      `UPDATE "DataExport" SET status = 'READY', "objectKey" = 'exports/' || id || '.zip', "sizeBytes" = 2097152,
         "readyAt" = now(), "expiresAt" = now() + interval '7 days' WHERE "userId" = $1`,
      [userId]
    );
    await page.reload();
    await expect(card.getByText("Ready", { exact: true })).toBeVisible();
    await expect(card.getByRole("link", { name: "Download" })).toHaveAttribute("href", "/api/data-export/download");
    await expect(card).toContainText("2 MB");
    // Once a day: the next request waits.
    await expect(card.getByRole("button", { name: "Request a new copy" })).toBeDisabled();
    await expect(card).toContainText("You can ask for a new copy after");
  });

  test("chooses the contact address and moves the university address (#274)", async ({ page }) => {
    const { email } = USERS.outsider;
    const userId = await idOf("User", "username", USERS.outsider.username);
    const stamp = Date.now().toString(36);
    const personal = `oscar.${stamp}@example.org`;
    const reset = () =>
      query(`UPDATE "User" SET email = $2::text, "universityEmail" = $2::text, "universityEmailVerifiedAt" = now() WHERE id = $1`, [
        userId,
        email,
      ]);
    const clearLinks = () => query(`DELETE FROM "VerificationToken" WHERE identifier LIKE '%:' || $1 || ':%'`, [userId]);
    await reset();
    await clearLinks();
    await query(`DELETE FROM "Account" WHERE "userId" = $1`, [userId]);

    try {
      await page.goto("/settings/account");
      const contact = page.locator("section").filter({ has: page.getByRole("heading", { name: "Contact email" }) });
      const university = page.locator("section").filter({ has: page.getByRole("heading", { name: "University email" }) });

      // The university address is the only email: a reminder, and nothing to switch back to.
      await expect(contact).toContainText("Your university email is your only email");
      await expect(contact.getByRole("button", { name: "Use my university email" })).toHaveCount(0);
      await expect(university).toContainText(email);
      await expect(university.getByText("Confirmed", { exact: true })).toBeVisible();

      // Adding a personal address waits for its link.
      await contact.getByLabel("Add a personal email").fill(personal);
      // Not without the password (#394).
      await contact.getByLabel("Your password").fill("not-the-password");
      await contact.getByRole("button", { name: "Send link" }).click();
      await expect(contact).toContainText("Your password is incorrect.");
      await contact.getByLabel("Your password").fill(E2E_PASSWORD);
      await contact.getByRole("button", { name: "Send link" }).click();
      await expect(contact).toContainText(`Check ${personal} for a confirmation link.`);
      await contact.getByRole("button", { name: "Cancel change" }).click();
      await expect(contact).not.toContainText(`Check ${personal}`);

      // As if the link was opened: the personal address is the contact one, and the reminder goes.
      await query(`UPDATE "User" SET email = $2 WHERE id = $1`, [userId, personal]);
      await page.reload();
      await expect(contact).toContainText(personal);
      await expect(contact).not.toContainText("Your university email is your only email");
      await contact.getByRole("button", { name: "Use my university email" }).click();
      await expect(toast(page, `Emails now go to ${email}.`)).toBeVisible();
      await expect(contact.getByText("University", { exact: true })).toBeVisible();

      // Only to another university address, proven by a link.
      await university.getByRole("button", { name: "Change to another university address" }).click();
      const field = university.getByLabel("New university email");
      await field.fill(personal);
      await university.getByLabel("Your password").fill(E2E_PASSWORD);
      await university.getByRole("button", { name: "Send link" }).click();
      await expect(university.getByRole("alert")).toContainText("Use your university email");
      const next = `oscar.${stamp}@staff.e2e.test`;
      await field.fill(next);
      await university.getByRole("button", { name: "Send link" }).click();
      await expect(university).toContainText(`Check ${next} for a confirmation link.`);
      await university.getByRole("button", { name: "Cancel change" }).click();
      await expect(university).not.toContainText(`Check ${next}`);
      await expect(university).toContainText(email);
    } finally {
      await reset();
      await clearLinks();
    }
  });

  test("connects and disconnects GitHub, keeping a way to sign in (#147)", async ({ page }) => {
    const userId = await idOf("User", "username", USERS.outsider.username);
    await query(`DELETE FROM "Account" WHERE "userId" = $1`, [userId]);

    // Connect starts GitHub's sign-in; the test stops the browser there.
    await page.route("https://github.com/**", (route) => route.fulfill({ status: 200, body: "mock GitHub" }));
    await page.goto("/settings/account");
    // Right after a load, React can still hold a hidden copy of the streamed
    // page (`<div hidden id="S:0">`) next to the shown one, so pick the shown card.
    const card = visible(page.locator("#sign-in-methods"));
    await expect(card.getByText("Email & password")).toBeVisible();
    // Microsoft has no keys on the e2e server, so it isn't offered (#38).
    await expect(card.getByRole("button", { name: /Microsoft/ })).toHaveCount(0);
    await card.getByRole("button", { name: "Connect GitHub", exact: true }).click();
    // It asks for the password first (#392).
    await card.getByLabel("Your password").fill(E2E_PASSWORD);
    await card.getByRole("button", { name: "Continue to GitHub" }).click();
    // Wait until the page itself is on GitHub, not only for a request to it:
    // the action's redirect can be fetched before the browser navigates, and
    // a navigation still on its way would cut off the page.goto below.
    await page.waitForURL((url) => url.href.startsWith("https://github.com/login/oauth/authorize"));
    const authorize = new URL(page.url());
    expect(authorize.searchParams.get("client_id")).toBe("e2e-github-client-id");

    // As if GitHub came back and Auth.js linked the account.
    await query(
      `INSERT INTO "Account" (id, "userId", type, provider, "providerAccountId") VALUES (gen_random_uuid(), $1, 'oauth', 'github', $2)`,
      [userId, `e2e-${Date.now()}`]
    );
    await page.goto("/settings/account?connected=1");
    await expect(card.getByText("Connected. You can now sign in with it too.")).toBeVisible();
    await expect(card.getByRole("button", { name: "Connect GitHub", exact: true })).toHaveCount(0);

    // A password is left, so GitHub can be disconnected (with a second tap).
    await card.getByRole("button", { name: "Disconnect GitHub" }).click();
    await card.getByRole("button", { name: "Tap again to disconnect GitHub" }).click();
    await expect(toast(page, "GitHub disconnected.")).toBeVisible();
    await expect(card.getByRole("button", { name: "Connect GitHub", exact: true })).toBeVisible();
    expect(await query(`SELECT 1 FROM "Account" WHERE "userId" = $1`, [userId])).toHaveLength(0);
  });

  test("explains a GitHub account that belongs to someone else (#147)", async ({ page }) => {
    // Where Auth.js sends a failed link.
    await page.goto("/login?error=OAuthAccountNotLinked");
    await expect(page).toHaveURL(/\/settings\/account\?signInError=OAuthAccountNotLinked#sign-in-methods$/);
    await expect(visible(page.getByText("already connected to a different AreSocial account"))).toBeVisible();
  });

  test("explains a GitHub sign-in that skipped the password (#392)", async ({ page }) => {
    // Where the signIn callback sends it.
    await page.goto("/login?error=ConnectNotConfirmed");
    await expect(page).toHaveURL(/\/settings\/account\?signInError=ConnectNotConfirmed#sign-in-methods$/);
    await expect(visible(page.getByText("Nothing was connected. Choose Connect below and confirm with your password."))).toBeVisible();
  });

  test("lists this browser and another sign-in, and signs the other one out at once (#266)", async ({ page, browser, baseURL }) => {
    const userId = await idOf("User", "username", USERS.outsider.username);
    // Another browser signs in as the same user.
    const other = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, userAgent: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0" });
    const otherPage = await other.newPage();
    await logIn(otherPage, USERS.outsider.username);
    await expect(otherPage).not.toHaveURL(/\/login/);
    const [{ id: otherId }] = await query<{ id: string }>(
      `SELECT id FROM "WebSession" WHERE "userId" = $1 AND "revokedAt" IS NULL ORDER BY "createdAt" DESC LIMIT 1`,
      [userId]
    );

    await page.goto("/settings/account");
    const card = visible(page.locator("#devices"));
    await expect(card.getByText("This device")).toBeVisible();
    const row = card.getByRole("listitem").filter({ hasText: "Firefox on Linux" });
    await expect(row).toContainText("Unknown location");
    await row.getByRole("button", { name: "Sign out Firefox on Linux" }).click();
    await row.getByRole("button", { name: "Tap again to sign out Firefox on Linux" }).click();
    await expect(toast(page, "Device signed out.")).toBeVisible();
    await expect(card.getByText("Firefox on Linux")).toHaveCount(0);

    // The other browser is signed out on its very next request.
    await otherPage.goto("/settings/account");
    await expect(otherPage).toHaveURL(/\/login/);
    const [ended] = await query<{ revokedReason: string }>(`SELECT "revokedReason" FROM "WebSession" WHERE id = $1`, [otherId]);
    expect(ended.revokedReason).toBe("REVOKED");
    await other.close();
  });
});
