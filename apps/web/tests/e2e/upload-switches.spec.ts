import { as, expect, test, toast } from "./fixtures";
import { COMMUNITY } from "./data";
import { query } from "./db";

/** Upload switches for global moderators (#331): video can't be turned on until video posts are built (#445). */
test.describe("upload switches", () => {
  const reset = () => query(`DELETE FROM "UploadSwitch"`);
  test.beforeEach(reset);
  test.afterAll(reset);

  test.describe("for a global moderator", () => {
    test.use(as("admin"));

    test("video can be paused but not turned on, and the preview knows video is off", async ({ page }) => {
      await page.goto("/moderation/uploads");
      const video = page.getByRole("radiogroup", { name: "Video uploads" });
      await expect(video.getByRole("radio", { name: "On" })).toBeDisabled();
      // Right after a load, React can still hold a hidden copy of the streamed page, outside "main".
      await expect(page.getByRole("main").getByText("Available once video posts are built.")).toBeVisible();

      // Photos keep all three states. Nothing here is saved.
      const photos = page.getByRole("radiogroup", { name: "Photos uploads" });
      await expect(photos.getByRole("radio", { name: "On" })).toBeEnabled();
      await photos.getByRole("radio", { name: "Maintenance" }).click();
      await expect(page.getByText("Photo uploads are paused for maintenance.", { exact: true })).toBeVisible();
      await photos.getByRole("radio", { name: "On" }).click();

      await video.getByRole("radio", { name: "Maintenance" }).click();
      await page.getByRole("button", { name: "Save" }).and(page.locator(":enabled")).click();
      await expect(toast(page, "Video uploads are now in maintenance.")).toBeVisible();
    });
  });

  test.describe("for a member", () => {
    test.use(as("member"));

    test("a stored On for video still shows as Soon in the composer", async ({ page }) => {
      await query(`INSERT INTO "UploadSwitch" (kind, state, "updatedAt") VALUES ('VIDEO', 'ON', now()), ('PHOTOS', 'MAINTENANCE', now())`);
      await page.goto(`/communities/${COMMUNITY.name}`);
      await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
      // The notice comes from the server's answer, so the switches have been read by now.
      await expect(page.getByText("Photo uploads are paused for maintenance.", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: /^Video/ })).toBeDisabled();
    });
  });
});
