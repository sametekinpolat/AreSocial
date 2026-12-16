import { as, expect, logIn, test, toast, visible } from "./fixtures";
import { USERS } from "./data";
import { idOf, query } from "./db";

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
    await card.getByRole("button", { name: "Connect GitHub", exact: true }).click();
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
