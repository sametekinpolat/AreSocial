import { describe, expect, it } from "vitest";
import {
  escapeLike,
  HIGHLIGHT_END as E,
  HIGHLIGHT_START as S,
  parseHighlight,
  searchTerms,
  toPrefixTsQuery,
} from "@/lib/search/query";
import { searchHref } from "@/lib/search/url";
import { parseSearchParams, SEARCH_LIMITS } from "@aresocial/shared/validations/search";

describe("searchTerms", () => {
  it("keeps words in any script and drops everything else", () => {
    expect(searchTerms("Öğrenci kulübü")).toEqual(["Öğrenci", "kulübü"]);
    expect(searchTerms("Привет, студенты!")).toEqual(["Привет", "студенты"]);
    expect(searchTerms("دانشجویان ایرانی")).toEqual(["دانشجویان", "ایرانی"]);
    expect(searchTerms("cs101 & (exam | quiz) :* !x 'y'")).toEqual(["cs101", "exam", "quiz", "x", "y"]);
  });

  it("leaves case alone, so the database can handle the Turkish i", () => {
    expect(searchTerms("İSTANBUL Işık")).toEqual(["İSTANBUL", "Işık"]);
  });

  it("keeps combining marks inside words", () => {
    // "é" written as e + combining acute is put back together (NFC).
    expect(searchTerms("café ok")).toEqual(["café", "ok"]);
  });

  it("drops repeats and stops at the word limit", () => {
    expect(searchTerms("chess chess club")).toEqual(["chess", "club"]);
    const many = Array.from({ length: 20 }, (_, i) => `w${i}`).join(" ");
    expect(searchTerms(many)).toHaveLength(SEARCH_LIMITS.termsMax);
  });

  it("finds nothing in punctuation alone", () => {
    expect(searchTerms("!!! ---")).toEqual([]);
  });
});

describe("toPrefixTsQuery and escapeLike", () => {
  it("requires every word, each by its beginning", () => {
    expect(toPrefixTsQuery(["öğren", "kulüp"])).toBe("öğren:* & kulüp:*");
  });

  it("escapes LIKE wildcards", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
  });
});

describe("parseHighlight", () => {
  it("splits marked text into plain and matched pieces", () => {
    expect(parseHighlight(`A ${S}chess${E} club for ${S}chess${E}`)).toEqual([
      { text: "A ", match: false },
      { text: "chess", match: true },
      { text: " club for ", match: false },
      { text: "chess", match: true },
    ]);
  });

  it("copes with text without marks and an unclosed mark", () => {
    expect(parseHighlight("plain")).toEqual([{ text: "plain", match: false }]);
    expect(parseHighlight(`a ${S}b`)).toEqual([
      { text: "a ", match: false },
      { text: "b", match: true },
    ]);
  });
});

describe("parseSearchParams", () => {
  it("uses defaults for missing and bad values", () => {
    expect(parseSearchParams({})).toEqual({ q: "", type: "posts", sort: "relevance", page: 1, community: undefined, nsfw: false });
    expect(
      parseSearchParams({ q: "chess", type: "videos", sort: "hot", page: "-3", community: "no spaces!", nsfw: "maybe" })
    ).toEqual({ q: "chess", type: "posts", sort: "relevance", page: 1, community: undefined, nsfw: false });
  });

  it("reads valid values, taking the first of repeated ones", () => {
    expect(
      parseSearchParams({ q: ["  chess   club ", "x"], type: "users", sort: "top", page: "3", community: "board_games", nsfw: "1" })
    ).toEqual({ q: "chess club", type: "users", sort: "top", page: 3, community: "board_games", nsfw: true });
  });

  it("cuts long queries and caps the page", () => {
    expect(parseSearchParams({ q: "a".repeat(500) }).q).toHaveLength(SEARCH_LIMITS.queryMax);
    expect(parseSearchParams({ page: String(SEARCH_LIMITS.maxPages + 1) }).page).toBe(1);
  });
});

describe("searchHref", () => {
  it("leaves defaults out", () => {
    expect(searchHref({})).toBe("/search");
    expect(searchHref({ q: "chess", type: "posts", sort: "relevance", page: 1, nsfw: false })).toBe("/search?q=chess");
  });

  it("keeps everything else, and round-trips through the parser", () => {
    const params = { q: "öğrenci kulübü", type: "users", sort: "top", page: 3, community: "board_games", nsfw: true } as const;
    const href = searchHref(params);
    expect(href).toBe("/search?q=%C3%B6%C4%9Frenci+kul%C3%BCb%C3%BC&type=users&sort=top&community=board_games&nsfw=1&page=3");
    expect(parseSearchParams(Object.fromEntries(new URL(href, "http://x").searchParams))).toEqual(params);
  });
});
