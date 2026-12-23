import { as, expect, test } from "./fixtures";
import { E2E_PASSWORD, USERS } from "./data";
import { idOf, one, query, verificationTokenFor } from "./db";

/** Links that change an account wait for a button press by the account that asked (#393). */

const emailOf = async (id: string) => (await one<{ email: string }>(`SELECT email FROM "User" WHERE id = $1`, [id])).email;

/** A pending contact change of the outsider, as if just emailed. */
async function pendingChange(tag: string) {
  const userId = await idOf("User", "username", USERS.outsider.username);
  const address = `links.${tag}.${Date.now().toString(36)}@example.org`;
  const identifier = `email-change:${userId}:${address}`;
  await query(`INSERT INTO "VerificationToken" (identifier, token, expires) VALUES ($1, $1, now() + interval '1 hour')`, [identifier]);
  return { userId, address, path: `/confirm-email?token=${await verificationTokenFor(identifier)}` };
}

test.describe("signed out", () => {
  test("opening the link changes nothing; logging in comes back to confirm it", async ({ page }) => {
    const { userId, address, path } = await pendingChange("login");
    try {
      await page.goto(path);
      await page.reload();
      await expect(page.getByText(address, { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Confirm email" })).toHaveCount(0);
      expect(await emailOf(userId)).toBe(USERS.outsider.email);

      await page.getByRole("link", { name: `Log in as u/${USERS.outsider.username} to confirm` }).click();
      await page.getByLabel("Email or username").fill(USERS.outsider.username);
      await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
      await page.getByRole("button", { name: "Log in" }).click();
      await page.getByRole("button", { name: "Confirm email" }).click();
      await expect(page.getByRole("heading", { name: "Email updated" })).toBeVisible();
      expect(await emailOf(userId)).toBe(address);
    } finally {
      await query(`UPDATE "User" SET email = $2 WHERE id = $1`, [userId, USERS.outsider.email]);
    }
  });

  test("anyone with the link can refuse it", async ({ page }) => {
    const { userId, path } = await pendingChange("refuse");
    await page.goto(path);
    await page.getByRole("button", { name: "I didn't ask for this" }).click();
    await expect(page.getByRole("heading", { name: "Request cancelled" })).toBeVisible();
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "That link didn't work" })).toBeVisible();
    expect(await emailOf(userId)).toBe(USERS.outsider.email);
  });
});

test.describe("signed in to another account", () => {
  test.use(as("member"));

  test("can't confirm", async ({ page }) => {
    const { userId, path } = await pendingChange("other");
    await page.goto(path);
    await expect(page.getByText(`Log in as u/${USERS.outsider.username} to confirm this.`, { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Confirm email" })).toHaveCount(0);
    expect(await emailOf(userId)).toBe(USERS.outsider.email);
    await query(`DELETE FROM "VerificationToken" WHERE identifier LIKE $1`, [`email-change:${userId}:%`]);
  });
});
