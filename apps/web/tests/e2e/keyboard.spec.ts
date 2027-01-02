import type { Locator, Page } from "@playwright/test";
import { DISCARD_QUESTIONS } from "@aresocial/shared/composer";
import { COMMENT_LIMITS } from "@aresocial/shared/validations/post";
import { EDITOR_CODE, holdActions, holdScripts, open } from "./broken-requests";
import { COMMUNITY, USERS } from "./data";
import { query } from "./db";
import { as, expect, test, toast } from "./fixtures";
import { makePost } from "./make-post";
import { signedIn } from "./new-user";

/** #424: the shared controls work with the keyboard alone, and screen readers aren't flooded. */

test.use(as("member"));

const main = (page: Page) => page.getByRole("main");
const closedBox = (page: Page) => page.getByRole("button", { name: "Add a comment…" });
const commentBox = (page: Page) => page.getByRole("textbox", { name: "Comment", exact: true });
const replyBox = (page: Page) => page.getByRole("textbox", { name: "Reply" });
/** The first comment's own button; the reply form has one with the same name after it. */
const replyButton = (page: Page) => main(page).getByRole("button", { name: "Reply", exact: true }).first();

test.describe("the page's frame", () => {
  test("the first Tab offers to skip to the content", async ({ page }) => {
    await open(page, "/");
    const link = page.getByRole("link", { name: "Skip to content" });
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 1 });

    await page.keyboard.press("Enter");
    await expect(main(page)).toBeFocused();
    await expect(page).toHaveURL("/");
    await page.keyboard.press("Tab");
    await expect(main(page).locator(":focus")).toHaveCount(1);
    // A click on empty space doesn't focus the page's content (#420).
    await expect(main(page)).not.toHaveAttribute("tabindex");
  });

  test("Tab passes a hidden sidebar", async ({ page }) => {
    await open(page, "/");
    const sidebar = page.locator("aside[aria-label=Sidebar]");
    // The last stop in the top bar.
    const account = page.getByRole("button", { name: "Account menu" });
    await page.getByRole("button", { name: "Hide sidebar" }).press("Enter");
    await account.focus();
    await page.keyboard.press("Tab");
    await expect(main(page).locator(":focus")).toHaveCount(1);

    await page.getByRole("button", { name: "Show sidebar" }).press("Enter");
    await account.focus();
    await page.keyboard.press("Tab");
    await expect(sidebar.locator(":focus")).toHaveCount(1);
  });
});

test.describe("the comment box", () => {
  test("Tab goes past it, Enter and Space open it, and closing it returns the focus", async ({ page }) => {
    const post = await makePost();
    await open(page, `/posts/${post.id}`);
    const closed = closedBox(page);
    const box = commentBox(page);
    /** Open, with the cursor inside and nothing typed by the key that opened it. */
    const expectOpen = async () => {
      await expect(box).toBeFocused();
      await expect(box.locator("p")).toHaveCount(1);
      await expect(box).toHaveText("");
    };

    await closed.focus();
    await page.keyboard.press("Tab");
    await expect(closed).not.toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(closed).toBeFocused();
    await expect(box).toHaveCount(0);

    await page.keyboard.press("Enter");
    await expectOpen();
    await page.keyboard.press("Escape");
    await expect(closed).toBeFocused();

    await page.keyboard.press("Space");
    await expectOpen();
    await main(page).getByRole("button", { name: "Cancel", exact: true }).press("Enter");
    await expect(closed).toBeFocused();
    await expect(box).toHaveCount(0);

    await page.keyboard.press("Enter");
    await expectOpen();
    await page.keyboard.type("Typed without a mouse");
    await page.keyboard.press("Control+Enter");
    await expect(toast(page, "Comment posted")).toBeVisible();
    await expect(closed).toBeFocused();
    await expect(box).toHaveCount(0);
  });

  test("a reply returns the focus to Reply", async ({ page }) => {
    const post = await makePost();
    await open(page, `/posts/${post.id}`);
    const reply = replyButton(page);
    await reply.press("Enter");
    await expect(replyBox(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(replyBox(page)).toHaveCount(0);
    await expect(reply).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(replyBox(page)).toBeFocused();
    await page.keyboard.type("A reply");
    await page.keyboard.press("Control+Enter");
    await expect(toast(page, "Reply posted")).toBeVisible();
    await expect(replyBox(page)).toHaveCount(0);
    await expect(reply).toBeFocused();
  });

  test("an edit returns the focus to the comment's menu", async ({ page }) => {
    const post = await makePost();
    await open(page, `/posts/${post.id}`);
    const more = page.getByRole("button", { name: "More comment actions" });
    const box = page.getByRole("textbox", { name: "Edit comment" });
    const edit = async () => {
      await more.click();
      await page.getByRole("menuitem", { name: "Edit" }).click();
    };
    await edit();
    await box.press("Escape");
    await expect(more).toBeFocused();

    await edit();
    await box.fill("Changed");
    await box.press("Control+Enter");
    await expect(box).toHaveCount(0);
    await expect(main(page).getByText("Changed", { exact: true })).toBeVisible();
    await expect(more).toBeFocused();
  });

  test("posting leaves the focus alone when the writer moved on", async ({ page }) => {
    const post = await makePost();
    await open(page, `/posts/${post.id}`);
    let release = () => {};
    const moved = new Promise<void>((resolve) => (release = resolve));
    await closedBox(page).click();
    await commentBox(page).fill("Sent while reading on");
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (request.method() === "POST" && request.headers()["next-action"]) await moved;
      return route.fallback();
    });
    await commentBox(page).press("Control+Enter");
    await expect(page.getByRole("button", { name: "Posting…" })).toBeVisible();
    await replyButton(page).focus();
    release();
    await expect(toast(page, "Comment posted")).toBeVisible();
    await expect(closedBox(page)).toBeVisible();
    // The new comment is first in the list now, so not `replyButton`.
    await expect(page.getByRole("listitem").filter({ hasText: "First comment" }).getByRole("button", { name: "Reply", exact: true })).toBeFocused();
  });
});

test.describe("the character counter", () => {
  const max = COMMENT_LIMITS.bodyMax;
  const region = (page: Page) => page.locator("[data-slot=comment-editor] [aria-live]");

  /** Everything the counter says from now on. */
  async function listen(page: Page) {
    const said = await region(page).evaluateHandle((element) => {
      const said: string[] = [];
      new MutationObserver(() => {
        if (element.textContent) said.push(element.textContent);
      }).observe(element, { childList: true, characterData: true, subtree: true });
      return said;
    });
    return () => said.jsonValue();
  }

  test("speaks once near the limit, at it and over it", async ({ page }) => {
    const post = await makePost();
    await open(page, `/posts/${post.id}`);
    await closedBox(page).click();
    const box = commentBox(page);
    await expect(box).toBeFocused();
    const said = await listen(page);
    const steps: [length: number, message: string][] = [
      [max - 10, "10 characters left"],
      [max, "Character limit reached"],
      [max + 5, "5 characters over the limit"],
    ];
    await page.keyboard.type("Hello");
    for (const [length, message] of steps) {
      await box.fill("a".repeat(length));
      await expect(page.getByText(`${length}/${max}`, { exact: true })).toBeVisible();
      await expect(region(page)).toHaveText(message);
    }
    expect(await said()).toEqual(steps.map(([, message]) => message));
  });

  test("says nothing about text that was already there", async ({ page }) => {
    // Lets the test skip the counter's pause.
    await page.clock.install();
    const post = await makePost();
    await open(page, `/posts/${post.id}`);
    const reply = replyButton(page);
    await reply.click();
    await replyBox(page).fill("a".repeat(max - 10));
    await reply.click();
    await expect(replyBox(page)).toHaveCount(0);
    await reply.click();
    await expect(page.getByText(`${max - 10}/${max}`, { exact: true })).toBeVisible();
    const said = await listen(page);
    await page.clock.fastForward(2000);

    await replyBox(page).fill("a".repeat(max));
    await expect(region(page)).toHaveText("Character limit reached");
    expect(await said()).toEqual(["Character limit reached"]);
  });
});

test.describe("radio groups", () => {
  test("arrow keys pick the theme, and the group is one Tab stop", async ({ page }) => {
    await open(page, "/settings/preferences");
    const theme = main(page).getByRole("radiogroup", { name: "Theme" });
    const option = (name: string) => theme.getByRole("radio", { name });
    /** Radix moves the focus just after the key goes down, and picks while it's held, however briefly. */
    const arrowTo = async (name: string) => {
      await page.keyboard.down("ArrowRight");
      await expect(option(name)).toBeFocused();
      await page.keyboard.up("ArrowRight");
      await expect(option(name)).toBeChecked();
    };
    await option("Light").click();
    await arrowTo("Dark");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await arrowTo("Auto");

    await page.keyboard.press("Shift+Tab");
    await expect(theme.locator(":focus")).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(option("Auto")).toBeFocused();
  });

  test("the account menu's theme works with the arrow keys", async ({ page }) => {
    await open(page, "/");
    await page.getByRole("button", { name: "Account menu" }).press("Enter");
    const option = (name: string) => page.getByRole("menuitemradio", { name });
    await expect(page.getByRole("menuitem", { name: "View profile" })).toBeFocused();
    // The menu moves the focus just after each key, so every step waits for it.
    await page.keyboard.press("End");
    await expect(page.getByRole("menuitem", { name: "Log out" })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(option("Auto")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(option("Dark")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(option("Dark")).toBeChecked();
    await expect(page.locator("html")).toHaveClass(/dark/);
    // Still open; and back to what the other tests expect.
    await page.keyboard.press("ArrowDown");
    await expect(option("Auto")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(option("Auto")).toBeChecked();
    await expect(option("Auto")).toBeFocused();
  });
});

test.describe("sorts, filters and sections", () => {
  test("arrow keys only move in a sort; Enter picks, and focus stays", async ({ page }) => {
    await open(page, "/");
    const sorts = main(page).getByRole("radiogroup", { name: "Sort feed" });
    const [first, second] = [sorts.getByRole("radio").nth(0), sorts.getByRole("radio").nth(1)];
    await expect(first).toBeChecked();
    const address = page.url();

    await first.focus();
    await page.keyboard.press("ArrowRight");
    await expect(second).toBeFocused();
    await expect(first).toBeChecked();
    // The picked option again: nothing changes.
    await page.keyboard.press("ArrowLeft");
    await expect(first).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(first).toBeChecked();
    expect(page.url()).toBe(address);

    await page.keyboard.press("ArrowRight");
    await expect(second).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(second).toBeChecked();
    await expect(page).toHaveURL(/sort=/);
    await expect(second).toBeFocused();

    // One Tab stop, entered at the picked option.
    await page.keyboard.press("Shift+Tab");
    await expect(sorts.locator(":focus")).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(second).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(sorts.locator(":focus")).toHaveCount(0);
  });

  test("sections are tabs linked to their panel, and Space opens one", async ({ page }) => {
    await open(page, "/saved");
    const tab = (name: string) => main(page).getByRole("tab", { name });
    await expect(main(page).getByRole("tabpanel", { name: "Posts" })).toBeVisible();

    await tab("Posts").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab("Comments")).toBeFocused();
    await expect(tab("Posts")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Space");
    await expect(tab("Comments")).toHaveAttribute("aria-selected", "true");
    await expect(tab("Comments")).toBeFocused();
    const panel = main(page).getByRole("tabpanel", { name: "Comments" });
    await expect(panel).toBeVisible();
    await expect(tab("Comments")).toHaveAttribute("aria-controls", (await panel.getAttribute("id"))!);

    // A click shows no focus ring; the keyboard does.
    const ringed = main(page).locator('[role="tab"]:focus-visible');
    await expect(ringed).toHaveCount(1);
    await tab("Posts").click();
    await expect(tab("Posts")).toBeFocused();
    await expect(ringed).toHaveCount(0);
  });

  test("a profile's About is a tab on small screens only", async ({ page }) => {
    await open(page, `/u/${USERS.owner.username}?tab=about`);
    const tab = (name: string) => main(page).getByRole("tab", { name });
    await expect(tab("Posts")).toHaveAttribute("aria-selected", "true");
    await expect(tab("About")).toHaveCount(0);
    // The arrow keys skip it.
    await tab("Communities").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab("Posts")).toBeFocused();

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(tab("About")).toHaveAttribute("aria-selected", "true");
    await expect(main(page).getByRole("tabpanel", { name: "About" })).toContainText("Karma");
  });

  test("a community's columns are panels on small screens only", async ({ page }) => {
    await open(page, `/communities/${COMMUNITY.name}`);
    await expect(main(page).getByRole("radiogroup", { name: "Sort posts" })).toBeVisible();
    await expect(main(page).getByRole("tabpanel")).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(main(page).getByRole("tabpanel", { name: "Posts" })).toBeVisible();
    await expect(main(page).getByRole("tabpanel")).toHaveCount(1);
  });
});

test.describe("a choice that is saved at once", () => {
  // An account of its own: the seeded member's messages stay as they are.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("arrow keys only move in Who can message me; Enter and Space save", async ({ page }) => {
    await signedIn(page);
    await open(page, "/settings/privacy");
    const group = page.getByRole("radiogroup", { name: "Who can message me" });
    const options = group.getByRole("radio");
    const [first, second, third] = [options.nth(0), options.nth(1), options.nth(2)];
    let sent = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.headers()["next-action"]) sent++;
    });
    const expectSaved = async () => expect(group).toHaveAttribute("aria-busy", "false");

    await first.focus();
    await page.keyboard.press("ArrowDown");
    await expect(second).toBeFocused();
    await expect(first).toBeChecked();

    await page.keyboard.press("Enter");
    await expect(second).toBeChecked();
    await expectSaved();
    await expect(second).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(second).toBeChecked();

    await page.keyboard.press("ArrowDown");
    await expect(third).toBeFocused();
    await page.keyboard.press("Space");
    await expect(third).toBeChecked();
    await expectSaved();
    await expect(third).toBeFocused();
    // Moving, and pressing the picked option again, sent nothing.
    expect(sent).toBe(2);
  });
});

test.describe("the post composer", () => {
  const sheet = (page: Page) => page.getByRole("dialog", { name: "Create a post" });
  const title = (page: Page) => page.getByRole("textbox", { name: "Post title" });
  const homeBox = (page: Page) => page.getByRole("button", { name: "What's on your mind?" });
  const question = (page: Page) => page.getByRole("dialog", { name: DISCARD_QUESTIONS.post.title });
  const close = (page: Page) => sheet(page).getByRole("button", { name: "Close" });
  const postButton = (page: Page) => page.getByRole("button", { name: "Post", exact: true });
  const isInside = (page: Page) => sheet(page).evaluate((element) => element.contains(document.activeElement));
  /** More presses than the composer has stops, both ways. */
  const expectTabStays = async (page: Page) => {
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press(key);
        expect(await isInside(page), `${key} ${i + 1}`).toBe(true);
      }
    }
  };
  const pickCommunity = async (page: Page) => {
    await page.getByRole("button", { name: "Choose community" }).click();
    await page.getByRole("menuitem", { name: `c/${COMMUNITY.name}` }).click();
  };

  test.describe("full screen on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("Tab stays inside, and Escape closes it when nothing is written", async ({ page }) => {
      await open(page, "/");
      await homeBox(page).press("Enter");
      await expect(title(page)).toBeFocused();
      await expectTabStays(page);
      await page.keyboard.press("Escape");
      await expect(sheet(page)).toHaveCount(0);
      await expect(homeBox(page)).toBeFocused();

      await homeBox(page).press("Enter");
      await close(page).press("Enter");
      await expect(homeBox(page)).toBeFocused();
    });

    test("Tab stays inside while the editor loads, which then takes the focus", async ({ page }) => {
      const release = await holdScripts(page, EDITOR_CODE);
      await page.goto("/");
      await homeBox(page).press("Enter");
      await expect(sheet(page)).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(sheet(page)).toBeFocused();
      release();
      await expect(title(page)).toBeFocused();
    });

    test("Escape asks about a written post, and closes only what is open in front", async ({ page }) => {
      await open(page, "/");
      await homeBox(page).press("Enter");
      await title(page).fill("Half a thought");

      await page.getByRole("button", { name: "Choose community" }).press("Enter");
      await expect(page.getByRole("menu")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
      await expect(question(page)).toHaveCount(0);

      await page.getByRole("textbox", { name: "Post body" }).click();
      await page.getByRole("button", { name: "Link", exact: true }).click();
      const link = page.getByRole("textbox", { name: "Link", exact: true });
      // Its second field: the composer doesn't pull the focus back while the box opens.
      await expect(link).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(link).toHaveCount(0);
      await expect(question(page)).toHaveCount(0);

      await title(page).press("Escape");
      await expect(question(page)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(question(page)).toHaveCount(0);
      await expect(title(page)).toHaveValue("Half a thought");
      await expect(title(page)).toBeFocused();

      await page.keyboard.press("Escape");
      await question(page).getByRole("button", { name: "Discard" }).press("Enter");
      await expect(sheet(page)).toHaveCount(0);
      await expect(homeBox(page)).toBeFocused();
    });

    test("while posting, Tab stays inside and Escape does nothing; then the focus returns", async ({ page }) => {
      const name = "Posted from a phone's keyboard";
      try {
        await open(page, "/");
        await homeBox(page).press("Enter");
        await title(page).fill(name);
        await pickCommunity(page);
        const held = await holdActions(page);
        await postButton(page).press("Enter");
        await expect(page.getByRole("button", { name: "Posting…" })).toBeVisible();
        await expectTabStays(page);
        await page.keyboard.press("Escape");
        await expect(sheet(page)).toBeVisible();
        await expect(question(page)).toHaveCount(0);
        held.release();
        await expect(sheet(page)).toHaveCount(0);
        await expect(homeBox(page)).toBeFocused();
      } finally {
        await query(`DELETE FROM "Post" WHERE title = $1`, [name]);
      }
    });
  });

  const boxes: Record<string, { path: string; box: (page: Page) => Locator }> = {
    "the home page": { path: "/", box: homeBox },
    "a community page": {
      path: `/communities/${COMMUNITY.name}`,
      box: (page) => page.getByRole("button", { name: `Share something with c/${COMMUNITY.name}` }),
    },
  };
  for (const [place, { path, box }] of Object.entries(boxes)) {
    test(`Cancel and posting return the focus on ${place}, unless the writer moved on`, async ({ page }) => {
      const name = `Posted with the keyboard on ${place}`;
      const write = async () => {
        await box(page).press("Enter");
        await title(page).fill(name);
        if (path === "/" && (await page.getByRole("button", { name: "Choose community" }).count())) await pickCommunity(page);
      };
      try {
        await open(page, path);
        await box(page).press("Enter");
        await expect(title(page)).toBeFocused();
        await main(page).getByRole("button", { name: "Cancel", exact: true }).press("Enter");
        await expect(box(page)).toBeFocused();

        await write();
        await postButton(page).press("Enter");
        await expect(title(page)).toHaveCount(0);
        await expect(box(page)).toBeFocused();

        await write();
        const held = await holdActions(page);
        await postButton(page).press("Enter");
        await expect(page.getByRole("button", { name: "Posting…" })).toBeVisible();
        const elsewhere = page.getByRole("button", { name: "Account menu" });
        await elsewhere.focus();
        held.release();
        await expect(title(page)).toHaveCount(0);
        await expect(box(page)).toBeVisible();
        await expect(elsewhere).toBeFocused();
      } finally {
        await query(`DELETE FROM "Post" WHERE title = $1`, [name]);
      }
    });
  }
});
