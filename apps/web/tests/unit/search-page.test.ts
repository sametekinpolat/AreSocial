import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { parseSearchParams } from "@aresocial/shared/validations/search";
import type { SearchResults } from "@/lib/services/search";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => "/search" }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "unauthenticated", data: null }) }));
// The cards bring server code with them, and aren't what is tested here.
vi.mock("@/components/post/post-card", () => ({ PostCard: () => null }));
vi.mock("@/components/community/community-card", () => ({ CommunityCard: () => null }));
vi.mock("@/components/auth/auth-prompt", () => ({ AuthPrompt: () => null }));

const { SearchPageClient } = await import("@/components/search/search-page-client");

/** The search page's totals (#389), rendered as markup. */

function page(more: Partial<SearchResults["more"]>) {
  const results = {
    query: "ka",
    sort: "relevance",
    type: "posts",
    items: [],
    total: 200,
    page: 1,
    pageCount: 10,
    counts: { posts: 200, comments: 200, communities: 0, users: 3 },
    more: { posts: false, comments: false, communities: false, users: false, ...more },
    community: null,
    operators: [],
  } as SearchResults;
  const html = renderToStaticMarkup(createElement(SearchPageClient, { params: parseSearchParams({ q: "ka" }), results, asOf: 0, error: null }));
  return html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
}

describe("search page totals", () => {
  it("shows 200+ on the tabs and in the summary when there are more", () => {
    const text = page({ posts: true });
    expect(text).toContain("200+ results for “ka”");
    expect(text).toContain("|Posts|200+|Comments|200|Communities|0|People|3|");
  });

  it("shows the exact number otherwise", () => {
    const text = page({});
    expect(text).toContain("200 results for “ka”");
    expect(text).not.toContain("200+");
  });
});
