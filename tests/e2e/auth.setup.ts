import { expect, logIn, test } from "./fixtures";
import { storageStatePath, USERS, type UserKey } from "./data";

/** Logs each seeded user in once; specs reuse the saved sessions. */
for (const key of Object.keys(USERS) as UserKey[]) {
  test(`log in as ${key}`, async ({ page }) => {
    await logIn(page, USERS[key].username);
    await expect(page).not.toHaveURL(/\/login/);
    await page.context().storageState({ path: storageStatePath(key) });
  });
}
