import { as, expect, test } from "./fixtures";
import { COMMUNITY, WELCOME_POST } from "./data";

test.describe("posting and commenting", () => {
  test.use(as("member"));

  test("posts into a community and the post opens on its own page", async ({ page }) => {
    const title = `Member post ${Date.now()}`;

    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
    await page.getByRole("textbox", { name: "Post title" }).fill(title);
    await page.getByRole("textbox", { name: "Post body" }).fill("Written by the e2e suite.");
    await page.getByRole("button", { name: "Post", exact: true }).click();

    const card = page.getByRole("article").filter({ hasText: title });
    await expect(card).toBeVisible();
    await card.getByRole("link", { name: title }).click();

    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await expect(page.getByText("Written by the e2e suite.")).toBeVisible();
  });

  test("comments on a post, and the author is notified", async ({ page, browser }) => {
    const body = `Nice welcome! ${Date.now()}`;

    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("link", { name: WELCOME_POST.title }).first().click();
    await page.getByRole("textbox", { name: "Comment" }).fill(body);
    await page.getByRole("button", { name: "Comment", exact: true }).click();

    await expect(page.getByText(body)).toBeVisible();

    const ownerContext = await browser.newContext(as("owner"));
    const ownerPage = await ownerContext.newPage();
    await ownerPage.goto("/notifications");
    await expect(ownerPage.getByText(body.slice(0, 40))).toBeVisible();
    await ownerContext.close();
  });

  test("upvotes and un-upvotes a post", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    const card = page.getByRole("article").filter({ hasText: WELCOME_POST.title });
    const upvote = card.getByRole("button", { name: "Upvote" });

    await upvote.click();
    await expect(upvote).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(card.getByRole("button", { name: "Upvote" })).toHaveAttribute("aria-pressed", "true");

    await card.getByRole("button", { name: "Upvote" }).click();
    await expect(card.getByRole("button", { name: "Upvote" })).toHaveAttribute("aria-pressed", "false");
  });
});
