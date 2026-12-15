import { describe, expect, it } from "vitest";
import { lastOperator, parseSearchQuery, removeSearchToken } from "../src/search-syntax";

/** Search operators (#126). */
describe("parseSearchQuery", () => {
  it("leaves a query without operators alone", () => {
    expect(parseSearchQuery("chess opening ideas")).toEqual({ text: "chess opening ideas", operators: [] });
  });

  it("reads every operator and keeps the rest as text", () => {
    const { text, operators } = parseSearchQuery('in:chess by:ada "sicilian defence" -gambit type:comments time:week opening');
    expect(text).toBe("opening");
    expect(operators).toEqual([
      { kind: "community", value: "chess", token: "in:chess" },
      { kind: "author", value: "ada", token: "by:ada" },
      { kind: "phrase", value: "sicilian defence", token: '"sicilian defence"' },
      { kind: "exclude", value: "gambit", token: "-gambit" },
      { kind: "type", value: "comments", token: "type:comments" },
      { kind: "time", value: "week", token: "time:week" },
    ]);
  });

  it("accepts the short forms and aliases", () => {
    expect(parseSearchQuery("c:chess u:@Ada type:people TIME:Year").operators).toEqual([
      { kind: "community", value: "chess", token: "c:chess" },
      { kind: "author", value: "Ada", token: "u:@Ada" },
      { kind: "type", value: "users", token: "type:people" },
      { kind: "time", value: "year", token: "TIME:Year" },
    ]);
  });

  it("keeps unknown operators and impossible values as plain text", () => {
    for (const q of ["site:example.com", "in:", "in:a", "in:no-dashes", "by:x", "type:videos", "time:decade", "http://x.test", "-", "--flag", "-:", '""', '" "']) {
      expect(parseSearchQuery(q), q).toEqual({ text: q, operators: [] });
    }
  });

  it("treats a dangling quote as a phrase to the end", () => {
    expect(parseSearchQuery('chess "opening ideas').operators).toEqual([
      { kind: "phrase", value: "opening ideas", token: '"opening ideas' },
    ]);
  });

  it("collapses spaces inside phrases and works in any script", () => {
    expect(parseSearchQuery('"öğrenci    kulübü" -сессия').operators).toEqual([
      { kind: "phrase", value: "öğrenci kulübü", token: '"öğrenci    kulübü"' },
      { kind: "exclude", value: "сессия", token: "-сессия" },
    ]);
  });
});

describe("lastOperator", () => {
  it("lets the last of a kind win", () => {
    const { operators } = parseSearchQuery("in:chess in:books chess");
    expect(lastOperator(operators, "community")?.value).toBe("books");
    expect(lastOperator(operators, "author")).toBeUndefined();
  });
});

describe("removeSearchToken", () => {
  it("removes one operator, keeping the rest", () => {
    expect(removeSearchToken('in:chess "two words" opening', '"two words"')).toBe("in:chess opening");
    expect(removeSearchToken("in:chess opening", "in:chess")).toBe("opening");
    expect(removeSearchToken("opening", "in:chess")).toBe("opening");
  });
});
