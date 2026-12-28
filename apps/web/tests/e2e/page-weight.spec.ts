import { gzipSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { slugify } from "@/lib/utils";
import { EDITOR_CODE } from "./broken-requests";
import { COMMUNITY, USERS, WELCOME_POST } from "./data";
import { one } from "./db";
import { as, expect, test } from "./fixtures";

/**
 * Pages for reading stay light (#422): they load no text editor, and their
 * scripts stay under a limit. A limit is about 10% above the size it was set
 * at. When a page grows for a good reason, raise its limit in the same pull
 * request and say why there.
 */

/** Compressed kilobytes of the scripts a page asks for. */
const LIMITS = {
  home: 445,
  community: 447,
  post: 448,
  profile: 446,
  search: 443,
  saved: 436,
};
type PageName = keyof typeof LIMITS;

async function pathOf(name: PageName) {
  if (name === "post") {
    const { id } = await one<{ id: string }>(`SELECT id FROM "Post" WHERE title = $1`, [WELCOME_POST.title]);
    // Its full address: the short one forwards here from an almost empty page.
    return `/communities/${COMMUNITY.name}/comments/${id}/${slugify(WELCOME_POST.title)}`;
  }
  return {
    home: "/",
    community: `/communities/${COMMUNITY.name}`,
    profile: `/u/${USERS.owner.username}`,
    search: `/search?q=${COMMUNITY.name}`,
    saved: "/saved",
  }[name];
}

const isScript = (url: string) => /\/_next\/static\/[^?]*\.js/.test(url);

/** Every script the browser loads from now on, also for links it prepares. */
function collectScripts(page: Page) {
  const scripts = new Map<string, Promise<string>>();
  page.on("response", (response) => {
    if (isScript(response.url())) scripts.set(response.url(), response.text());
  });
  return async () => {
    await page.waitForLoadState("networkidle");
    return Promise.all([...scripts].map(async ([url, text]) => ({ url, code: await text })));
  };
}

const withEditor = (scripts: { url: string; code: string }[]) => scripts.filter(({ code }) => code.includes(EDITOR_CODE)).map(({ url }) => url);

/** The scripts named in the page itself, so links to other pages don't count. */
async function pageWeight(page: Page, html: string) {
  const names = new Set(html.match(/static\/[^"'\\\s?]+\.js/g));
  const sizes = await Promise.all(
    [...names].map(async (name) => {
      const response = await page.request.get(`/_next/${name}`);
      expect(response.ok(), name).toBe(true);
      return gzipSync(await response.body()).length;
    })
  );
  return Math.round(sizes.reduce((sum, size) => sum + size, 0) / 1024);
}

for (const who of ["guest", "member"] as const) {
  test.describe(`as a ${who}`, () => {
    if (who === "member") test.use(as("member"));

    for (const name of Object.keys(LIMITS) as PageName[]) {
      if (who === "guest" && name === "saved") continue; // only for members

      test(`the ${name} page loads no editor and stays light`, async ({ page }) => {
        const scripts = collectScripts(page);
        const response = await page.goto(await pathOf(name));
        const weight = await pageWeight(page, await response!.text());
        expect.soft(withEditor(await scripts())).toEqual([]);
        expect(weight).toBeGreaterThan(0);
        expect(weight, "KB of scripts").toBeLessThanOrEqual(LIMITS[name]);
      });
    }
  });
}

test.describe("as a member who writes", () => {
  test.use(as("member"));

  test("the editor's code is still recognised", async ({ page }) => {
    const scripts = collectScripts(page);
    await page.goto("/");
    await page.getByRole("button", { name: "What's on your mind?" }).click();
    await expect(page.getByRole("textbox", { name: "Post title" })).toBeVisible();
    expect(withEditor(await scripts())).not.toEqual([]);
  });
});
