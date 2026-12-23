import { expect, logIn, test } from "./fixtures";
import { ADMIN_TRUSTED_DEVICE_TOKEN, storageStatePath, USERS, type UserKey } from "./data";

/** Logs each seeded user in once; specs reuse the saved sessions. */
for (const key of Object.keys(USERS) as UserKey[]) {
  test(`log in as ${key}`, async ({ page, baseURL }) => {
    // The admin has two-factor authentication (#348); this browser is remembered.
    if (key === "admin") {
      await page.context().addCookies([
        { name: "aresocial.trusted-device", value: ADMIN_TRUSTED_DEVICE_TOKEN, url: baseURL!, httpOnly: true, sameSite: "Lax" },
      ]);
    }
    await logIn(page, USERS[key].username);
    await expect(page).not.toHaveURL(/\/login/);
    await page.context().storageState({ path: storageStatePath(key) });
  });
}
