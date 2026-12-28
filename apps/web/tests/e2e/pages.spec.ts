import { as, expect, test } from "./fixtures";
import { COMMUNITY, PHOTO_POST, USERS, WELCOME_POST } from "./data";

test.describe("not-found pages (#143)", () => {
  test.use(as("member"));

  test("an unknown URL shows the styled 404 inside the app shell", async ({ page }) => {
    await page.goto("/does-not-exist/at-all");
    // (main) streams behind loading.tsx, so the status is already 200 when
    // notFound() runs; Next.js marks the page noindex instead.
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);

    await expect(page).toHaveTitle("Page not found · AreSocial");
    const main = page.getByRole("main");
    await expect(main.getByText("This page doesn't exist")).toBeVisible();
    await expect(main.getByRole("link", { name: "Go home" })).toHaveAttribute("href", "/");
    await expect(main.getByRole("link", { name: "Browse communities" })).toBeVisible();
    // The shell is there: the header search stays usable.
    await expect(page.getByRole("banner")).toBeVisible();
  });

  test("a missing community says so and searches communities", async ({ page }) => {
    await page.goto("/communities/no_such_club_143");
    await expect(page).toHaveTitle("Community not found · AreSocial");
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
    const main = page.getByRole("main");
    await expect(main.getByText("This community doesn't exist or was removed")).toBeVisible();

    await main.getByRole("searchbox", { name: "Search communities" }).fill(COMMUNITY.name);
    await main.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(new RegExp(`/search\\?type=communities&q=${COMMUNITY.name}$`));
  });

  test("a missing user and a missing post have their own messages", async ({ page }) => {
    await page.goto("/u/no_such_user_143");
    await expect(page).toHaveTitle("User not found · AreSocial");
    await expect(page.getByRole("main").getByText("This user doesn't exist")).toBeVisible();

    await page.goto("/posts/00000000-0000-4000-8000-000000000000");
    await expect(page).toHaveTitle("Post not found · AreSocial");
    await expect(page.getByRole("main").getByText("This post doesn't exist or was removed")).toBeVisible();
  });
});

test.describe("page titles (#143)", () => {
  test("public pages, with link previews", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Home · AreSocial");

    await page.goto(`/communities/${COMMUNITY.name}`);
    await expect(page).toHaveTitle(`c/${COMMUNITY.name} · AreSocial`);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", `c/${COMMUNITY.name}`);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
      "content",
      new RegExp(COMMUNITY.description),
    );

    await page.goto(`/u/${USERS.owner.username}`);
    await expect(page).toHaveTitle(`u/${USERS.owner.username} · AreSocial`);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
      "content",
      `${USERS.owner.name} on AreSocial`,
    );
  });

  test("a post's preview shows its text or photo, also under an old address (#485)", async ({ page }) => {
    const meta = (name: string) => page.locator(`meta[property="${name}"]`);
    await page.goto(`/communities/${COMMUNITY.name}`);
    const address = (await page.getByRole("link", { name: WELCOME_POST.title }).first().getAttribute("href"))!;

    for (const path of [address, address.replace(/[^/]+$/, "an_old_title")]) {
      await page.goto(path);
      await expect(meta("og:title")).toHaveAttribute("content", `${WELCOME_POST.title} · c/${COMMUNITY.name}`);
      await expect(meta("og:description")).toHaveAttribute("content", WELCOME_POST.body);
      await expect(meta("og:image")).toHaveCount(0);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${address}$`));
    }

    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.goto((await page.getByRole("link", { name: PHOTO_POST.title }).first().getAttribute("href"))!);
    await expect(meta("og:image")).toHaveAttribute("content", /photo-lg\.webp$/);
    await expect(meta("og:image:alt")).toHaveAttribute("content", PHOTO_POST.alt);
  });

  test.describe("signed in as the owner", () => {
    test.use(as("owner"));

    test("notifications and community mod tools", async ({ page }) => {
      await page.goto("/notifications");
      await expect(page).toHaveTitle(/^(\(\d+\) )?Notifications · AreSocial$/);

      await page.goto(`/communities/${COMMUNITY.name}/moderation`);
      await expect(page).toHaveTitle(`Mod tools · c/${COMMUNITY.name} · AreSocial`);

      await page.goto(`/communities/${COMMUNITY.name}/settings`);
      await expect(page).toHaveTitle(`Community settings · c/${COMMUNITY.name} · AreSocial`);
    });
  });

  test.describe("signed in as a global moderator", () => {
    test.use(as("admin"));

    test("global mod tools", async ({ page }) => {
      await page.goto("/moderation");
      await expect(page).toHaveTitle("Mod tools · AreSocial");
    });
  });
});
