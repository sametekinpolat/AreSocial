import { as, expect, test, visible } from "./fixtures";

/** Terms, Privacy, FAQ and About (#307): public placeholder pages and the links to them. */

const PAGES = [
  { path: "/terms", title: "Terms of Service" },
  { path: "/privacy", title: "Privacy Policy" },
  { path: "/faq", title: "Frequently asked questions" },
  { path: "/about", title: "About AreSocial" },
];

test.describe("legal pages (#307)", () => {
  for (const { path, title } of PAGES) {
    test(`${path} is readable signed out, with a title, date and draft notice`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page).toHaveTitle(`${title} · AreSocial`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.+/);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(page.getByText(/^Last updated /)).toBeVisible();
      await expect(page.getByText("Draft", { exact: true })).toBeVisible();
      await expect(page.getByText("This is placeholder text. The final version is being written.")).toBeVisible();
      // The brand rule: no school or old project name.
      await expect(page.locator("body")).not.toContainText(/\bArel\b|university of/i);
      const footer = page.getByRole("navigation", { name: "About and policies" });
      await expect(footer.getByRole("link")).toHaveCount(4);
      await expect(footer.locator('[aria-current="page"]')).toHaveAttribute("href", path);
      // NOTICE requires copies to keep this credit and link.
      await expect(page.getByText(/AreSocial © 2026 Samet Ekin Polat/)).toBeVisible();
      await expect(page.getByRole("link", { name: "Source code" })).toHaveAttribute("href", "https://github.com/sametekinpolat/AreSocial");
    });
  }

  test("the FAQ folds each answer until its question is opened", async ({ page }) => {
    await page.goto("/faq");
    const question = page.getByText("Who can join AreSocial?");
    const entry = page.locator("details").filter({ has: question });
    await expect(entry).not.toHaveAttribute("open");
    await question.click();
    await expect(entry).toHaveAttribute("open", "");
    await expect(entry.getByText("Placeholder answer.", { exact: false })).toBeVisible();
  });

  test("the sitemap lists them", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    for (const { path } of PAGES) expect(xml).toContain(`${path}</loc>`);
  });

  test("the register page links to them", async ({ page }) => {
    await page.goto("/register");
    const links = page.getByRole("navigation", { name: "About and policies" });
    await links.getByRole("link", { name: "Terms" }).click();
    await expect(page).toHaveURL(/\/terms$/);
  });

  test.describe("signed in", () => {
    test.use(as("member"));

    test("the sidebar links to them", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/");
      const links = visible(page.getByRole("complementary", { name: "Sidebar" }).getByRole("navigation", { name: "About and policies" }));
      await links.getByRole("link", { name: "Privacy" }).click();
      await expect(page).toHaveURL(/\/privacy$/);
      await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
    });
  });
});
