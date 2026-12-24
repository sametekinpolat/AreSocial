import bcrypt from "bcryptjs";
import { E2E_PASSWORD } from "./data";
import { expect, logIn, test } from "./fixtures";
import { query } from "./db";

/** Deleting your account (#144): request, the cancel screen, cancel, profile back. */
test("requests deletion, sees only the cancel screen, cancels and gets the profile back", async ({ page, browser }) => {
  // Two log-ins, a deletion and a cancel: more than 30s on a slow CI runner (#330).
  test.slow();
  // An account of its own, so the seeded users stay as they are.
  const username = `e2e_leaver_${Date.now().toString(36)}`;
  const email = `${username}@e2e.test`;
  await query(
    `INSERT INTO "User" (id, username, email, name, "passwordHash", "emailVerified")
     VALUES (gen_random_uuid(), $1, $2, 'Lee Leaver', $3, now())`,
    [username, email, await bcrypt.hash(E2E_PASSWORD, 4)]
  );

  await logIn(page, username);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/settings/account/delete");
  // Said before confirming, like in the app (#413).
  await expect(page.getByText(/If you have a university address, it can't be used to open a new account/)).toBeVisible();
  await page.getByLabel(/Type your username/).fill(username);
  await page.getByLabel("Your password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Delete my account" }).click();

  // Every session ends with the request.
  await page.waitForURL(/\/login\?deletion=scheduled/);

  // Others see a placeholder profile in the meantime.
  const guest = await browser.newPage();
  await guest.goto(`/u/${username}`);
  await expect(guest.getByText("This account is being deleted.")).toBeVisible();
  await expect(guest.getByText("Lee Leaver")).toHaveCount(0);

  // Signing in reaches only the cancel screen.
  await logIn(page, username);
  await expect(page.getByRole("heading", { name: /Your account will be deleted on/ })).toBeVisible();
  await page.goto("/settings/profile");
  await expect(page).toHaveURL(/\/account-deletion/);

  await page.getByRole("button", { name: "Cancel deletion" }).click();
  await page.waitForURL((url) => url.pathname === "/");

  await guest.reload();
  await expect(guest.getByRole("main")).toContainText("Lee Leaver");
  await expect(guest.getByText("This account is being deleted.")).toHaveCount(0);
  await guest.close();
});
