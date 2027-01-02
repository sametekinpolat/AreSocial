import type { Page } from "@playwright/test";
import { open } from "./broken-requests";
import { as, expect, test, USERS } from "./fixtures";
import { newUser } from "./new-user";

/** #733: pages fit the width of a phone, so every button on them is in sight. */

const PHONES = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
];

const shareButton = (page: Page) => page.getByRole("main").getByRole("button", { name: /^(Share|Copied)$/ }).first();
/** The row of buttons of a profile. */
const row = (page: Page) => shareButton(page).locator("..");

/** The page isn't wider than the phone, and the row covers neither the cover photo, the profile photo nor the name. */
async function expectFits(page: Page) {
  const wider = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const original = page.viewportSize()!;
  for (const phone of PHONES) {
    await page.setViewportSize(phone);
    await expect.poll(wider, `${phone.width} px wide`).toBeLessThanOrEqual(0);
    const { buttons, photo, name } = await row(page).evaluate((row) => {
      const box = (element: Element) => element.getBoundingClientRect().toJSON() as DOMRect;
      const header = row.closest("header")!;
      return {
        buttons: [...row.querySelectorAll("a, button")].map(box),
        photo: box(row.previousElementSibling!),
        name: box(header.querySelector("h1")!),
      };
    });
    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) {
      expect(button.left).toBeGreaterThanOrEqual(0);
      expect(button.right).toBeLessThanOrEqual(phone.width);
      expect(button.bottom).toBeLessThanOrEqual(name.top);
      expect(button.left >= photo.right || button.top >= photo.bottom, "beside or below the photo").toBe(true);
    }
  }
  await page.setViewportSize(original);
}

test("a profile fits a phone when signed out", async ({ page }) => {
  await open(page, `/u/${USERS.member.username}`);
  await expectFits(page);
});

test.describe("signed in", () => {
  test.use(as("member"));

  test("your own profile fits a phone, also with large text, and Share moves nothing", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    // Without the phone's own share sheet, Share copies the link.
    await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
    await page.setViewportSize(PHONES[1]);
    await open(page, `/u/${USERS.member.username}`);
    await expectFits(page);

    const places = () => row(page).locator("a, button").evaluateAll((all) => all.map((button) => button.getBoundingClientRect().toJSON()));
    const before = await places();
    await shareButton(page).click();
    await expect(shareButton(page)).toHaveAccessibleName("Copied");
    expect(await places()).toEqual(before);

    await page.addStyleTag({ content: "html { font-size: 200% }" });
    const right = () => row(page).locator("a, button").evaluateAll((all) => Math.max(...all.map((button) => button.getBoundingClientRect().right)));
    await expect.poll(right).toBeLessThanOrEqual(PHONES[1].width);
  });

  test("someone else's profile fits a phone, also once they're blocked", async ({ page }) => {
    const user = await newUser();
    await page.setViewportSize(PHONES[1]);
    await open(page, `/u/${user.username}`);
    await expect(row(page).getByRole("button", { name: "More options" })).toBeInViewport({ ratio: 1 });
    await expectFits(page);

    await row(page).getByRole("button", { name: `Block u/${user.username}` }).click();
    const again = row(page).getByRole("button", { name: `Tap again to block u/${user.username}` });
    await expect(again).toBeInViewport({ ratio: 1 });
    await again.click();
    await expect(row(page).getByRole("button", { name: "Unblock" })).toBeVisible();
    await expectFits(page);
  });
});
