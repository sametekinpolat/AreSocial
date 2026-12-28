import { describe, expect, it } from "vitest";
import { noCommunityMatch } from "../src/communities";
import { CommunitiesQuerySchema } from "../src/validations/api";
import { COMMUNITY_LIMITS, CreateCommunitySchema, nameProblem, offeredCommunityName, toCommunityName } from "../src/validations/community";
import { SEARCH_LIMITS } from "../src/validations/search";

/** Names offered while searching the communities (#421), and the query itself. */

describe("toCommunityName", () => {
  it.each([
    ["  Trail Running! ", "Trail_Running"],
    ["Müzik", "Muzik"],
    ["Fotoğraf Kulübü", "Fotograf_Kulubu"],
    ["IŞIK ığdır İzmir", "ISIK_igdir_Izmir"],
    ["Çay & Şiir", "Cay_Siir"],
    ["Café Østerbro", "Cafe_Osterbro"],
    ["Fußball", "Fussball"],
    ["already_fine_1", "already_fine_1"],
    ["日本 !?", ""],
  ])("turns %j into %j", (text, name) => expect(toCommunityName(text)).toBe(name));

  it("cuts long names to the limit", () => {
    expect(toCommunityName("a".repeat(40))).toHaveLength(COMMUNITY_LIMITS.nameMax);
  });
});

describe("offeredCommunityName", () => {
  it("offers only names that can be created", () => {
    for (const text of ["Board Games", "müzik", "ş".repeat(60)]) {
      expect(CreateCommunitySchema.safeParse({ name: offeredCommunityName(text) }).success).toBe(true);
    }
    for (const text of ["", "ab", "!?", "日本語", "___"]) expect(offeredCommunityName(text)).toBeNull();
  });
});

describe("nameProblem", () => {
  it("explains bad names and says nothing about an empty one", () => {
    expect(nameProblem("")).toBeNull();
    expect(nameProblem("ab")).toBe("At least 3 characters.");
    expect(nameProblem("no-dash")).toBe("Only letters, numbers and underscores.");
    expect(nameProblem("fine_name")).toBeNull();
  });
});

describe("noCommunityMatch", () => {
  it("offers a free name only", () => {
    expect(noCommunityMatch("board games", { name: "board_games", taken: false }).offer).toBe("board_games");
    expect(noCommunityMatch("board games", { name: "board_games", taken: true })).toEqual({
      description: "No community matches “board games”, but the name c/board_games is already taken.",
      offer: null,
    });
    expect(noCommunityMatch("!?", null).offer).toBeNull();
  });
});

describe("CommunitiesQuerySchema", () => {
  it("leaves the search out unless it is sent, so older apps get the directory", () => {
    expect(CommunitiesQuerySchema.parse({})).toEqual({ sort: "new" });
  });

  it("cleans up and cuts the query like the site search", () => {
    expect(CommunitiesQuerySchema.parse({ q: "  board   games " }).q).toBe("board games");
    expect(CommunitiesQuerySchema.parse({ q: "a".repeat(500) }).q).toHaveLength(SEARCH_LIMITS.queryMax);
  });
});
