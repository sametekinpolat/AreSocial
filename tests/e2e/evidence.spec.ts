import { randomBytes, randomUUID } from "node:crypto";
import { as, expect, test, toast, USERS } from "./fixtures";
import { idOf, query } from "./db";

/** The evidence screen for global moderators (#103). */
test.describe("evidence", () => {
  test.use(as("admin"));

  /** A deleted avatar of the owner's, kept as evidence, with a hash only this test uses. */
  async function seedEvidence() {
    const sha256 = randomBytes(32).toString("hex");
    const userId = await idOf("User", "username", USERS.owner.username);
    await query(
      `INSERT INTO "MediaEvidence" (id, "userId", purpose, access, location, sha256, "uploadedAt", "attachedAt")
       VALUES ($1, $2, 'AVATAR', 'PUBLIC', 'VAULT', $3, now() - interval '3 days', now() - interval '3 days')`,
      [randomUUID(), userId, sha256]
    );
    return sha256;
  }

  test("finds evidence, puts it on legal hold, blocks the file, and logs each step", async ({ page }) => {
    const sha256 = await seedEvidence();
    await page.goto("/moderation");
    await page.getByRole("link", { name: "Evidence" }).click();
    await expect(page.getByRole("heading", { name: "Evidence", level: 1 })).toBeVisible();

    const main = page.getByRole("main");
    await main.getByRole("searchbox", { name: /Username, email/ }).fill(sha256.toUpperCase());
    await main.getByRole("button", { name: "Search" }).click();
    const records = main.getByRole("list", { name: "Evidence records" });
    await expect(records.getByRole("listitem")).toHaveCount(1);
    await expect(records).toContainText(`u/${USERS.owner.username}`);

    // Legal hold needs a reason.
    await records.getByRole("button", { name: "Legal hold" }).click();
    const hold = records.getByRole("button", { name: "Put on legal hold" });
    await expect(hold).toBeDisabled();
    await records.getByLabel("Why is it on legal hold?").fill("Court order e2e/1");
    await hold.click();
    await expect(toast(page, "Evidence is on legal hold.")).toBeVisible();
    await expect(records).toContainText("On legal hold");
    await expect(records).toContainText("Court order e2e/1");

    await records.getByRole("button", { name: "Block file" }).click();
    await records.getByLabel("Why block this file?").fill("Doxxing in e2e");
    await records.getByRole("button", { name: "Block file" }).last().click();
    await expect(toast(page, "File blocked.")).toBeVisible();
    await expect(records).toContainText("Blocked");

    const blocked = main.getByRole("list", { name: "Blocked files" });
    const entry = blocked.getByRole("listitem").filter({ hasText: "Doxxing in e2e" });
    await expect(entry).toBeVisible();

    const log = main.getByRole("list", { name: "Access log" });
    await expect(log).toContainText("Blocked a file: “Doxxing in e2e”");
    await expect(log).toContainText("Put on legal hold: “Court order e2e/1”");
    await expect(log).toContainText(`Searched “${sha256.toUpperCase()}”: 1 record found`);

    // Unblocking takes a second tap, and is logged too.
    await entry.getByRole("button", { name: "Unblock" }).click();
    await entry.getByRole("button", { name: "Tap again" }).click();
    await expect(toast(page, "File unblocked.")).toBeVisible();
    await expect(entry).toHaveCount(0);
    await expect(log.getByRole("listitem").first()).toContainText("Unblocked a file");
  });
});

test.describe("evidence for everyone else", () => {
  test.use(as("member"));

  test("isn't reachable", async ({ page }) => {
    await page.goto("/moderation/evidence");
    await expect(page).toHaveURL(/\/$/);
  });
});
