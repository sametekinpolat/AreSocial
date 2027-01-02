import type { Locator, Page } from "@playwright/test";
import { as, expect, loginTo, test, USERS } from "./fixtures";
import { COMMUNITY, E2E_PASSWORD } from "./data";

/** Phone width: the bottom bar and the account drawer (#305). */
const PHONE = { width: 390, height: 844 };

test.describe("phone navigation for guests (#305)", () => {
  test.use({ viewport: PHONE });

  test("shows Home, Communities, create and Log in, and nothing for notifications", async ({ page }) => {
    await page.goto("/communities");
    const bar = page.getByRole("navigation", { name: "Primary" });
    await expect(bar.getByRole("link")).toHaveText(["Home", "Communities", "", "Log in"]);
    await expect(page.getByRole("link", { name: "Notifications" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Your account" })).toHaveCount(0);

    await page.getByRole("button", { name: "Open menu" }).click();
    const sidebar = page.getByRole("navigation", { name: "Main" });
    await expect(sidebar.getByRole("link", { name: "Communities" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Notifications" })).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: "Profile" })).toHaveCount(0);
  });

  test("Log in brings them back to the page they were on", async ({ page }) => {
    await page.goto("/communities");
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Log in" }).click();
    await expect(page).toHaveURL(`/login?callbackUrl=${encodeURIComponent("/communities")}`);

    await page.getByLabel("Email or username").fill(USERS.member.email);
    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/communities$/);
    await expect(page.getByRole("button", { name: "Your account" })).toBeVisible();
  });
});

test.describe("phone navigation for members (#305)", () => {
  test.use({ viewport: PHONE, ...as("member") });

  test("the avatar tab opens the account drawer in place of the top-right menu", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Account menu" })).toBeHidden();
    await expect(page.getByRole("button", { name: /Switch to (dark|light) theme/ })).toBeHidden();

    await page.getByRole("button", { name: "Your account" }).click();
    const drawer = page.getByRole("dialog", { name: "Your account" });
    await expect(drawer.getByRole("link", { name: `${USERS.member.name}, view your profile` })).toBeVisible();
    await expect(drawer.getByText(`u/${USERS.member.username}`)).toBeVisible();
    await expect(drawer.getByRole("navigation", { name: "Account" }).getByRole("link")).toHaveText([
      "Saved",
      "Settings",
      "Blocked people",
    ]);
    await expect(drawer.getByRole("button", { name: "Sign out" })).toBeVisible();
    for (const policy of ["About", "FAQ", "Terms", "Privacy"]) {
      await expect(drawer.getByRole("link", { name: policy })).toBeVisible();
    }
    await expect(drawer.getByText("Delete account")).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("the drawer's links are full rows like Sign out, with a focus ring (#734)", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Your account" }).click();
    const drawer = page.getByRole("dialog", { name: "Your account" });
    /** A row's place and size, and its icon's place in it; measured at once, as the drawer slides in. */
    const shape = (row: Locator) =>
      row.evaluate((element) => {
        const [box, icon] = [element, element.querySelector("svg")!].map((part) => part.getBoundingClientRect());
        return { x: box.x, width: box.width, height: box.height, iconX: icon.x - box.x, iconY: Math.round(icon.y - box.y) };
      });
    const signOut = await shape(drawer.getByRole("button", { name: "Sign out" }));
    const links = drawer.getByRole("navigation", { name: "Account" }).getByRole("link");
    await drawer.getByRole("link", { name: `${USERS.member.name}, view your profile` }).focus();
    for (const link of await links.all()) {
      expect(await shape(link)).toEqual(signOut);
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      await expect(link).not.toHaveCSS("box-shadow", "none");
    }
  });

  test("opens your profile and the account pages from the drawer", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Your account" }).click();
    await page.getByRole("link", { name: `${USERS.member.name}, view your profile` }).click();
    await expect(page).toHaveURL(new RegExp(`/u/${USERS.member.username}$`));
    await expect(page.getByRole("dialog")).toBeHidden();

    await page.getByRole("button", { name: "Your account" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Saved" }).click();
    await expect(page).toHaveURL(/\/saved$/);
  });

  test("switches the theme from the drawer and keeps it after a reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Your account" }).click();
    const drawer = page.getByRole("dialog");
    await drawer.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Back to the default, so other tests see the system theme.
    await page.getByRole("button", { name: "Your account" }).click();
    await page.getByRole("dialog").getByRole("radio", { name: "Auto" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });
});

test.describe("logging in on the way to a page (#485)", () => {
  async function submitLogin(page: Page, email: string) {
    await page.getByLabel("Email or username").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
  }

  for (const from of ["/", "/communities"]) {
    test(`Create post on ${from} opens the composer after login`, async ({ page }) => {
      await page.goto(from);
      await page.getByRole("link", { name: "Create post" }).click();
      await expect(page).toHaveURL(loginTo("/#compose"));
      await submitLogin(page, USERS.member.email);
      await expect(page.getByLabel("Post title")).toBeVisible();
    });
  }

  for (const section of ["moderation", "settings"]) {
    test(`a community's ${section} page opens after login`, async ({ page }) => {
      const path = `/communities/${COMMUNITY.name}/${section}`;
      await page.goto(path);
      await expect(page).toHaveURL(loginTo(path));
      await submitLogin(page, USERS.owner.email);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    });
  }
});
