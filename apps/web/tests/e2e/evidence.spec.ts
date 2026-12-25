import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { as, expect, test, toast, USERS } from "./fixtures";
import { severalAccountsText } from "@/lib/evidence/query";
import { idOf, query } from "./db";
import { newUser } from "./new-user";

/**
 * The lookup form that is shown. Right after a load, React can still hold a
 * hidden copy of the streamed page, which a role leaves out and an id doesn't.
 */
const lookUpForm = (page: Page) => page.getByRole("form", { name: "Look up activity records" });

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

  test("says when an email matches a deleted account and a newer one", async ({ page }) => {
    const { email } = await newUser();
    const lookUp = async () => {
      await lookUpForm(page).locator("#records-q").fill(email.toUpperCase());
      await lookUpForm(page).locator("#records-reason").fill("Legal request e2e/417");
      await page.getByRole("button", { name: "Look up" }).click();
      await expect(page.getByText(/No activity records|\d+ records? for/)).toBeVisible();
    };
    const notice = page.getByText(severalAccountsText(2));

    await page.goto("/moderation/evidence");
    await lookUp();
    await expect(notice).toHaveCount(0);

    await query(`INSERT INTO "DeletedAccount" (id, username, email) VALUES ($1, $2, $3)`, [randomUUID(), "e2e_before", email]);
    await page.reload();
    await lookUp();
    await expect(notice).toBeVisible();
  });

  test("looks up and exports a period, and logs both", async ({ page }) => {
    const { email } = await newUser();
    const period = "2026-03-01 to 2026-03-31 (whole days, Istanbul time)";
    await page.goto("/moderation/evidence");
    await lookUpForm(page).locator("#records-q").fill(email);
    await lookUpForm(page).locator("#records-from").fill("2026-03-01");
    await lookUpForm(page).locator("#records-to").fill("2026-03-31");
    await lookUpForm(page).locator("#records-reason").fill("Legal request e2e/414");
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByText(`Nothing recorded for “${email}”, ${period}`)).toBeVisible();

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const file = await readFile(await (await download).path(), "utf8");
    expect(file).toContain(`# Period: ${period}`);
    await expect(page.getByText("Exported 0 activity records and 0 sign-ins.")).toBeVisible();

    const entry = page.getByRole("list", { name: "Access log" }).getByRole("listitem").first();
    await expect(entry).toContainText(`Exported activity records for “${email}”, ${period}: 0 records and 0 sign-ins.`);
    await expect(entry.getByTitle(createHash("sha256").update(file).digest("hex"))).toBeVisible();
  });
});

test.describe("evidence for everyone else", () => {
  test.use(as("member"));

  test("isn't reachable", async ({ page }) => {
    await page.goto("/moderation/evidence");
    await expect(page).toHaveURL(/\/$/);
  });
});
