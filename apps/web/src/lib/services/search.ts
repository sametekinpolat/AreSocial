import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { previewTextSql } from "@/lib/preview-text";
import { staffBadgeOf, staffBadgeSelect, staffBadgesFor } from "@/lib/queries/badges";
import type { BadgeDisplay } from "@aresocial/shared/badges";
import { findPostCards } from "@/lib/queries/post-card";
import { checkRateLimit, searchRateLimit, searchSuggestRateLimit } from "@/lib/rate-limit";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import type { FeedPostData } from "@aresocial/shared/posts";
import { postPath } from "@aresocial/shared/format";
import {
  lastOperator,
  parseSearchQuery,
  SEARCH_TIME_DAYS,
  type SearchOperator,
} from "@aresocial/shared/search-syntax";
import { contentKeptSql, listedUserWhere } from "@/lib/queries/account-visibility";
import { getProfileVisibility } from "@/lib/services/profile-privacy";
import {
  escapeLike,
  HIGHLIGHT_END,
  HIGHLIGHT_START,
  parseHighlight,
  searchTerms,
  toPrefixTsQuery,
  type HighlightSegment,
} from "@/lib/search/query";
import {
  SEARCH_LIMITS,
  type SearchParams,
  type SearchSort,
  type SearchType,
  type SuggestParams,
} from "@aresocial/shared/validations/search";
import { realCommunity } from "@/lib/queries/community-visibility";

/**
 * Search across posts, comments (#127), communities and people (#54, #123).
 *
 * Matching doesn't depend on the language: no stemming, every word matches
 * whole or by its beginning, and accents and case are ignored (see the
 * `20261215090000_search` migration). Posts and comments use full-text indexes;
 * communities and people use trigram matching on their names, which also
 * forgives small typos.
 *
 * The rules for what may appear are the same as in feeds: only published,
 * undeleted posts; nothing by or about people with a block either way
 * between them and the viewer (#89); no user-profile communities; no
 * accounts without a username; NSFW only when asked for. Works logged out.
 *
 * SQL finds and orders the ids; the usual Prisma queries then build the
 * results, so cards look exactly like they do in feeds.
 *
 * Queries can carry operators (#126, `@aresocial/shared/search-syntax`):
 * `in:` scopes like the `community` parameter; `type:` picks the tab;
 * `by:` and `time:` narrow posts and comments (communities and people then
 * have no results); `"phrases"` must appear as typed and `-words` must not
 * (posts and comments; a phrase's words still match names). An operator
 * naming a community or person that doesn't exist is searched as text.
 * With `in:`, `by:` or `time:`, the query may have no other words: the
 * results are then everything those operators allow.
 *
 * A broad query costs little more than a narrow one (#389): counting stops
 * just past the last result that can be opened, and relevance ranks only the
 * newest matches. Both happen after the rules above have been applied.
 */

export type SearchViewer = { viewerId: string | null; ip: string };

export type PostSearchHit = FeedPostData & {
  highlight: { title: HighlightSegment[]; snippet: HighlightSegment[] | null };
};

export type CommentSearchHit = {
  id: string;
  /** The comment's text with matched words marked: a snippet for long comments. */
  snippet: HighlightSegment[];
  score: number;
  createdAt: string;
  author: { username: string | null; image: string | null; badge: BadgeDisplay | null };
  post: { id: string; title: string; communityName: string };
  /** The comment inside its thread. */
  href: string;
};

export type CommunitySearchHit = {
  id: string;
  name: string;
  description: string | null;
  isNsfw: boolean;
  memberCount: number;
  postCount: number;
  createdAt: string;
  joined: boolean;
  /** The viewer owns it, so it shows "Owner" instead of a Leave button. */
  owned: boolean;
};

export type UserSearchHit = {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  karma: number;
  createdAt: string;
  /** Their university staff title (#138), if any. */
  badge: BadgeDisplay | null;
};

/** Matches of each type, at most `MAX_RESULTS`; `SearchMore` says where there are more. */
export type SearchCounts = Record<SearchType, number>;
export type SearchMore = Record<SearchType, boolean>;

type Page<T> = { items: T[]; total: number; page: number; pageCount: number };

export type SearchResults = {
  query: string;
  sort: SearchSort;
  counts: SearchCounts;
  more: SearchMore;
  /** The community the search is scoped to, if any (and if it exists). */
  community: { name: string } | null;
  /**
   * Operators from the query that were applied, with names as stored (an
   * `in:` or `by:` that matched nothing isn't here: it was searched as text).
   */
  operators: SearchOperator[];
} & (
  | ({ type: "posts" } & Page<PostSearchHit>)
  | ({ type: "comments" } & Page<CommentSearchHit>)
  | ({ type: "communities" } & Page<CommunitySearchHit>)
  | ({ type: "users" } & Page<UserSearchHit>)
);

/** Everything a query needs, worked out once. */
type Context = {
  terms: string[];
  /** Null when only operators were typed: nothing to match, the filters decide. */
  tsQuery: string | null;
  /** Exact phrases (`"…"`) and left-out words (`-word`), posts and comments only. */
  phrases: string[];
  excluded: string[];
  /** `by:` and `time:`, posts and comments only. */
  authorId: string | null;
  /**
   * The `by:` author hid their posts or comments from this viewer (#317):
   * `by:` then finds none of them. Plain words still do. A community-scoped
   * exception is planned in #352.
   */
  authorHides: { posts: boolean; comments: boolean };
  since: Date | null;
  /** Normalised in SQL; escaped for LIKE here. */
  nameTerms: NameTerm[];
  /** The whole query, for ranking names that match it. */
  phrase: string;
  communityId: string | null;
  /** `flair:` (#320), only together with a community scope. */
  flairId: string | null;
  nsfw: boolean;
  viewerId: string | null;
};

/** What finding communities by name needs. */
type NameSearch = Pick<Context, "nameTerms" | "phrase" | "nsfw">;

/** A word to find in names. */
type NameTerm = { text: string; letters: number };

/** Words with fewer letters can't use the trigram index to look inside other words. */
const TRIGRAM = 3;

const nameTerm = (term: string): NameTerm => ({ text: escapeLike(term), letters: [...term].length });

/** Words as names are matched and ranked by. Names are short: one-letter words would match nearly everything. */
function nameMatch(terms: string[]): Pick<Context, "nameTerms" | "phrase"> {
  const long = terms.filter((t) => t.length >= 2);
  return { nameTerms: (long.length ? long : terms).map(nameTerm), phrase: escapeLike(terms.join(" ")) };
}

const NO_COUNTS: SearchCounts = { posts: 0, comments: 0, communities: 0, users: 0 };
const NO_MORE: SearchMore = { posts: false, comments: false, communities: false, users: false };

type Built = {
  ctx: Context | null;
  community: { id: string; name: string } | null;
  missingScope: boolean;
  operators: SearchOperator[];
  /** From a `type:` operator. */
  type: SearchType | null;
};

async function buildContext(
  params: Pick<SearchParams, "q" | "community" | "nsfw">,
  viewerId: string | null,
  now = Date.now()
): Promise<Built> {
  const parsed = parseSearchQuery(params.q);
  const ops = parsed.operators;
  const applied: SearchOperator[] = [];
  /** Operators that named nothing: searched as text instead. */
  const asText: string[] = [];

  // in: wins over the community parameter.
  const inOp = lastOperator(ops, "community");
  const scopeName = inOp?.value ?? params.community;
  const community = scopeName
    ? await prisma.community.findFirst({
        where: { name: scopeName, ...realCommunity },
        select: { id: true, name: true },
      })
    : null;
  if (inOp) {
    if (community) applied.push({ ...inOp, value: community.name });
    else asText.push(inOp.token);
  }
  const missingScope = Boolean(!inOp && params.community && !community);

  const byOp = lastOperator(ops, "author");
  const author = byOp
    ? await prisma.user.findFirst({
        // Not an account waiting for deletion (#144): its content shows as [deleted].
        where: { username: byOp.value, ...listedUserWhere },
        select: { id: true, username: true },
      })
    : null;
  if (byOp) {
    if (author) applied.push({ ...byOp, value: author.username! });
    else asText.push(byOp.token);
  }
  const authorHides = author ? (await getProfileVisibility(author.id, viewerId)).hidden : { posts: false, comments: false };

  // flair: names a flair of the scoped community (#320); without one it's text.
  const flairOp = lastOperator(ops, "flair");
  const flair =
    flairOp && community
      ? await prisma.postFlair.findUnique({
          where: { communityId_name: { communityId: community.id, name: flairOp.value } },
          select: { id: true, name: true },
        })
      : null;
  if (flairOp) {
    if (flair) applied.push({ ...flairOp, value: flair.name });
    else asText.push(flairOp.value);
  }

  const typeOp = lastOperator(ops, "type");
  if (typeOp) applied.push(typeOp);
  const timeOp = lastOperator(ops, "time");
  if (timeOp) applied.push(timeOp);
  const phrases = ops.filter((o) => o.kind === "phrase").map((o) => o.value);
  const excluded = ops.filter((o) => o.kind === "exclude").map((o) => o.value);
  applied.push(...ops.filter((o) => o.kind === "phrase" || o.kind === "exclude"));

  const base = { community, missingScope, operators: applied, type: typeOp?.value ?? null };
  if (params.q.length < SEARCH_LIMITS.queryMin || missingScope) return { ...base, ctx: null };

  const terms = searchTerms([parsed.text, ...asText, ...phrases].join(" "));
  // Operators alone are a search too ("by:ada", "in:chess time:week").
  const filtered = Boolean((inOp && community) || author || timeOp || flair);
  if (!terms.length && !filtered) return { ...base, ctx: null };

  return {
    ...base,
    ctx: {
      terms,
      tsQuery: terms.length ? toPrefixTsQuery(terms) : null,
      phrases,
      excluded,
      authorId: author?.id ?? null,
      authorHides: { posts: authorHides.posts, comments: authorHides.comments },
      since: timeOp ? new Date(now - SEARCH_TIME_DAYS[timeOp.value] * 86_400_000) : null,
      ...nameMatch(terms),
      communityId: community?.id ?? null,
      flairId: flair?.id ?? null,
      nsfw: params.nsfw,
      viewerId,
    },
  };
}

/** No block either way between the viewer and `userColumn`. */
function notBlocked(ctx: Context, userColumn: Prisma.Sql) {
  if (!ctx.viewerId) return Prisma.empty;
  return Prisma.sql`AND NOT EXISTS (
    SELECT 1 FROM "UserBlock" b
    WHERE (b."blockerId" = ${ctx.viewerId}::uuid AND b."blockedId" = ${userColumn})
       OR (b."blockerId" = ${userColumn} AND b."blockedId" = ${ctx.viewerId}::uuid)
  )`;
}

const offsetFor = (page: number) => (page - 1) * SEARCH_LIMITS.pageSize;
const pageCountFor = (total: number) =>
  Math.min(SEARCH_LIMITS.maxPages, Math.max(1, Math.ceil(total / SEARCH_LIMITS.pageSize)));

/** The last result that can be opened. */
const MAX_RESULTS = SEARCH_LIMITS.pageSize * SEARCH_LIMITS.maxPages;

/** How many rows `from` has, counted no further than one past the last result that can be opened (#389). */
async function countUpToMax(from: Prisma.Sql) {
  const [row] = await prisma.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n FROM (SELECT 1 ${from} LIMIT ${MAX_RESULTS + 1}) m`;
  return row?.n ?? 0;
}

/**
 * Relevance looks at the newest matches only (#389): scoring every match of
 * a broad query is slow. With fewer matches than that, all are ranked.
 * Without words there is nothing to score, so everything stays in.
 */
const ranksNewest = (ctx: Context, sort: SearchSort) => sort === "relevance" && Boolean(ctx.tsQuery);

/** Ids of the newest matches in `from`, best first; `row` is the posts' or comments' alias there. */
function rankNewest(row: Prisma.Sql, from: Prisma.Sql) {
  return Prisma.sql`
    SELECT m.id FROM (
      SELECT ${row}.id, ${row}."searchVector" AS vector, s.query, ${row}.upvotes - ${row}.downvotes AS score, ${row}."createdAt"
      ${from}
      ORDER BY ${row}."createdAt" DESC, ${row}.id DESC
      LIMIT ${SEARCH_LIMITS.rankMax}
    ) m
    ORDER BY ts_rank_cd(m.vector, m.query) DESC, m.score DESC, m."createdAt" DESC, m.id`;
}

// ─── Posts ───────────────────────────────────────────────────────────────────

const TS_CONFIG = Prisma.sql`'public.aresocial_search'::regconfig`;

/** The query to match and rank by; empty when only operators were typed. */
function tsQueryOf(ctx: Context) {
  return ctx.tsQuery ? Prisma.sql`to_tsquery(${TS_CONFIG}, ${ctx.tsQuery})` : Prisma.sql`''::tsquery`;
}

/** Pieces of SQL one after another; nothing for none (Prisma.join refuses an empty list). */
const joinSql = (parts: Prisma.Sql[]) => (parts.length ? Prisma.join(parts, " ") : Prisma.empty);

/**
 * The text match and the operators that narrow posts and comments (#126).
 * Phrases and left-out words go through `phraseto_tsquery`, which reads plain
 * text, so nothing typed is ever parsed as tsquery syntax.
 */
function textFilters(
  ctx: Context,
  kind: "posts" | "comments",
  vector: Prisma.Sql,
  userColumn: Prisma.Sql,
  createdColumn: Prisma.Sql
) {
  return Prisma.sql`
    ${ctx.tsQuery ? Prisma.sql`AND ${vector} @@ s.query` : Prisma.empty}
    ${joinSql(ctx.phrases.map((p) => Prisma.sql`AND ${vector} @@ phraseto_tsquery(${TS_CONFIG}, ${p})`))}
    ${joinSql(ctx.excluded.map((w) => Prisma.sql`AND NOT (${vector} @@ phraseto_tsquery(${TS_CONFIG}, ${w}))`))}
    ${ctx.authorId ? Prisma.sql`AND ${userColumn} = ${ctx.authorId}::uuid` : Prisma.empty}
    ${ctx.authorId && ctx.authorHides[kind] ? Prisma.sql`AND FALSE` : Prisma.empty}
    ${ctx.since ? Prisma.sql`AND ${createdColumn} >= ${ctx.since}` : Prisma.empty}`;
}

/** Communities and people match by name only: `by:`, `time:` or no words leave nothing to find. */
const namesSearchable = (ctx: Context) => Boolean(ctx.tsQuery) && !ctx.authorId && !ctx.since;

function postsFrom(ctx: Context) {
  return Prisma.sql`
    FROM "Post" p
    JOIN "Community" c ON c.id = p."communityId"
    CROSS JOIN LATERAL (SELECT ${tsQueryOf(ctx)} AS query) s
    WHERE p.status = 'PUBLISHED' AND NOT p."isDeleted" AND c."deletedAt" IS NULL
      AND ${contentKeptSql(Prisma.sql`p."userId"`)}
      ${textFilters(ctx, "posts", Prisma.sql`p."searchVector"`, Prisma.sql`p."userId"`, Prisma.sql`p."createdAt"`)}
      ${ctx.nsfw ? Prisma.empty : Prisma.sql`AND NOT p."isNsfw" AND NOT c."isNsfw"`}
      ${ctx.communityId ? Prisma.sql`AND p."communityId" = ${ctx.communityId}::uuid` : Prisma.empty}
      ${ctx.flairId ? Prisma.sql`AND p."flairId" = ${ctx.flairId}::uuid` : Prisma.empty}
      ${notBlocked(ctx, Prisma.sql`p."userId"`)}`;
}

const POST_ORDER: Record<SearchSort, Prisma.Sql> = {
  relevance: Prisma.sql`ts_rank_cd(p."searchVector", s.query) DESC, (p.upvotes - p.downvotes) DESC, p."createdAt" DESC, p.id`,
  new: Prisma.sql`p."createdAt" DESC, p.id`,
  top: Prisma.sql`(p.upvotes - p.downvotes) DESC, p."createdAt" DESC, p.id`,
};

const HEADLINE_TITLE = `HighlightAll=true, StartSel="${HIGHLIGHT_START}", StopSel="${HIGHLIGHT_END}"`;
const HEADLINE_BODY = `MaxWords=35, MinWords=15, MaxFragments=2, FragmentDelimiter=" … ", StartSel="${HIGHLIGHT_START}", StopSel="${HIGHLIGHT_END}"`;

/** Matched words marked in titles and body snippets. Snippets never show spoilers, though hidden words do match (#418). */
async function postHighlights(ctx: Context, ids: string[]) {
  if (!ids.length) return new Map<string, PostSearchHit["highlight"]>();
  const rows = await prisma.$queryRaw<{ id: string; title: string; snippet: string | null }[]>`
    SELECT p.id,
      ts_headline(${TS_CONFIG}, p.title, s.query, ${HEADLINE_TITLE}) AS title,
      CASE WHEN p.body IS NULL OR p.body = '' THEN NULL
           ELSE ts_headline(${TS_CONFIG}, ${previewTextSql(Prisma.sql`p`)}, s.query, ${HEADLINE_BODY}) END AS snippet
    FROM "Post" p
    CROSS JOIN LATERAL (SELECT ${tsQueryOf(ctx)} AS query) s
    WHERE p.id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`;
  return new Map(
    rows.map((r) => [r.id, { title: parseHighlight(r.title), snippet: r.snippet ? parseHighlight(r.snippet) : null }])
  );
}

async function findPostIds(ctx: Context, sort: SearchSort, limit: number, offset: number) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    ${ranksNewest(ctx, sort) ? rankNewest(Prisma.sql`p`, postsFrom(ctx)) : Prisma.sql`SELECT p.id ${postsFrom(ctx)} ORDER BY ${POST_ORDER[sort]}`}
    LIMIT ${limit} OFFSET ${offset}`;
  return rows.map((r) => r.id);
}

/** Puts rows back in the order the ids came in, dropping any that went missing. */
export function inOrder<T extends { id: string }>(ids: string[], rows: T[]): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

async function postHits(ctx: Context, ids: string[]): Promise<PostSearchHit[]> {
  const [cards, highlights] = await Promise.all([
    findPostCards({ where: { id: { in: ids } } }, ctx.viewerId),
    postHighlights(ctx, ids),
  ]);
  return inOrder(ids, cards).map((card) => ({
    ...card,
    highlight: highlights.get(card.id) ?? { title: [{ text: card.title, match: false }], snippet: null },
  }));
}

// ─── Comments ────────────────────────────────────────────────────────────────

/**
 * Comments people can see in threads: not deleted, not removed by a
 * moderator, on a visible post, and neither the comment's nor the post's
 * author blocked either way. NSFW posts and communities only when asked for.
 */
function commentsFrom(ctx: Context) {
  return Prisma.sql`
    FROM "Comment" cm
    JOIN "Post" p ON p.id = cm."postId"
    JOIN "Community" c ON c.id = p."communityId"
    CROSS JOIN LATERAL (SELECT ${tsQueryOf(ctx)} AS query) s
    WHERE NOT cm."isDeleted" AND NOT cm."removedByMod"
      AND ${contentKeptSql(Prisma.sql`cm."userId"`)}
      ${textFilters(ctx, "comments", Prisma.sql`cm."searchVector"`, Prisma.sql`cm."userId"`, Prisma.sql`cm."createdAt"`)}
      AND p.status = 'PUBLISHED' AND NOT p."isDeleted" AND c."deletedAt" IS NULL
      AND ${contentKeptSql(Prisma.sql`p."userId"`)}
      ${ctx.nsfw ? Prisma.empty : Prisma.sql`AND NOT p."isNsfw" AND NOT c."isNsfw"`}
      ${ctx.communityId ? Prisma.sql`AND p."communityId" = ${ctx.communityId}::uuid` : Prisma.empty}
      ${ctx.flairId ? Prisma.sql`AND p."flairId" = ${ctx.flairId}::uuid` : Prisma.empty}
      ${notBlocked(ctx, Prisma.sql`cm."userId"`)}
      ${notBlocked(ctx, Prisma.sql`p."userId"`)}`;
}

const COMMENT_ORDER: Record<SearchSort, Prisma.Sql> = {
  relevance: Prisma.sql`ts_rank_cd(cm."searchVector", s.query) DESC, (cm.upvotes - cm.downvotes) DESC, cm."createdAt" DESC, cm.id`,
  new: Prisma.sql`cm."createdAt" DESC, cm.id`,
  top: Prisma.sql`(cm.upvotes - cm.downvotes) DESC, cm."createdAt" DESC, cm.id`,
};

async function findCommentIds(ctx: Context, sort: SearchSort, limit: number, offset: number) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    ${ranksNewest(ctx, sort) ? rankNewest(Prisma.sql`cm`, commentsFrom(ctx)) : Prisma.sql`SELECT cm.id ${commentsFrom(ctx)} ORDER BY ${COMMENT_ORDER[sort]}`}
    LIMIT ${limit} OFFSET ${offset}`;
  return rows.map((r) => r.id);
}

/** Comments up to this long are shown whole; longer ones as snippets around the matches. */
const COMMENT_WHOLE_MAX = 280;

async function commentHits(ctx: Context, ids: string[]): Promise<CommentSearchHit[]> {
  if (!ids.length) return [];
  const rows = await prisma.$queryRaw<
    {
      id: string;
      snippet: string;
      score: number;
      createdAt: Date;
      userId: string | null;
      username: string | null;
      image: string | null;
      postId: string;
      postTitle: string;
      communityName: string;
    }[]
  >`
    SELECT cm.id,
      ts_headline(${TS_CONFIG}, ${previewTextSql(Prisma.sql`cm`)}, s.query,
        CASE WHEN length(${previewTextSql(Prisma.sql`cm`)}) <= ${COMMENT_WHOLE_MAX} THEN ${HEADLINE_TITLE} ELSE ${HEADLINE_BODY} END) AS snippet,
      (cm.upvotes - cm.downvotes)::int AS score,
      cm."createdAt",
      -- An author waiting for deletion (#144) shows as [deleted].
      CASE WHEN u."deletionScheduledAt" IS NULL THEN u.id END AS "userId",
      CASE WHEN u."deletionScheduledAt" IS NULL THEN u.username END AS username,
      CASE WHEN u."deletionScheduledAt" IS NULL THEN u.image END AS image,
      p.id AS "postId", p.title AS "postTitle", c.name AS "communityName"
    FROM "Comment" cm
    JOIN "User" u ON u.id = cm."userId"
    JOIN "Post" p ON p.id = cm."postId"
    JOIN "Community" c ON c.id = p."communityId"
    CROSS JOIN LATERAL (SELECT ${tsQueryOf(ctx)} AS query) s
    WHERE cm.id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`;
  const badges = await staffBadgesFor(rows.flatMap((r) => (r.userId ? [r.userId] : [])));
  return inOrder(ids, rows).map((r) => ({
    id: r.id,
    snippet: parseHighlight(r.snippet),
    score: r.score,
    createdAt: r.createdAt.toISOString(),
    author: { username: r.username, image: r.image, badge: (r.userId && badges.get(r.userId)) || null },
    post: { id: r.postId, title: r.postTitle, communityName: r.communityName },
    href: `${postPath(r.communityName, r.postId, r.postTitle)}#comment-${r.id}`,
  }));
}

// ─── Communities ─────────────────────────────────────────────────────────────

/** The word appears in the name or description, or nearly does (a small typo). */
function termMatches(column: Prisma.Sql, { text }: NameTerm) {
  return Prisma.sql`(${column} LIKE '%' || search_normalize(${text}) || '%' OR search_normalize(${text}) <% ${column})`;
}

/**
 * A short word starts a word of the text: "ka" finds "kaan" and "ada_ka", not
 * "erkan" (#389). Looking for so few letters anywhere reads every row. The
 * similarity test adds nothing to two letters except the use of the index.
 * Terms are only letters and digits, so they are safe inside the pattern.
 */
function startsWord(column: Prisma.Sql, { text, letters }: NameTerm) {
  const starts = Prisma.sql`${column} ~ ('(^|[^[:alnum:]])' || search_normalize(${text}))`;
  return letters === 2 ? Prisma.sql`(search_normalize(${text}) <% ${column} AND ${starts})` : starts;
}

/** Names equal to the query rank first, then names starting with it, then the closest. */
function nameRank(name: Prisma.Sql, searchText: Prisma.Sql, phrase: string) {
  return Prisma.sql`(
    CASE WHEN search_normalize(${name}) = search_normalize(${phrase}) THEN 3
         WHEN search_normalize(${name}) LIKE search_normalize(${phrase}) || '%' THEN 2
         ELSE 0 END
    + word_similarity(search_normalize(${phrase}), search_normalize(${name}))
    + 0.3 * word_similarity(search_normalize(${phrase}), ${searchText})
  )`;
}

function communitiesFrom(ctx: NameSearch) {
  return Prisma.sql`
    FROM "Community" c
    WHERE NOT c."isUserProfile" AND c."deletedAt" IS NULL
      ${ctx.nsfw ? Prisma.empty : Prisma.sql`AND NOT c."isNsfw"`}
      AND ${Prisma.join(ctx.nameTerms.map((t) => termMatches(Prisma.sql`c."searchText"`, t)), " AND ")}`;
}

/** Member count, kept by a trigger (#207). */
const MEMBERS = Prisma.sql`c."memberCount"`;

function communityOrder(ctx: NameSearch, sort: SearchSort) {
  switch (sort) {
    case "new":
      return Prisma.sql`c."createdAt" DESC, c.id`;
    case "top":
      return Prisma.sql`${MEMBERS} DESC, c."createdAt" DESC, c.id`;
    case "relevance":
      return Prisma.sql`${nameRank(Prisma.sql`c.name`, Prisma.sql`c."searchText"`, ctx.phrase)} DESC, ${MEMBERS} DESC, c.id`;
  }
}

async function findCommunityIds(ctx: NameSearch, sort: SearchSort, limit: number, offset: number) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT c.id ${communitiesFrom(ctx)}
    ORDER BY ${communityOrder(ctx, sort)}
    LIMIT ${limit} OFFSET ${offset}`;
  return rows.map((r) => r.id);
}

/**
 * Ids of the communities that match, best first, for the directory's own
 * search (#421). What is typed counts as plain words, never as operators, and
 * communities marked NSFW are found, because the directory lists them too.
 */
export async function matchingCommunityIds(q: string, limit: number): Promise<string[]> {
  const terms = searchTerms(q);
  return terms.length ? findCommunityIds({ ...nameMatch(terms), nsfw: true }, "relevance", limit, 0) : [];
}

async function communityHits(ctx: Context, ids: string[]): Promise<CommunitySearchHit[]> {
  const [rows, joined] = await Promise.all([
    prisma.community.findMany({
      where: { id: { in: ids } },
    }),
    ctx.viewerId
      ? prisma.communityMember.findMany({
          where: { userId: ctx.viewerId, communityId: { in: ids } },
          select: { communityId: true },
        })
      : Promise.resolve([]),
  ]);
  const joinedIds = new Set(joined.map((j) => j.communityId));
  return inOrder(ids, rows).map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    isNsfw: c.isNsfw,
    memberCount: c.memberCount,
    postCount: c.postCount,
    createdAt: c.createdAt.toISOString(),
    joined: joinedIds.has(c.id),
    owned: !!ctx.viewerId && c.ownerId === ctx.viewerId,
  }));
}

// ─── Users ───────────────────────────────────────────────────────────────────

function usersFrom(ctx: Context) {
  const text = Prisma.sql`u."searchText"`;
  return Prisma.sql`
    FROM "User" u
    WHERE u.username IS NOT NULL
      AND u."deletionScheduledAt" IS NULL
      AND ${Prisma.join(ctx.nameTerms.map((t) => (t.letters < TRIGRAM ? startsWord(text, t) : termMatches(text, t))), " AND ")}
      ${notBlocked(ctx, Prisma.sql`u.id`)}`;
}

function userOrder(ctx: Context, sort: SearchSort) {
  switch (sort) {
    case "new":
      return Prisma.sql`u."createdAt" DESC, u.id`;
    case "top":
      return Prisma.sql`(u."postKarma" + u."commentKarma") DESC, u."createdAt" DESC, u.id`;
    case "relevance":
      return Prisma.sql`${nameRank(Prisma.sql`u.username`, Prisma.sql`u."searchText"`, ctx.phrase)} DESC, (u."postKarma" + u."commentKarma") DESC, u.id`;
  }
}

async function findUserIds(ctx: Context, sort: SearchSort, limit: number, offset: number) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT u.id ${usersFrom(ctx)}
    ORDER BY ${userOrder(ctx, sort)}
    LIMIT ${limit} OFFSET ${offset}`;
  return rows.map((r) => r.id);
}

async function userHits(ids: string[]): Promise<UserSearchHit[]> {
  const rows = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, username: true, name: true, image: true, postKarma: true, commentKarma: true, createdAt: true, ...staffBadgeSelect },
  });
  return inOrder(ids, rows).map((u) => ({
    id: u.id,
    username: u.username!,
    name: u.name,
    image: u.image,
    karma: u.postKarma + u.commentKarma,
    createdAt: u.createdAt.toISOString(),
    badge: staffBadgeOf(u),
  }));
}

// ─── Entry points ────────────────────────────────────────────────────────────

async function countAll(ctx: Context): Promise<{ counts: SearchCounts; more: SearchMore }> {
  // A scoped search only looks at that community's posts and comments.
  const names = !ctx.communityId && namesSearchable(ctx);
  const [posts, comments, communities, users] = await Promise.all([
    countUpToMax(postsFrom(ctx)),
    countUpToMax(commentsFrom(ctx)),
    names ? countUpToMax(communitiesFrom(ctx)) : Promise.resolve(0),
    names ? countUpToMax(usersFrom(ctx)) : Promise.resolve(0),
  ]);
  const shown = (n: number) => Math.min(n, MAX_RESULTS);
  const beyond = (n: number) => n > MAX_RESULTS;
  return {
    counts: { posts: shown(posts), comments: shown(comments), communities: shown(communities), users: shown(users) },
    more: { posts: beyond(posts), comments: beyond(comments), communities: beyond(communities), users: beyond(users) },
  };
}

/**
 * One page of results for the search page (#124), with counts for every
 * type so the tabs can show them. A query that is too short, or a scope that
 * doesn't exist, gives an empty result rather than an error.
 */
export async function search(params: SearchParams, viewer: SearchViewer): Promise<ServiceResult<SearchResults>> {
  const { success: allowed } = await checkRateLimit(searchRateLimit, viewer.viewerId ?? viewer.ip);
  if (!allowed) return fail("RATE_LIMITED", "You're searching very fast. Please wait a moment and try again.");

  const built = await buildContext(params, viewer.viewerId);
  const { ctx, community, operators } = built;
  const base = {
    query: params.q,
    sort: params.sort,
    page: params.page,
    community: community && { name: community.name },
    operators,
  };
  // Communities and people aren't inside a community: a scoped search is about posts and comments.
  const wanted: SearchType = built.type ?? params.type;
  const type: SearchType = community && wanted !== "comments" ? "posts" : wanted;

  if (!ctx) {
    return ok("", { ...base, type, items: [], total: 0, pageCount: 1, counts: NO_COUNTS, more: NO_MORE } as SearchResults);
  }

  const offset = offsetFor(params.page);
  const limit = SEARCH_LIMITS.pageSize;
  // Awaited together with the results, so when both fail neither error is left unhandled (#389).
  const counted = countAll(ctx);

  if (type === "posts") {
    const [items, c] = await Promise.all([
      findPostIds(ctx, params.sort, limit, offset).then((ids) => postHits(ctx, ids)),
      counted,
    ]);
    return ok("", { ...base, ...c, type, items, total: c.counts.posts, pageCount: pageCountFor(c.counts.posts) });
  }
  if (type === "comments") {
    const [items, c] = await Promise.all([
      findCommentIds(ctx, params.sort, limit, offset).then((ids) => commentHits(ctx, ids)),
      counted,
    ]);
    return ok("", { ...base, ...c, type, items, total: c.counts.comments, pageCount: pageCountFor(c.counts.comments) });
  }
  if (!namesSearchable(ctx)) {
    // by:, time: or operators alone: no communities or people to show.
    return ok("", { ...base, ...(await counted), type, items: [], total: 0, pageCount: 1 } as SearchResults);
  }
  if (type === "communities") {
    const [items, c] = await Promise.all([
      findCommunityIds(ctx, params.sort, limit, offset).then((ids) => communityHits(ctx, ids)),
      counted,
    ]);
    return ok("", { ...base, ...c, type, items, total: c.counts.communities, pageCount: pageCountFor(c.counts.communities) });
  }
  const [items, c] = await Promise.all([findUserIds(ctx, params.sort, limit, offset).then(userHits), counted]);
  return ok("", { ...base, ...c, type, items, total: c.counts.users, pageCount: pageCountFor(c.counts.users) });
}

export type SearchSuggestions = {
  communities: { name: string; isNsfw: boolean; memberCount: number }[];
  users: { username: string; name: string | null; image: string | null }[];
  posts: { id: string; title: HighlightSegment[]; communityName: string }[];
};

const NO_SUGGESTIONS: SearchSuggestions = { communities: [], users: [], posts: [] };

/**
 * The best few of each type for the quick search in the header (#125),
 * ranked by relevance. A community scope applies to posts only. Operators
 * (#126) work here too, so the suggestions match what Enter will show.
 */
export async function searchSuggestions(
  params: SuggestParams,
  viewer: SearchViewer
): Promise<ServiceResult<SearchSuggestions>> {
  const { success: allowed } = await checkRateLimit(searchSuggestRateLimit, viewer.viewerId ?? viewer.ip);
  if (!allowed) return fail("RATE_LIMITED", "You're searching very fast. Please wait a moment and try again.");

  const { ctx } = await buildContext(params, viewer.viewerId);
  if (!ctx) return ok("", NO_SUGGESTIONS);
  const unscoped = { ...ctx, communityId: null };
  const { communities: nc, users: nu, posts: np } = SEARCH_LIMITS.suggest;

  const names = namesSearchable(ctx);
  const [communityIds, userIds, postIds] = await Promise.all([
    names ? findCommunityIds(unscoped, "relevance", nc, 0) : Promise.resolve([]),
    names ? findUserIds(unscoped, "relevance", nu, 0) : Promise.resolve([]),
    findPostIds(ctx, "relevance", np, 0),
  ]);
  const [communities, users, posts, highlights] = await Promise.all([
    communityHits(unscoped, communityIds),
    userHits(userIds),
    prisma.post.findMany({ where: { id: { in: postIds } }, select: { id: true, title: true, community: { select: { name: true } } } }),
    postHighlights(ctx, postIds),
  ]);

  return ok("", {
    communities: communities.map(({ name, isNsfw, memberCount }) => ({ name, isNsfw, memberCount })),
    users: users.map(({ username, name, image }) => ({ username, name, image })),
    posts: inOrder(postIds, posts).map((p) => ({
      id: p.id,
      title: highlights.get(p.id)?.title ?? [{ text: p.title, match: false }],
      communityName: p.community.name,
    })),
  });
}
