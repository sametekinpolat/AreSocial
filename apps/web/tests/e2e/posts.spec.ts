import { as, expect, test, visible } from "./fixtures";
import { COMMUNITY, PHOTO_POST, WELCOME_POST } from "./data";
import { query } from "./db";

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
    await expect(page.getByRole("main").getByText("Written by the e2e suite.")).toBeVisible();
  });

  test("asks before deleting a post, then leaves for the community (#180)", async ({ page }) => {
    const title = `Doomed post ${Date.now()}`;

    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
    await page.getByRole("textbox", { name: "Post title" }).fill(title);
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await page.getByRole("article").filter({ hasText: title }).getByRole("link", { name: title }).click();
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();

    const deletePost = async () => {
      await page.getByRole("button", { name: "Post options" }).click();
      await page.getByRole("menuitem", { name: "Delete post" }).click();
    };
    const confirm = page.getByRole("dialog", { name: "Delete post?" });

    // Cancel keeps the post.
    await deletePost();
    await expect(confirm.getByText("This can't be undone.")).toBeVisible();
    await confirm.getByRole("button", { name: "Cancel" }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();

    // Delete removes it and goes to the community.
    await deletePost();
    await confirm.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("Post deleted", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/communities/${COMMUNITY.name}`));
    await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(0);
  });

  test("keeps the body when Post is clicked before React has caught up with the editor (#141)", async ({ page }) => {
    const title = `Quick post ${Date.now()}`;
    const text = "Typed and posted straight away.";

    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
    await page.getByRole("textbox", { name: "Post title" }).fill(title);
    await expect(page.getByRole("button", { name: "Post", exact: true })).toBeEnabled();

    // Change the body outside a browser event, so React schedules the
    // re-render for later, and press Post in the same task: the composer's
    // draft state still has no body when the form submits.
    await page.getByRole("textbox", { name: "Post body" }).evaluate((el, value) => {
      const editor = (el as HTMLElement & { editor?: { commands: { insertContent: (v: string) => void } } }).editor;
      if (!editor) throw new Error("No Tiptap editor on the body element.");
      editor.commands.insertContent(value);
      const form = el.closest("form");
      const post = [...(form?.querySelectorAll("button[type=submit]") ?? [])].find((b) => b.textContent === "Post");
      (post as HTMLButtonElement).click();
    }, text);

    const card = page.getByRole("article").filter({ hasText: title });
    await expect(card).toBeVisible();
    await card.getByRole("link", { name: title }).click();
    await expect(page.getByRole("main").getByText(text)).toBeVisible();
  });

  test("formats the body from the toolbar and embeds a link", async ({ page }) => {
    const title = `Formatted post ${Date.now()}`;

    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
    await page.getByRole("textbox", { name: "Post title" }).fill(title);

    // Body tools are off while the title has focus.
    await expect(page.getByRole("button", { name: "Bold" })).toBeDisabled();

    const body = page.getByRole("textbox", { name: "Post body" });
    await body.click();
    await page.getByRole("button", { name: "Bold" }).click();
    await body.pressSequentially("Loud words");

    // One media kind per post: a link embed locks photos and video.
    await page.getByRole("button", { name: "Link embed" }).click();
    await page.getByRole("textbox", { name: "Link to embed" }).fill("example.org/route");
    await expect(page.getByRole("button", { name: /^Photo/ })).toBeDisabled();

    await page.getByRole("button", { name: "Post", exact: true }).click();
    const card = page.getByRole("article").filter({ hasText: title });
    await expect(card.getByRole("link", { name: /https:\/\/example\.org\/route/ })).toBeVisible();
    await card.getByRole("link", { name: title }).click();

    await expect(page.locator("strong", { hasText: "Loud words" })).toBeVisible();
    await expect(page.getByRole("link", { name: /https:\/\/example\.org\/route/ })).toHaveAttribute("target", "_blank");
  });

  test("turns a URL typed in the body into a link, even at the very end (#148)", async ({ page }) => {
    const title = `Autolink post ${Date.now()}`;
    const url = "https://example.com/ds-notes";

    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
    await page.getByRole("textbox", { name: "Post title" }).fill(title);
    // No space after the URL, so the editor's own autolink never fires.
    await page.getByRole("textbox", { name: "Post body" }).fill(`Notes are here: ${url}`);
    await page.getByRole("button", { name: "Post", exact: true }).click();

    // Feed cards are one big link, so the URL shows in link colour but isn't a nested <a>.
    const card = page.getByRole("article").filter({ hasText: title });
    await expect(card.getByText(url, { exact: true })).toHaveClass(/text-tint-text/);
    await card.getByRole("link", { name: title }).click();

    const link = page.getByRole("main").locator(`a[href="${url}"]`);
    await expect(link).toContainText(url);
    await expect(link).toHaveAttribute("href", url);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow ugc");
  });

  test("leaves Turkish endings and file names out of links (#496)", async ({ page }) => {
    const title = `Link endings ${Date.now()}`;
    const url = "https://example.com/duyurular";

    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
    await page.getByRole("textbox", { name: "Post title" }).fill(title);
    // Typed key by key, with a space after each, so the editor's own autolink runs too.
    const body = page.getByRole("textbox", { name: "Post body" });
    await body.pressSequentially(`main.py ${url}'da https://example.org son`);
    await expect(body.locator("a")).toHaveText(["https://example.org"]);
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await page.getByRole("article").filter({ hasText: title }).getByRole("link", { name: title }).click();

    const main = page.getByRole("main");
    await expect(main.locator(`a[href="${url}"]`)).toContainText(url);
    await expect(main.getByText(`main.py ${url}`)).toContainText("'da");
    await expect(main.locator('a[href*="main.py"], a[href*="\'da"]')).toHaveCount(0);
  });

  test("comments on a post, and the author is notified", async ({ page, browser }) => {
    const body = `Nice welcome! ${Date.now()}`;

    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("link", { name: WELCOME_POST.title }).first().click();
    // The comment editor loads when the box is opened (#156).
    await page.getByRole("button", { name: "Add a comment…" }).click();
    await page.getByRole("textbox", { name: "Comment" }).fill(body);
    await page.getByRole("button", { name: "Comment", exact: true }).click();

    await expect(page.getByRole("main").getByText(body)).toBeVisible();

    const ownerContext = await browser.newContext(as("owner"));
    const ownerPage = await ownerContext.newPage();
    await ownerPage.goto("/notifications");
    // The page can hold a hidden copy of the excerpt too; only the visible one counts.
    await expect(ownerPage.getByRole("main").getByText(body.slice(0, 40)).filter({ visible: true })).toBeVisible();
    await ownerContext.close();
  });

  test("upvotes and un-upvotes a post", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    const card = page.getByRole("article").filter({ hasText: WELCOME_POST.title });
    const upvote = card.getByRole("button", { name: "Upvote" });

    await upvote.click();
    await expect(upvote).toHaveAttribute("aria-pressed", "true");
    // The button shows the vote at once and stays disabled until it is saved.
    await expect(upvote).toBeEnabled();
    await page.reload();
    await expect(card.getByRole("button", { name: "Upvote" })).toHaveAttribute("aria-pressed", "true");

    await card.getByRole("button", { name: "Upvote" }).click();
    await expect(card.getByRole("button", { name: "Upvote" })).toHaveAttribute("aria-pressed", "false");
    await expect(upvote).toBeEnabled();
  });

  test("double-clicking a photo upvotes once, and a second double-click leaves the vote (#109)", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    const card = page.getByRole("article").filter({ hasText: PHOTO_POST.title });
    const upvote = card.getByRole("button", { name: "Upvote" });
    const photo = card.getByRole("button", { name: "View photo 1 full screen" });
    await expect(upvote).toHaveAttribute("aria-pressed", "false");

    await photo.dblclick();
    await expect(upvote).toHaveAttribute("aria-pressed", "true");
    // A double-click doesn't open the viewer.
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await photo.dblclick();
    await expect(upvote).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(card.getByRole("button", { name: "Upvote" })).toHaveAttribute("aria-pressed", "true");

    // A single click still opens the photo full screen.
    await card.getByRole("button", { name: "View photo 1 full screen" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("double-clicking a card's empty space upvotes it; double-clicking its text selects instead (#109)", async ({ page }) => {
    const title = `Empty space post ${Date.now()}`;
    await page.goto(`/communities/${COMMUNITY.name}`);
    await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
    await page.getByRole("textbox", { name: "Post title" }).fill(title);
    await page.getByRole("textbox", { name: "Post body" }).fill("Select these words.");
    await page.getByRole("button", { name: "Post", exact: true }).click();

    // In the feed: the gap in the action bar, between the comments link and Share.
    const card = page.getByRole("article").filter({ hasText: title });
    const upvote = card.getByRole("button", { name: "Upvote" });
    const gap = async (scope: typeof card) => {
      const comments = (await scope.getByRole("link", { name: /comments/ }).first().boundingBox())!;
      const share = (await scope.getByRole("button", { name: "Share" }).boundingBox())!;
      return { x: (comments.x + comments.width + share.x) / 2, y: share.y + share.height / 2 };
    };
    // Authors start with their own upvote: take it back first.
    await upvote.click();
    await expect(upvote).toHaveAttribute("aria-pressed", "false");
    const spot = await gap(card);
    await page.mouse.dblclick(spot.x, spot.y);
    await expect(upvote).toHaveAttribute("aria-pressed", "true");
    await page.mouse.dblclick(spot.x, spot.y);
    await expect(upvote).toHaveAttribute("aria-pressed", "true");

    // On its page, a double-click on the text selects a word and doesn't vote.
    await card.getByRole("link", { name: title }).click();
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    const post = page.getByRole("article").first();
    const pageUpvote = post.getByRole("button", { name: "Upvote" });
    await pageUpvote.click();
    await expect(pageUpvote).toHaveAttribute("aria-pressed", "false");
    await post.getByText("Select these words.").dblclick({ position: { x: 12, y: 10 } });
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString().trim())).toBeTruthy();
    await page.waitForTimeout(300);
    await expect(pageUpvote).toHaveAttribute("aria-pressed", "false");

    const pageSpot = await gap(post);
    await page.mouse.dblclick(pageSpot.x, pageSpot.y);
    await expect(pageUpvote).toHaveAttribute("aria-pressed", "true");
  });

  test.describe("on a touch screen", () => {
    test.use({ hasTouch: true });

    test("double-tapping a text post's text upvotes it once (#109)", async ({ page }) => {
      const title = `Tap post ${Date.now()}`;
      await page.goto(`/communities/${COMMUNITY.name}`);
      await page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }).click();
      await page.getByRole("textbox", { name: "Post title" }).fill(title);
      await page.getByRole("textbox", { name: "Post body" }).fill("Double-tap this text.");
      await page.getByRole("button", { name: "Post", exact: true }).click();
      await page.getByRole("article").filter({ hasText: title }).getByRole("link", { name: title }).click();
      await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();

      const upvote = page.getByRole("main").getByRole("button", { name: "Upvote" }).first();
      const box = (await page.getByRole("main").getByText("Double-tap this text.").boundingBox())!;
      const doubleTap = async () => {
        await page.touchscreen.tap(box.x + 20, box.y + box.height / 2);
        await page.touchscreen.tap(box.x + 20, box.y + box.height / 2);
      };

      // Next sends one vote after another, so each has to be stored before the page loads again (#674).
      const storedVotes = async () =>
        (await query<{ voteValue: number }>(`SELECT v."voteValue" FROM "PostVote" v JOIN "Post" p ON p.id = v."postId" WHERE p.title = $1`, [title])).map((v) => v.voteValue);

      // Authors start with their own upvote: take it back first.
      await expect(upvote).toHaveAttribute("aria-pressed", "true");
      await upvote.click();
      await expect(upvote).toHaveAttribute("aria-pressed", "false");
      await expect.poll(storedVotes).toEqual([]);
      await doubleTap();
      await expect(upvote).toHaveAttribute("aria-pressed", "true");
      await doubleTap();
      await expect.poll(storedVotes).toEqual([1]);
      await page.reload();
      await expect(page.getByRole("main").getByRole("button", { name: "Upvote" }).first()).toHaveAttribute("aria-pressed", "true");
    });
  });

  test("saves a post, finds it on the Saved page, and unsaves it there (#108)", async ({ page }) => {
    await page.goto(`/communities/${COMMUNITY.name}`);
    const card = page.getByRole("article").filter({ hasText: WELCOME_POST.title });
    await card.getByRole("button", { name: "Save", exact: true }).click();
    await expect(card.getByRole("button", { name: "Saved", exact: true })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Saved" }).click();
    await expect(page).toHaveURL(/\/saved$/);
    await expect(page.getByRole("heading", { name: "Saved", level: 1 })).toBeVisible();

    const saved = page.getByRole("article").filter({ hasText: WELCOME_POST.title });
    await expect(saved).toBeVisible();
    await saved.getByRole("button", { name: "Saved", exact: true }).click();
    await expect(saved).toHaveCount(0);
    await expect(page.getByText("No saved posts yet")).toBeVisible();

    await page.reload();
    // Right after a load, React can still hold a hidden copy of the streamed page.
    await expect(visible(page.getByText("No saved posts yet"))).toBeVisible();
  });
});
