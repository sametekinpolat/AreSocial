import { expect, logIn, test } from "./fixtures";
import { E2E_PASSWORD, PROVISIONED, USERS } from "./data";
import { verificationTokenFor } from "./db";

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

  test("registers, verifies the email and signs in", async ({ page }) => {
    const username = `e2e_new_${Date.now().toString(36)}`;
    const email = `${username}@e2e.test`;

    await page.goto("/register");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByLabel("Confirm password").fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/verify-email\?email=/);

    // Unverified accounts can't sign in yet.
    await logIn(page, username);
    await expect(page).toHaveURL(/\/verify-email/);

    await page.goto(`/verify?token=${await verificationTokenFor(email)}`);
    await logIn(page, username);
    await expect(page.getByRole("main").getByText(`Hey ${username}`)).toBeVisible();
  });
});
