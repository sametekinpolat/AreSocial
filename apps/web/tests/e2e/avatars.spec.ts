import type { Locator, Page } from "@playwright/test";
import { expect, logIn, test } from "./fixtures";
import { query } from "./db";
import { newUser } from "./new-user";

/** A profile photo that can't be loaded shows the initials (#564). */

const PHOTO = "https://media.e2e.test/avatars/e2e/md.webp";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

/** The errors React and the page report. */
function errorsOn(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (/hydrat|Minified React error/i.test(m.text())) errors.push(m.text());
  });
  return errors;
}

/** Holds matching requests until `release` is called. */
function gate() {
  let release = () => {};
  const opened = new Promise<void>((resolve) => (release = resolve));
  return { opened, release };
}

/** The avatar as people see it and as screen readers read it: a photo or initials, both named after the person. */
const avatarIn = (scope: Page | Locator, name: string) => scope.getByRole("img", { name, exact: true }).first();

const settled = (img: Locator) => img.evaluate((el: HTMLImageElement) => el.complete);
const loaded = (img: Locator) => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);

/** What an avatar looks like. */
const look = (avatar: Locator) =>
  avatar.evaluate((el) => {
    const box = el.closest('[data-slot="avatar"]')!;
    const { width, height } = box.getBoundingClientRect();
    const { backgroundColor, backgroundImage, color, borderRadius, fontSize } = getComputedStyle(box);
    return { tag: el.tagName, text: box.textContent, width, height, backgroundColor, backgroundImage, color, borderRadius, fontSize };
  });

test("a photo that failed before React loaded shows the same initials as no photo", async ({ page }) => {
  const errors = errorsOn(page);
  const user = await newUser({ image: PHOTO });
  await logIn(page, (await newUser()).username);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));

  const scripts = gate();
  await page.route(PHOTO, (route) => route.abort());
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await scripts.opened;
    await route.continue();
  });
  await page.goto(`/u/${user.username}`, { waitUntil: "commit" });
  const avatar = avatarIn(page.getByRole("main"), user.username);
  // The failed photo is there, and nothing has replaced it yet.
  await expect.poll(() => settled(avatar)).toBe(true);
  expect((await look(avatar)).tag).toBe("IMG");

  scripts.release();
  await expect.poll(async () => (await look(avatar)).tag).toBe("SPAN");
  const fallback = await look(avatar);

  await query(`UPDATE "User" SET image = NULL WHERE id = $1`, [user.id]);
  await page.reload();
  expect(fallback).toEqual(await look(avatar));
  expect(fallback.text).not.toBe("");
  expect(errors).toEqual([]);
});

test("a photo that fails on a page in use shows the initials", async ({ page }) => {
  const user = await newUser({ image: PHOTO });
  const photo = gate();
  await page.route(PHOTO, async (route) => {
    await photo.opened;
    await route.abort();
  });
  await logIn(page, user.username);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));

  // The menu opens, so React is running; its photo is still loading.
  await page.getByRole("button", { name: "Account menu" }).click();
  const avatar = avatarIn(page.getByRole("menu"), user.username);
  await expect(avatar).toBeAttached();
  expect((await look(avatar)).tag).toBe("IMG");

  photo.release();
  await expect.poll(async () => (await look(avatar)).tag).toBe("SPAN");
});

test("a new photo is tried after one that failed, and a photo that loads stays", async ({ page }) => {
  const user = await newUser({ image: PHOTO });
  await page.route(PHOTO, (route) => route.abort());
  await logIn(page, user.username);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));

  await page.goto("/settings/profile");
  const avatar = avatarIn(page.getByRole("main"), user.username);
  await expect.poll(async () => (await look(avatar)).tag).toBe("SPAN");

  await page.locator('input[type="file"]').first().setInputFiles({ name: "avatar.png", mimeType: "image/png", buffer: PNG });
  await expect(avatar).toHaveAttribute("src", /^blob:/);
  await expect.poll(() => loaded(avatar)).toBe(true);

  // The saved photo works again: the next visit shows it.
  await page.unroute(PHOTO);
  await page.route(PHOTO, (route) => route.fulfill({ contentType: "image/png", body: PNG }));
  await page.reload();
  await expect(avatar).toHaveAttribute("src", PHOTO);
  await expect.poll(() => loaded(avatar)).toBe(true);
});
