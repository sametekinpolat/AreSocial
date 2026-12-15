import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  canSuggest,
  communityFromPath,
  normalizeQuery,
  searchHref,
  suggestOptions,
  suggestUrl,
} from "@/lib/search/suggest";
import { SEARCH_LIMITS } from "@aresocial/shared/validations/search";

const auth = vi.fn();
let requestHeaders = new Headers();
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));
const searchSuggestions = vi.fn();
vi.mock("@/auth", () => ({ auth: () => auth() }));
vi.mock("@/lib/services/search", () => ({
  searchSuggestions: (...args: unknown[]) => searchSuggestions(...args),
}));

const { GET } = await import("@/app/api/search/suggest/route");

describe("quick search helpers", () => {
  it("normalizes the query like the server and needs the minimum length", () => {
    expect(normalizeQuery("  chess   club ")).toBe("chess club");
    expect(normalizeQuery("x".repeat(SEARCH_LIMITS.queryMax + 20))).toHaveLength(SEARCH_LIMITS.queryMax);
    expect(canSuggest("a".repeat(SEARCH_LIMITS.queryMin - 1))).toBe(false);
    expect(canSuggest("a".repeat(SEARCH_LIMITS.queryMin))).toBe(true);
  });

  it("builds search and suggest URLs with an optional scope", () => {
    expect(searchHref("a & b")).toBe("/search?q=a+%26+b");
    expect(searchHref("chess", "club")).toBe("/search?q=chess&community=club");
    expect(suggestUrl("chess")).toBe("/api/search/suggest?q=chess");
  });

  it("reads the community from its pages only", () => {
    expect(communityFromPath("/communities/chess_club")).toBe("chess_club");
    expect(communityFromPath("/communities/chess_club/comments/abc/title")).toBe("chess_club");
    expect(communityFromPath("/communities")).toBeNull();
    expect(communityFromPath("/u/someone")).toBeNull();
    expect(communityFromPath("/communities/%E0%A4%A")).toBeNull();
    expect(communityFromPath("/communities/bad%20name")).toBeNull();
  });

  it("lists the scope first, then communities, people, posts and See all", () => {
    const options = suggestOptions("ch", "club", {
      communities: [{ name: "chess", isNsfw: false, memberCount: 3 }],
      users: [{ username: "chad", name: null, image: null }],
      posts: [{ id: "p1", communityName: "chess", title: [{ text: "Chess", match: true }, { text: " night!", match: false }] }],
    });
    expect(options.map((o) => [o.kind, o.href])).toEqual([
      ["scoped", "/search?q=ch&community=club"],
      ["community", "/communities/chess"],
      ["user", "/u/chad"],
      ["post", "/communities/chess/comments/p1/chess_night"],
      ["all", "/search?q=ch"],
    ]);
    expect(suggestOptions("ch", null, null).map((o) => o.kind)).toEqual(["all"]);
  });
});

describe("GET /api/search/suggest", () => {
  const request = (query: string, headers: Record<string, string> = {}) => {
    requestHeaders = new Headers(headers);
    return new NextRequest(`http://localhost/api/search/suggest${query}`, { headers });
  };

  beforeEach(() => {
    auth.mockReset();
    searchSuggestions.mockReset();
  });

  it("passes the parsed parameters, viewer and IP, and is never cached publicly", async () => {
    auth.mockResolvedValue({ user: { id: "u1" } });
    const data = { communities: [], users: [], posts: [] };
    searchSuggestions.mockResolvedValue({ ok: true, message: "", data });

    const res = await GET(request("?q=%20chess%20&community=club&q=other", { "x-forwarded-for": "10.1.2.3" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(data);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(searchSuggestions).toHaveBeenCalledWith(
      expect.objectContaining({ q: "chess", community: "club" }),
      { viewerId: "u1", ip: "10.1.2.3" }
    );
  });

  it("lets signed-out visitors search", async () => {
    auth.mockResolvedValue(null);
    searchSuggestions.mockResolvedValue({ ok: true, message: "", data: { communities: [], users: [], posts: [] } });
    await GET(request("?q=chess"));
    expect(searchSuggestions).toHaveBeenCalledWith(expect.anything(), { viewerId: null, ip: "127.0.0.1" });
  });

  it("turns the rate limit into a 429", async () => {
    auth.mockResolvedValue(null);
    searchSuggestions.mockResolvedValue({ ok: false, code: "RATE_LIMITED", error: "Slow down" });
    const res = await GET(request("?q=chess"));
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeTruthy();
    expect(await res.json()).toEqual({ error: "Slow down" });
  });

  it("answers 500 without details when the service throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    auth.mockResolvedValue(null);
    searchSuggestions.mockRejectedValue(new Error("db down"));
    const res = await GET(request("?q=chess"));
    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});
