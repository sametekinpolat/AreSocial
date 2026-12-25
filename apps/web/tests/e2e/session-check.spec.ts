import type { Page } from "@playwright/test";
import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";
import { USERS } from "./data";
import { query } from "./db";
import { as, expect, test, visible } from "./fixtures";

/**
 * #388: the database can't answer while someone is signed in. Renaming the
 * session table makes every session check fail, without stopping the server.
 */
const breakChecks = () => query(`ALTER TABLE "WebSession" RENAME TO "WebSession_away"`);
const repairChecks = () => query(`ALTER TABLE IF EXISTS "WebSession_away" RENAME TO "WebSession"`);

const logInLink = (page: Page) => visible(page.getByRole("link", { name: "Log in" }));
const sessionCookie = async (page: Page) => (await page.context().cookies()).some((c) => c.name.startsWith("authjs.session-token"));

test.describe("when sessions can't be checked", () => {
  test.use(as("member"));
  test.afterEach(async () => void (await repairChecks()));

  test("an open page stays signed in, and recovers on its own", async ({ page }) => {
    // next-auth checks twice after a load. Both must be over, or one of their good answers is taken for the failed check below.
    let answers = 0;
    page.on("requestfinished", (r) => void (r.url().endsWith("/api/auth/session") && answers++));
    await page.goto("/");
    await expect.poll(() => answers).toBe(2);
    const hello = page.getByRole("main").getByText(`Hey ${USERS.member.username}`);
    await expect(hello).toBeVisible();

    await breakChecks();
    const refetched = page.waitForResponse((r) => r.url().endsWith("/api/auth/session"));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(await (await refetched).json()).toMatchObject({ unchecked: true });
    await page.waitForTimeout(1_000);
    await expect(hello).toBeVisible();
    await expect(logInLink(page)).toHaveCount(0);
    expect(await sessionCookie(page)).toBe(true);

    await repairChecks();
    // Asked again without a click, within RECHECK_MS and its spread.
    const answer = await page.waitForResponse(
      async (r) => r.url().endsWith("/api/auth/session") && !(await r.json())?.unchecked,
      { timeout: 20_000 }
    );
    expect(await answer.json()).toMatchObject({ user: { username: USERS.member.username } });
    await expect(hello).toBeVisible();
  });

  test("a page shows the error view, and Try again loads it afterwards", async ({ page }) => {
    await breakChecks();
    await page.goto("/saved");
    await expect(page.getByText(UNAVAILABLE_MESSAGE)).toBeVisible();
    await expect(logInLink(page)).toHaveCount(0);
    const tryAgain = page.getByRole("button", { name: "Try again" });
    // The first error stays on screen until this retry is answered. Repaired before that, the page would load from this click.
    const refused = page.waitForResponse((r) => new URL(r.url()).pathname === "/saved");
    await tryAgain.click();
    await (await refused).finished();
    await expect(page.getByText(UNAVAILABLE_MESSAGE)).toBeVisible();

    await repairChecks();
    await tryAgain.click();
    await expect(page.getByRole("heading", { name: "Saved" }).first()).toBeVisible();
    await expect(page.getByText(UNAVAILABLE_MESSAGE)).toHaveCount(0);
    expect(await sessionCookie(page)).toBe(true);
  });

  test("a failed save says so and keeps the text", async ({ page }) => {
    await page.goto("/settings/profile");
    const name = page.getByRole("textbox", { name: "Display name (optional)" });
    const before = await name.inputValue();
    await name.fill("Kept during an outage");
    await breakChecks();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(visible(page.getByText(UNAVAILABLE_MESSAGE))).toBeVisible();
    await expect(name).toHaveValue("Kept during an outage");
    await repairChecks();
    await name.fill(before);
  });
});
