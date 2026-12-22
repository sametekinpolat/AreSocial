import { SEARCH_TYPES, type SearchType } from "./validations/search";
import { FLAIR_LIMITS } from "./validations/flair";

/**
 * Search operators for experienced users (#126):
 *
 * | Syntax                          | Meaning                                  |
 * |---------------------------------|------------------------------------------|
 * | `in:name` / `c:name`            | only this community                      |
 * | `by:username` / `u:username`    | only posts and comments by this person   |
 * | `"exact phrase"`                | these words together, in this order      |
 * | `-word`                         | leave out results with this word         |
 * | `type:posts` … / `type:people`  | the same as the tabs                     |
 * | `time:day` / `week` / `month` / `year` | only recent posts and comments    |
 * | `flair:name` / `flair:"two words"` | only posts with this flair (with `in:`) |
 *
 * The parser only reads text: it never fails. An unknown operator, or a known
 * one with a value that can't be valid, stays plain text. Whether a community
 * or person exists is the service's business; one that doesn't is searched
 * as plain text there too.
 */

export const SEARCH_TIMES = ["day", "week", "month", "year"] as const;
export type SearchTime = (typeof SEARCH_TIMES)[number];

/** How far back each `time:` value reaches. */
export const SEARCH_TIME_DAYS: Record<SearchTime, number> = { day: 1, week: 7, month: 30, year: 365 };

export type SearchOperator =
  | { kind: "community"; value: string; token: string }
  | { kind: "author"; value: string; token: string }
  | { kind: "phrase"; value: string; token: string }
  | { kind: "exclude"; value: string; token: string }
  | { kind: "type"; value: SearchType; token: string }
  | { kind: "time"; value: SearchTime; token: string }
  | { kind: "flair"; value: string; token: string };

export type ParsedSearch = {
  /** The words that aren't operators (phrases' words not included). */
  text: string;
  /** Recognised operators, in the order typed. Later ones win for in:, by:, type:, time: and flair:. */
  operators: SearchOperator[];
};

const COMMUNITY_NAME = /^[a-zA-Z0-9_]{3,21}$/;
const USERNAME = /^[a-zA-Z0-9_]{2,30}$/;
/** At least one letter or digit, so a lone "-" or "-!" stays text. */
const HAS_WORD = /[\p{L}\p{M}\p{N}]/u;

const TYPE_ALIASES: Record<string, SearchType> = { people: "users", user: "users", post: "posts", comment: "comments", community: "communities" };

/** Splits the query into tokens, keeping quoted phrases (and a dangling quote) together. */
function tokenize(query: string): string[] {
  const tokens: string[] = [];
  // flair:"two words" is one token (#320), like a phrase.
  const re = /flair:"[^"]*"?|"[^"]*"?|\S+/gi;
  for (const match of query.matchAll(re)) tokens.push(match[0]);
  return tokens;
}

function operatorFor(token: string): SearchOperator | null {
  if (token.startsWith('"')) {
    const inner = token.replace(/^"|"$/g, "").trim();
    return HAS_WORD.test(inner) ? { kind: "phrase", value: inner.replace(/\s+/g, " "), token } : null;
  }
  if (token.startsWith("-") && token.length > 1 && !token.startsWith("--")) {
    const word = token.slice(1);
    return HAS_WORD.test(word) && !word.includes(":") ? { kind: "exclude", value: word, token } : null;
  }

  const colon = token.indexOf(":");
  if (colon <= 0) return null;
  const name = token.slice(0, colon).toLowerCase();
  const value = token.slice(colon + 1);

  switch (name) {
    case "in":
    case "c":
      return COMMUNITY_NAME.test(value) ? { kind: "community", value, token } : null;
    case "by":
    case "u":
      return USERNAME.test(value.replace(/^@/, "")) ? { kind: "author", value: value.replace(/^@/, ""), token } : null;
    case "type": {
      const v = value.toLowerCase();
      const type = (SEARCH_TYPES as readonly string[]).includes(v) ? (v as SearchType) : TYPE_ALIASES[v];
      return type ? { kind: "type", value: type, token } : null;
    }
    case "time": {
      const v = value.toLowerCase();
      return (SEARCH_TIMES as readonly string[]).includes(v) ? { kind: "time", value: v as SearchTime, token } : null;
    }
    case "flair": {
      const v = value.replace(/^"|"$/g, "").trim().replace(/\s+/g, " ");
      return HAS_WORD.test(v) && v.length <= FLAIR_LIMITS.nameMax ? { kind: "flair", value: v, token } : null;
    }
    default:
      return null;
  }
}

/** Separates operators from the words of a query. */
export function parseSearchQuery(query: string): ParsedSearch {
  const words: string[] = [];
  const operators: SearchOperator[] = [];
  for (const token of tokenize(query)) {
    const op = operatorFor(token);
    if (op) operators.push(op);
    else words.push(token);
  }
  return { text: words.join(" "), operators };
}

/** The last operator of a kind (the one that counts), if any. */
export function lastOperator<K extends SearchOperator["kind"]>(
  operators: SearchOperator[],
  kind: K
): Extract<SearchOperator, { kind: K }> | undefined {
  for (let i = operators.length - 1; i >= 0; i--) {
    if (operators[i].kind === kind) return operators[i] as Extract<SearchOperator, { kind: K }>;
  }
  return undefined;
}

/** The query without one operator, for the chips' remove buttons. */
export function removeSearchToken(query: string, token: string): string {
  const tokens = tokenize(query);
  const at = tokens.indexOf(token);
  if (at !== -1) tokens.splice(at, 1);
  return tokens.join(" ");
}
