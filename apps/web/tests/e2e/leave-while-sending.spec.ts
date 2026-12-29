import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { NETWORK_MESSAGE } from "@aresocial/shared/request-errors";
import { expectSamePage, holdActions, open } from "./broken-requests";
import { USERS } from "./data";
import { idOf, query } from "./db";
import { as, expect, test, toast, visible } from "./fixtures";
import { newUser } from "./new-user";

/** #674: Back and links open the other page at once, also while a request is on its way. */

async function makeClub({ joined = true } = {}) {
  const club = { id: randomUUID(), name: `lv_${randomUUID().slice(0, 8)}` };
  const ownerId = await idOf("User", "username", USERS.owner.username);
  const memberId = await idOf("User", "username", USERS.member.username);
  await query(`INSERT INTO "Community" (id, name, "ownerId") VALUES ($1, $2, $3)`, [club.id, club.name, ownerId]);
  for (const id of joined ? [ownerId, memberId] : [ownerId])
    await query(`INSERT INTO "CommunityMember" ("userId", "communityId") VALUES ($1, $2)`, [id, club.id]);
  return { ...club, ownerId, memberId };
}
type Club = Awaited<ReturnType<typeof makeClub>>;

async function makePost(club: Club, userId = club.ownerId) {
  const post = { id: randomUUID(), title: `Leaving ${club.name}` };
  await query(
    `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "updatedAt") VALUES ($1, $2, $3, $4, 'Some text.', 'PUBLISHED', now())`,
    [post.id, club.id, userId, post.title]
  );
  return { ...post, path: `/communities/${club.name}/comments/${post.id}/leaving` };
}

async function makeEvent(club: Club) {
  const post = await makePost(club);
  await query(
    `INSERT INTO "Event" (id, "communityId", "creatorId", "postId", title, "startTime", "endTime")
     VALUES ($1, $2, $3, $4, $5, now() + interval '2 days', now() + interval '3 days')`,
    [randomUUID(), club.id, club.ownerId, post.id, post.title]
  );
  return post;
}

/** Opens a page like a link does, without loading the document again. */
async function goInside(page: Page, path: string) {
  await page.evaluate((to) => (window as unknown as { next: { router: { push(to: string): void } } }).next.router.push(to), path);
  await expect(page).toHaveURL(new RegExp(`${path}(/|\\?|$)`));
}

const START = "/communities";
const startHeading = (page: Page) => page.getByRole("main").getByRole("heading", { name: "Communities", level: 1 });
const card = (page: Page) => page.getByRole("main").getByRole("article").first();
const upvote = (at: Locator) => at.getByRole("button", { name: "Upvote" }).first();

type Case = { what: string; user: "owner" | "member"; path: () => Promise<string>; /** What has to load before the requests are held. */ ready?: (page: Page) => Promise<void>; send: (page: Page) => Promise<void> };

const cases: Case[] = [
  {
    what: "a vote",
    user: "member",
    path: async () => (await makePost(await makeClub())).path,
    send: (page) => upvote(card(page)).click(),
  },
  {
    what: "a save",
    user: "member",
    path: async () => (await makePost(await makeClub())).path,
    send: (page) => card(page).getByRole("button", { name: "Save", exact: true }).click(),
  },
  {
    what: "an RSVP",
    user: "member",
    path: async () => (await makeEvent(await makeClub())).path,
    send: (page) => card(page).getByRole("button", { name: "RSVP", exact: true }).click(),
  },
  {
    what: "joining a community",
    user: "member",
    path: async () => `/communities/${(await makeClub({ joined: false })).name}`,
    send: (page) => visible(page.getByRole("main").getByRole("button", { name: /^Join/ })).click(),
  },
  {
    what: "a moderation action",
    user: "owner",
    path: async () => {
      const club = await makeClub();
      await makePost(club, club.memberId);
      return `/communities/${club.name}/moderation`;
    },
    ready: async (page) => {
      await page.getByRole("tab", { name: "Posts" }).click();
      await expect(page.getByRole("tabpanel").getByRole("button", { name: "Pin", exact: true })).toBeVisible();
    },
    send: (page) => page.getByRole("tabpanel").getByRole("button", { name: "Pin", exact: true }).click(),
  },
  {
    what: "a settings change",
    user: "member",
    path: async () => "/settings/privacy",
    send: (page) => visible(page.getByRole("main").getByRole("switch")).click(),
  },
  {
    what: "deleting a post",
    user: "member",
    path: async () => {
      const club = await makeClub();
      return (await makePost(club, club.memberId)).path;
    },
    send: deletePost,
  },
];

async function deletePost(page: Page) {
  await card(page).getByRole("button", { name: "Post options" }).click();
  await page.getByRole("menuitem", { name: "Delete post" }).click();
  await page.getByRole("dialog", { name: "Delete post?" }).getByRole("button", { name: "Delete", exact: true }).click();
}

for (const { what, user, path, ready, send } of cases) {
  test.describe(`${what} on its way`, () => {
    test.use(as(user));

    test("doesn't hold back Back", async ({ page }) => {
      await open(page, START);
      await goInside(page, await path());
      await ready?.(page);
      const { waiting } = await holdActions(page);
      await send(page);
      await waiting;
      await page.goBack();
      await expect(startHeading(page)).toBeVisible();
      await expectSamePage(page);
    });

    test("doesn't hold back a link", async ({ page }) => {
      await open(page, await path());
      await ready?.(page);
      const { waiting } = await holdActions(page);
      await send(page);
      await waiting;
      // An open sheet covers the page's links, so this one is followed like the keyboard does.
      await page.locator(`a[href="/"]`).first().dispatchEvent("click");
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole("button", { name: "What's on your mind?" })).toBeVisible();
      await expectSamePage(page);
    });
  });
}

test.describe("your vote on its way", () => {
  test.use(as("member"));

  async function leaveWithVote(page: Page) {
    const club = await makeClub();
    const post = await makePost(club);
    await open(page, `/communities/${club.name}`);
    const held = await holdActions(page);
    await upvote(card(page)).click();
    await held.waiting;
    await card(page).getByRole("link", { name: post.title }).click();
    await expect(page.getByRole("heading", { name: post.title, level: 1 })).toBeVisible();
    return { ...held, post };
  }
  const expectVote = async (page: Page, pressed: boolean, sending: boolean) => {
    await expect(upvote(card(page))).toHaveAttribute("aria-pressed", String(pressed));
    await expect(upvote(card(page)))[sending ? "toBeDisabled" : "toBeEnabled"]();
  };

  test("shows on the next page and after Back, and can't be pressed again until it is stored", async ({ page }) => {
    const { release, post } = await leaveWithVote(page);
    await expectVote(page, true, true);
    await page.goBack();
    await expect(page.getByRole("heading", { name: post.title, level: 1 })).toHaveCount(0);
    await expectVote(page, true, true);
    release();
    await expectVote(page, true, false);
    expect(await query(`SELECT 1 FROM "PostVote" WHERE "postId" = $1`, [post.id])).toHaveLength(1);
  });

  test("is undone with a message when it fails after you left", async ({ page }) => {
    const { release } = await leaveWithVote(page);
    await expectVote(page, true, true);
    release("lose");
    await expect(toast(page, NETWORK_MESSAGE).first()).toBeVisible();
    await expectVote(page, false, false);
    await page.goBack();
    await expectVote(page, false, false);
  });
});

test.describe("a late answer", () => {
  test.use(as("member"));

  test("about a deleted post leaves you on the page you opened", async ({ page }) => {
    const club = await makeClub();
    const post = await makePost(club, club.memberId);
    await open(page, START);
    await goInside(page, post.path);
    const { waiting, release } = await holdActions(page);
    await deletePost(page);
    await waiting;
    await page.goBack();
    await expect(startHeading(page)).toBeVisible();
    release();
    await expect(toast(page, "Post deleted")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveURL(new RegExp(`${START}$`));
    await expect(startHeading(page)).toBeVisible();
  });
});

test.describe("a form that fails after you left", () => {
  test.describe("as a member", () => {
    test.use(as("member"));

    test("says that a report wasn't sent, on the page you opened", async ({ page }) => {
      const post = await makePost(await makeClub());
      await open(page, START);
      await goInside(page, post.path);
      await card(page).getByRole("button", { name: "Post options" }).click();
      await page.getByRole("menuitem", { name: "Report post" }).click();
      const sheet = page.getByRole("dialog", { name: "Report post" });
      await sheet.getByRole("button", { name: /Spam/ }).click();
      await sheet.getByRole("textbox").fill("Posted everywhere");
      const { waiting, release } = await holdActions(page);
      await sheet.getByRole("button", { name: "Send report" }).click();
      await waiting;
      await page.goBack();
      await expect(startHeading(page)).toBeVisible();
      release("lose");
      await expect(toast(page, `Your report wasn't sent. ${NETWORK_MESSAGE}`).first()).toBeVisible();
      await expect(startHeading(page)).toBeVisible();
    });
  });

  test.describe("as an owner", () => {
    test.use(as("owner"));

    async function sendInvite(page: Page) {
      const club = await makeClub();
      await open(page, START);
      await goInside(page, `/communities/${club.name}`);
      const username = visible(page.getByLabel("Username to invite"));
      await username.fill(USERS.outsider.username);
      const held = await holdActions(page);
      await visible(page.getByRole("button", { name: "Invite", exact: true })).click();
      await held.waiting;
      return { ...held, username };
    }

    test("says that an invite wasn't sent, on the page you opened", async ({ page }) => {
      const { release } = await sendInvite(page);
      await page.goBack();
      await expect(startHeading(page)).toBeVisible();
      release("lose");
      await expect(toast(page, `Your invite wasn't sent. ${NETWORK_MESSAGE}`).first()).toBeVisible();
    });

    test("shows the error only in the form while you're still there", async ({ page }) => {
      const { release, username } = await sendInvite(page);
      release("lose");
      await expect(visible(page.getByText(NETWORK_MESSAGE, { exact: true }))).toBeVisible();
      await expect(username).toHaveValue(USERS.outsider.username);
      await expect(page.getByText("Your invite wasn't sent.", { exact: false })).toHaveCount(0);
    });
  });
});

test.describe("a button", () => {
  test.use(as("member"));

  // Other specs expect the member to have blocked nobody.
  test.afterEach(async () => {
    await query(`DELETE FROM "UserBlock" WHERE "blockerId" = $1`, [await idOf("User", "username", USERS.member.username)]);
  });

  test("stays disabled until the page shows what changed", async ({ page }) => {
    const other = await newUser();
    await open(page, `/u/${other.username}`);
    let show = () => {};
    const held = new Promise<void>((resolve) => (show = resolve));
    // The page is asked again after the block is stored.
    await page.route("**/*", async (route) => {
      const headers = route.request().headers();
      if (headers["rsc"] && !headers["next-router-prefetch"] && !headers["next-action"]) await held;
      await route.fallback();
    });
    await page.getByRole("button", { name: `Block u/${other.username}` }).click();
    const block = page.getByRole("button", { name: `Tap again to block u/${other.username}` });
    await block.click();
    await expect(toast(page, `Blocked u/${other.username}`)).toBeVisible();
    await expect(page.getByRole("button", { name: /block/i }).and(page.locator(":enabled"))).toHaveCount(0);
    show();
    await expect(visible(page.getByRole("button", { name: /Unblock/ }))).toBeEnabled();
  });
});
