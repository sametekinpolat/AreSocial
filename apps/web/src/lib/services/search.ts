import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { findPostCards } from "@/lib/queries/post-card";
import { checkRateLimit, searchRateLimit, searchSuggestRateLimit } from "@/lib/rate-limit";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import type { FeedPostData } from "@aresocial/shared/posts";
import { postPath } from "@aresocial/shared/format";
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
  author: { username: string | null; image: string | null };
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
};

export type SearchCounts = Record<SearchType, number>;

type Page<T> = { items: T[]; total: number; page: number; pageCount: number };

export type SearchResults = {
  query: string;
  sort: SearchSort;
  counts: SearchCounts;
  /** The community the search is scoped to, if any (and if it exists). */
  community: { name: string } | null;
} & (
  | ({ type: "posts" } & Page<PostSearchHit>)
  | ({ type: "comments" } & Page<CommentSearchHit>)
  | ({ type: "communities" } & Page<CommunitySearchHit>)
  | ({ type: "users" } & Page<UserSearchHit>)
);

/** Everything a query needs, worked out once. */
type Context = {
  terms: string[];
  tsQuery: string;
  /** Normalised in SQL; escaped for LIKE here. */
  likeTerms: string[];
  /** The whole query, for ranking names that match it. */
  phrase: string;
  communityId: string | null;
  nsfw: boolean;
  viewerId: string | null;
};

const NO_COUNTS: SearchCounts = { posts: 0, comments: 0, communities: 0, users: 0 };

async function buildContext(
  params: Pick<SearchParams, "q" | "community" | "nsfw">,
  viewerId: string | null
): Promise<{ ctx: Context | null; community: { id: string; name: string } | null; missingScope: boolean }> {
  const community = params.community
    ? await prisma.community.findFirst({
        where: { name: { equals: params.community, mode: "insensitive" }, isUserProfile: false },
        select: { id: true, name: true },
      })
    : null;
  const missingScope = Boolean(params.community && !community);

  const terms = params.q.length >= SEARCH_LIMITS.queryMin ? searchTerms(params.q) : [];
  if (!terms.length || missingScope) return { ctx: null, community, missingScope };

  // Names are short: one-letter words would match nearly everything.
  const nameTerms = terms.filter((t) => t.length >= 2);
  return {
    community,
    missingScope,
    ctx: {
      terms,
      tsQuery: toPrefixTsQuery(terms),
      likeTerms: (nameTerms.length ? nameTerms : terms).map(escapeLike),
      phrase: escapeLike(terms.join(" ")),
      communityId: community?.id ?? null,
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

// ─── Posts ───────────────────────────────────────────────────────────────────

const TS_CONFIG = Prisma.sql`'public.aresocial_search'::regconfig`;

function postsFrom(ctx: Context) {
  return Prisma.sql`
    FROM "Post" p
    JOIN "Community" c ON c.id = p."communityId"
    CROSS JOIN LATERAL (SELECT to_tsquery(${TS_CONFIG}, ${ctx.tsQuery}) AS query) s
    WHERE p."searchVector" @@ s.query
      AND p.status = 'PUBLISHED' AND NOT p."isDeleted"
      ${ctx.nsfw ? Prisma.empty : Prisma.sql`AND NOT p."isNsfw" AND NOT c."isNsfw"`}
      ${ctx.communityId ? Prisma.sql`AND p."communityId" = ${ctx.communityId}::uuid` : Prisma.empty}
      ${notBlocked(ctx, Prisma.sql`p."userId"`)}`;
}

const POST_ORDER: Record<SearchSort, Prisma.Sql> = {
  relevance: Prisma.sql`ts_rank_cd(p."searchVector", s.query) DESC, (p.upvotes - p.downvotes) DESC, p."createdAt" DESC, p.id`,
  new: Prisma.sql`p."createdAt" DESC, p.id`,
  top: Prisma.sql`(p.upvotes - p.downvotes) DESC, p."createdAt" DESC, p.id`,
};

async function countPosts(ctx: Context) {
  const [row] = await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n ${postsFrom(ctx)}`;
  return row?.n ?? 0;
}

const HEADLINE_TITLE = `HighlightAll=true, StartSel="${HIGHLIGHT_START}", StopSel="${HIGHLIGHT_END}"`;
const HEADLINE_BODY = `MaxWords=35, MinWords=15, MaxFragments=2, FragmentDelimiter=" … ", StartSel="${HIGHLIGHT_START}", StopSel="${HIGHLIGHT_END}"`;

/** Matched words marked in titles and body snippets. */
async function postHighlights(ctx: Context, ids: string[]) {
  if (!ids.length) return new Map<string, PostSearchHit["highlight"]>();
  const rows = await prisma.$queryRaw<{ id: string; title: string; snippet: string | null }[]>`
    SELECT p.id,
      ts_headline(${TS_CONFIG}, p.title, s.query, ${HEADLINE_TITLE}) AS title,
      CASE WHEN p.body IS NULL OR p.body = '' THEN NULL
           ELSE ts_headline(${TS_CONFIG}, p.body, s.query, ${HEADLINE_BODY}) END AS snippet
    FROM "Post" p
    CROSS JOIN LATERAL (SELECT to_tsquery(${TS_CONFIG}, ${ctx.tsQuery}) AS query) s
    WHERE p.id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`;
  return new Map(
    rows.map((r) => [r.id, { title: parseHighlight(r.title), snippet: r.snippet ? parseHighlight(r.snippet) : null }])
  );
}

async function findPostIds(ctx: Context, sort: SearchSort, limit: number, offset: number) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT p.id ${postsFrom(ctx)}
    ORDER BY ${POST_ORDER[sort]}
    LIMIT ${limit} OFFSET ${offset}`;
  return rows.map((r) => r.id);
}

/** Puts rows back in the order the ids came in, dropping any that went missing. */
function inOrder<T extends { id: string }>(ids: string[], rows: T[]): T[] {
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
    CROSS JOIN LATERAL (SELECT to_tsquery(${TS_CONFIG}, ${ctx.tsQuery}) AS query) s
    WHERE cm."searchVector" @@ s.query
      AND NOT cm."isDeleted" AND NOT cm."removedByMod"
      AND p.status = 'PUBLISHED' AND NOT p."isDeleted"
      ${ctx.nsfw ? Prisma.empty : Prisma.sql`AND NOT p."isNsfw" AND NOT c."isNsfw"`}
      ${ctx.communityId ? Prisma.sql`AND p."communityId" = ${ctx.communityId}::uuid` : Prisma.empty}
      ${notBlocked(ctx, Prisma.sql`cm."userId"`)}
      ${notBlocked(ctx, Prisma.sql`p."userId"`)}`;
}

const COMMENT_ORDER: Record<SearchSort, Prisma.Sql> = {
  relevance: Prisma.sql`ts_rank_cd(cm."searchVector", s.query) DESC, (cm.upvotes - cm.downvotes) DESC, cm."createdAt" DESC, cm.id`,
  new: Prisma.sql`cm."createdAt" DESC, cm.id`,
  top: Prisma.sql`(cm.upvotes - cm.downvotes) DESC, cm."createdAt" DESC, cm.id`,
};

async function countComments(ctx: Context) {
  const [row] = await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n ${commentsFrom(ctx)}`;
  return row?.n ?? 0;
}

async function findCommentIds(ctx: Context, sort: SearchSort, limit: number, offset: number) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT cm.id ${commentsFrom(ctx)}
    ORDER BY ${COMMENT_ORDER[sort]}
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
      username: string | null;
      image: string | null;
      postId: string;
      postTitle: string;
      communityName: string;
    }[]
  >`
    SELECT cm.id,
      ts_headline(${TS_CONFIG}, cm.body, s.query,
        CASE WHEN length(cm.body) <= ${COMMENT_WHOLE_MAX} THEN ${HEADLINE_TITLE} ELSE ${HEADLINE_BODY} END) AS snippet,
      (cm.upvotes - cm.downvotes)::int AS score,
      cm."createdAt", u.username, u.image,
      p.id AS "postId", p.title AS "postTitle", c.name AS "communityName"
    FROM "Comment" cm
    JOIN "User" u ON u.id = cm."userId"
    JOIN "Post" p ON p.id = cm."postId"
    JOIN "Community" c ON c.id = p."communityId"
    CROSS JOIN LATERAL (SELECT to_tsquery(${TS_CONFIG}, ${ctx.tsQuery}) AS query) s
    WHERE cm.id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`;
  return inOrder(ids, rows).map((r) => ({
    id: r.id,
    snippet: parseHighlight(r.snippet),
    score: r.score,
    createdAt: r.createdAt.toISOString(),
    author: { username: r.username, image: r.image },
    post: { id: r.postId, title: r.postTitle, communityName: r.communityName },
    href: `${postPath(r.communityName, r.postId, r.postTitle)}#comment-${r.id}`,
  }));
}

// ─── Communities ─────────────────────────────────────────────────────────────

/** Every word appears in the name or description, or nearly does (a small typo). */
function termsMatch(column: Prisma.Sql, likeTerms: string[]) {
  return Prisma.join(
    likeTerms.map(
      (t) =>
        Prisma.sql`(${column} LIKE '%' || search_normalize(${t}) || '%' OR search_normalize(${t}) <% ${column})`
    ),
    " AND "
  );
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

function communitiesFrom(ctx: Context) {
  return Prisma.sql`
    FROM "Community" c
    WHERE NOT c."isUserProfile"
      ${ctx.nsfw ? Prisma.empty : Prisma.sql`AND NOT c."isNsfw"`}
      AND ${termsMatch(Prisma.sql`c."searchText"`, ctx.likeTerms)}`;
}

const MEMBERS = Prisma.sql`(SELECT count(*) FROM "CommunityMember" m WHERE m."communityId" = c.id)`;

function communityOrder(ctx: Context, sort: SearchSort) {
  switch (sort) {
    case "new":
      return Prisma.sql`c."createdAt" DESC, c.id`;
    case "top":
      return Prisma.sql`${MEMBERS} DESC, c."createdAt" DESC, c.id`;
    case "relevance":
      return Prisma.sql`${nameRank(Prisma.sql`c.name`, Prisma.sql`c."searchText"`, ctx.phrase)} DESC, ${MEMBERS} DESC, c.id`;
  }
}

async function countCommunities(ctx: Context) {
  const [row] = await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n ${communitiesFrom(ctx)}`;
  return row?.n ?? 0;
}

async function findCommunityIds(ctx: Context, sort: SearchSort, limit: number, offset: number) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT c.id ${communitiesFrom(ctx)}
    ORDER BY ${communityOrder(ctx, sort)}
    LIMIT ${limit} OFFSET ${offset}`;
  return rows.map((r) => r.id);
}

async function communityHits(ctx: Context, ids: string[]): Promise<CommunitySearchHit[]> {
  const [rows, joined] = await Promise.all([
    prisma.community.findMany({
      where: { id: { in: ids } },
      include: { _count: { select: { members: true, posts: true } } },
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
    memberCount: c._count.members,
    postCount: c._count.posts,
    createdAt: c.createdAt.toISOString(),
    joined: joinedIds.has(c.id),
    owned: !!ctx.viewerId && c.ownerId === ctx.viewerId,
  }));
}

// ─── Users ───────────────────────────────────────────────────────────────────

function usersFrom(ctx: Context) {
  return Prisma.sql`
    FROM "User" u
    WHERE u.username IS NOT NULL
      AND ${termsMatch(Prisma.sql`u."searchText"`, ctx.likeTerms)}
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

async function countUsers(ctx: Context) {
  const [row] = await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n ${usersFrom(ctx)}`;
  return row?.n ?? 0;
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
    select: { id: true, username: true, name: true, image: true, postKarma: true, commentKarma: true, createdAt: true },
  });
  return inOrder(ids, rows).map((u) => ({
    id: u.id,
    username: u.username!,
    name: u.name,
    image: u.image,
    karma: u.postKarma + u.commentKarma,
    createdAt: u.createdAt.toISOString(),
  }));
}

// ─── Entry points ────────────────────────────────────────────────────────────

async function countAll(ctx: Context): Promise<SearchCounts> {
  // A scoped search only looks at that community's posts.
  const [posts, comments, communities, users] = await Promise.all([
    countPosts(ctx),
    ctx.communityId ? Promise.resolve(0) : countComments(ctx),
    ctx.communityId ? Promise.resolve(0) : countCommunities(ctx),
    ctx.communityId ? Promise.resolve(0) : countUsers(ctx),
  ]);
  return { posts, comments, communities, users };
}

/**
 * One page of results for the search page (#124), with counts for every
 * type so the tabs can show them. A query that is too short, or a scope that
 * doesn't exist, gives an empty result rather than an error.
 */
export async function search(params: SearchParams, viewer: SearchViewer): Promise<ServiceResult<SearchResults>> {
  const { success: allowed } = await checkRateLimit(searchRateLimit, viewer.viewerId ?? viewer.ip);
  if (!allowed) return fail("RATE_LIMITED", "You're searching very fast. Please wait a moment and try again.");

  const { ctx, community } = await buildContext(params, viewer.viewerId);
  const base = { query: params.q, sort: params.sort, page: params.page, community: community && { name: community.name } };
  // Communities and people aren't inside a community: a scoped search is about posts.
  const type: SearchType = community ? "posts" : params.type;

  if (!ctx) {
    return ok("", { ...base, type, items: [], total: 0, pageCount: 1, counts: NO_COUNTS } as SearchResults);
  }

  const offset = offsetFor(params.page);
  const limit = SEARCH_LIMITS.pageSize;
  const counts = countAll(ctx);

  if (type === "posts") {
    const ids = await findPostIds(ctx, params.sort, limit, offset);
    const [items, c] = await Promise.all([postHits(ctx, ids), counts]);
    return ok("", { ...base, type, items, total: c.posts, pageCount: pageCountFor(c.posts), counts: c });
  }
  if (type === "comments") {
    const ids = await findCommentIds(ctx, params.sort, limit, offset);
    const [items, c] = await Promise.all([commentHits(ctx, ids), counts]);
    return ok("", { ...base, type, items, total: c.comments, pageCount: pageCountFor(c.comments), counts: c });
  }
  if (type === "communities") {
    const ids = await findCommunityIds(ctx, params.sort, limit, offset);
    const [items, c] = await Promise.all([communityHits(ctx, ids), counts]);
    return ok("", { ...base, type, items, total: c.communities, pageCount: pageCountFor(c.communities), counts: c });
  }
  const ids = await findUserIds(ctx, params.sort, limit, offset);
  const [items, c] = await Promise.all([userHits(ids), counts]);
  return ok("", { ...base, type, items, total: c.users, pageCount: pageCountFor(c.users), counts: c });
}

export type SearchSuggestions = {
  communities: { name: string; isNsfw: boolean; memberCount: number }[];
  users: { username: string; name: string | null; image: string | null }[];
  posts: { id: string; title: HighlightSegment[]; communityName: string }[];
};

const NO_SUGGESTIONS: SearchSuggestions = { communities: [], users: [], posts: [] };

/**
 * The best few of each type for the quick search in the header (#125),
 * ranked by relevance. A community scope applies to posts only.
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

  const [communityIds, userIds, postIds] = await Promise.all([
    findCommunityIds(unscoped, "relevance", nc, 0),
    findUserIds(unscoped, "relevance", nu, 0),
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
