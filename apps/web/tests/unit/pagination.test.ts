import { describe, expect, it } from "vitest";
import { API_LIMITS, COMMUNITY_DIRECTORY_SORTS, COMMUNITY_POST_SORTS, NOTIFICATION_FILTERS } from "@aresocial/shared/validations/api";
import { COMMENT_SORTS } from "@aresocial/shared/comments";
import { decodeCursor, encodeCursor, type CursorKind } from "@/lib/pagination";

const ID = "ffffffff-ffff-4fff-bfff-ffffffffffff";
const DATE = "2026-12-24T10:20:30.456Z";
const MAX = 2_147_483_647;

/** The longest value of each kind. */
const LONGEST: Record<CursorKind, string | number> = { date: DATE, count: MAX, "score-date": `-${MAX}|${DATE}` };

/** Every list that pages with a cursor. Add new ones here, with full-length ids. */
const LISTS: [scope: string, kind: CursorKind][] = [
  ["home", "date"],
  ["home:top", "count"],
  ["home:events", "date"],
  [`user:${ID}`, "date"],
  ...COMMUNITY_POST_SORTS.flatMap((sort): [string, CursorKind][] => {
    const kind = sort === "new" ? "date" : "count";
    return [
      [`community:${ID}:${sort}`, kind],
      [`community:${ID}:${sort}:${ID}`, kind],
    ];
  }),
  ...COMMUNITY_DIRECTORY_SORTS.map((sort): [string, CursorKind] => [`communities:${sort}`, sort === "new" ? "date" : "count"]),
  ...COMMENT_SORTS.map((sort): [string, CursorKind] => [`comments:${ID}:${sort}`, sort === "best" ? "score-date" : "date"]),
  [`user-comments:${ID}`, "date"],
  [`saved-posts:${ID}`, "date"],
  [`saved-comments:${ID}`, "date"],
  ...["urgent", "others", "about-you"].map((group): [string, CursorKind] => [`reports:${ID}:PENDING:${group}`, "date"]),
  [`reports:${ID}:DISMISSED:all`, "date"],
  [`mod-posts:pinned:${ID}`, "date"],
  [`mod-comments:${ID}`, "date"],
  [`removed:post:${ID}`, "date"],
  [`removed:comment:${ID}`, "date"],
  ...NOTIFICATION_FILTERS.map((filter): [string, CursorKind] => [`notifications:${ID}:${filter}`, "date"]),
  ["inbox", "date"],
  ["messages", "date"],
];

const decode = (value: unknown, kind: CursorKind) =>
  decodeCursor(encodeCursor({ scope: "list", value: value as string, id: ID }), "list", kind);

describe("cursors", () => {
  it.each(LISTS)("%s (%s) fits the API's limit and is accepted back", (scope, kind) => {
    const raw = encodeCursor({ scope, value: LONGEST[kind], id: ID });
    expect(raw.length).toBeLessThanOrEqual(API_LIMITS.cursorMax);
    expect(decodeCursor(raw, scope, kind)).toMatchObject({ id: ID });
  });

  it("returns the value parsed for the kind of list", () => {
    expect(decode(DATE, "date")).toEqual({ value: new Date(DATE), id: ID });
    expect(decode(0, "count")).toEqual({ value: 0, id: ID });
    expect(decode(MAX, "count")).toEqual({ value: MAX, id: ID });
    expect(decode(`-3|${DATE}`, "score-date")).toEqual({ value: { score: -3, at: new Date(DATE) }, id: ID });
  });

  it.each<[CursorKind, unknown[]]>([
    ["date", [undefined, null, 5, "", "5", "soon", "2026-12-24", "2026-02-30T00:00:00.000Z", "0000-01-01T00:00:00.000Z", "1969-12-31T23:59:59.999Z", "-271821-04-20T00:00:00.000Z", "+010000-01-01T00:00:00.000Z", `1|${DATE}`]],
    ["count", [undefined, null, "5", 1.5, MAX + 1, DATE]],
    ["score-date", [undefined, 5, DATE, "5", "5|", `|${DATE}`, `x|${DATE}`, `1.5|${DATE}`, `${MAX + 1}|${DATE}`, "5|soon", `5|${DATE}|1`]],
  ])("refuses values that aren't a %s", (kind, values) => {
    for (const value of values) expect(decode(value, kind), String(value)).toBe("invalid");
  });

  it("is null without a cursor, and refuses malformed ones and those of another list", () => {
    expect(decodeCursor(null, "list", "date")).toBeNull();
    expect(decodeCursor("", "list", "date")).toBeNull();
    expect(decodeCursor("bm9wZQ", "list", "date")).toBe("invalid");
    expect(decodeCursor(encodeCursor({ scope: "list", value: DATE, id: "1" }), "list", "date")).toBe("invalid");
    expect(decodeCursor(encodeCursor({ scope: "other", value: DATE, id: ID }), "list", "date")).toBe("invalid");
  });

  it("refuses a cursor longer than the API's limit", () => {
    const scope = "x".repeat(API_LIMITS.cursorMax);
    expect(decodeCursor(encodeCursor({ scope, value: DATE, id: ID }), scope, "date")).toBe("invalid");
  });
});
