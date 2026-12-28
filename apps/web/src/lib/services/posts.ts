import { recordOrigin } from "@/lib/services/content-origin";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import { CommunityStatus, Prisma, PostStatus } from "@/generated/prisma/client";
import { CreatePostSchema, UpdatePostSchema } from "@aresocial/shared/validations/post";
import type { PostMediaInput } from "@aresocial/shared/validations/media";
import { MAX_PINNED_POSTS, activePinWhere, findPostCards, visiblePostWhere } from "@/lib/queries/post-card";
import { banProblem, closedFail, isClosed, writeProblem } from "@/lib/services/community-access";
import { bump, setVoteChange, type VoteValue } from "@/lib/services/votes";
import { noBlockWith } from "@/lib/services/blocks";
import { insertPost } from "@/lib/services/insert-post";
import { createOnce, keyInUse, removedSince, sameJson } from "@/lib/services/client-key";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import type { DraftChanged } from "@aresocial/shared/client-key";
import type { FeedPostData } from "@aresocial/shared/posts";
import type { Page } from "@aresocial/shared/api";
import { HOME_TOP_DAYS } from "@aresocial/shared/home-feed";
import { COMMUNITY_POST_SORTS, HOME_FEED_SORTS, type CommunityPostSort, type HomeFeedSort } from "@aresocial/shared/validations/api";
import { decodeCursor, encodeCursor, type DecodedCursor } from "@/lib/pagination";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { MediaAttachError, attachPostImages, checkPostImages, removePostImages, replacePostImages } from "@/lib/media/post-images";
import { requestMediaRelocation, restrictMedia } from "@/lib/media/access";
import { ensureLinkPreview } from "@/lib/media/link-preview-store";
import { checkPostFlair } from "@/lib/services/flairs";

// ─── Reads ────────────────────────────────────────────────────────────────────

/** Posts per batch of a feed. On community pages, active pins come on top of the first batch. */
export const FEED_PAGE_SIZE = 25;

export { COMMUNITY_POST_SORTS, type CommunityPostSort };

type FeedSort = CommunityPostSort | HomeFeedSort;

/** Order of the unpinned posts; the id breaks ties so batches never overlap. */
const SORT_FIELD = { new: "createdAt", top: "upvotes", controversial: "downvotes" } as const;

function sortOrder(sort: FeedSort): Prisma.PostOrderByWithRelationInput[] {
  if (sort === "events") return [{ event: { startTime: "asc" } }, { id: "asc" }];
  return [{ [SORT_FIELD[sort]]: "desc" }, { id: "desc" }];
}

/** Posts that come after the cursor in `sort` order. */
function afterCursor(sort: FeedSort, { value, id }: DecodedCursor<"date" | "count">): Prisma.PostWhereInput {
  if (sort === "events") {
    const startTime = value as Date;
    return { OR: [{ event: { is: { startTime: { gt: startTime } } } }, { event: { is: { startTime } }, id: { gt: id } }] };
  }
  const field = SORT_FIELD[sort];
  return { OR: [{ [field]: { lt: value } }, { [field]: value, id: { lt: id } }] };
}

const cursorKind = (sort: FeedSort) => (sort === "new" || sort === "events" ? "date" : "count");

function cursorOf(scope: string, sort: FeedSort, post: FeedPostData): string {
  const value = {
    new: post.createdAt,
    top: post.upvotes,
    controversial: post.downvotes,
    // Only posts with an event are in that feed.
    events: post.event?.startTime ?? "",
  }[sort];
  return encodeCursor({ scope, value, id: post.id });
}

const INVALID_CURSOR = "That page link is not valid. Reload the feed and try again.";

/**
 * One batch of a feed for infinite scroll. With `pinnedFirst` (community
 * pages only, #202) the first batch starts with up to MAX_PINNED_POSTS
 * active pins, newest first; every batch leaves those out, so they never
 * show twice. Pins past the cap, and event announcements whose event has
 * ended, are ordinary posts again.
 */
async function feedPage(
  scope: string,
  where: Prisma.PostWhereInput,
  sort: FeedSort,
  rawCursor: string | null | undefined,
  viewerId: string | null,
  { pinnedFirst = false }: { pinnedFirst?: boolean } = {}
): Promise<ServiceResult<Page<FeedPostData>>> {
  const cursor = decodeCursor(rawCursor, scope, cursorKind(sort));
  if (cursor === "invalid") return fail("INVALID", INVALID_CURSOR);
  const after = cursor ? afterCursor(sort, cursor) : {};

  const orderBy = sortOrder(sort);
  const pinnedIds = pinnedFirst
    ? (
        await prisma.post.findMany({
          where: { ...where, ...activePinWhere() },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: MAX_PINNED_POSTS,
          select: { id: true },
        })
      ).map((p) => p.id)
    : [];
  const unpinned = pinnedIds.length ? { ...where, id: { notIn: pinnedIds } } : where;

  const [pinned, rows] = await Promise.all([
    cursor || pinnedIds.length === 0
      ? []
      : findPostCards({ where: { id: { in: pinnedIds } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] }, viewerId),
    findPostCards({ where: { AND: [unpinned, after] }, orderBy, take: FEED_PAGE_SIZE + 1 }, viewerId),
  ]);
  const items = rows.slice(0, FEED_PAGE_SIZE);
  const last = items.at(-1);
  const nextCursor = rows.length > FEED_PAGE_SIZE && last ? cursorOf(scope, sort, last) : null;
  return ok("Feed loaded.", { items: [...pinned, ...items], nextCursor });
}

/** The posts in each home feed (#420), from every community. */
function homeFeedWhere(sort: HomeFeedSort): Prisma.PostWhereInput {
  const now = Date.now();
  switch (sort) {
    case "new":
      return visiblePostWhere;
    case "top":
      return { ...visiblePostWhere, createdAt: { gt: new Date(now - HOME_TOP_DAYS * 24 * 60 * 60_000) } };
    case "events":
      // Nobody can RSVP in a closed community.
      return { ...visiblePostWhere, event: { is: { endTime: { gt: new Date(now) } } }, community: { status: CommunityStatus.ACTIVE } };
  }
}

/**
 * Home feed (#420): every visible post, newest first; `top`: the last
 * HOME_TOP_DAYS days, most upvoted first; `events`: events that haven't ended,
 * soonest first. Pins are a community moderator's choice for their own
 * community, so they get no special place here (#202).
 */
export function getHomeFeedPage(viewerId: string | null, cursor?: string | null, sort: HomeFeedSort = "new") {
  // Latest keeps the scope from before there were sorts: installed apps and open pages hold its cursors.
  return feedPage(sort === "new" ? "home" : `home:${sort}`, homeFeedWhere(sort), sort, cursor, viewerId);
}

/** The first posts of the Events feed, for the "Upcoming events" box (#420). */
export function getUpcomingEventPosts(viewerId: string | null, take: number): Promise<FeedPostData[]> {
  return findPostCards({ where: homeFeedWhere("events"), orderBy: sortOrder("events"), take }, viewerId);
}

export function parseHomeFeedSort(raw: unknown): HomeFeedSort {
  return HOME_FEED_SORTS.includes(raw as HomeFeedSort) ? (raw as HomeFeedSort) : "new";
}

/** First batch of the home feed. */
export async function getHomeFeed(viewerId: string | null): Promise<FeedPostData[]> {
  const page = await getHomeFeedPage(viewerId);
  return page.ok ? page.data.items : [];
}

export function parseCommunityPostSort(raw: string | undefined): CommunityPostSort {
  return COMMUNITY_POST_SORTS.includes(raw as CommunityPostSort) ? (raw as CommunityPostSort) : "new";
}

/**
 * Someone's posts on their profile, newest first, one batch at a time. Pins
 * belong to communities, so they get no special place here.
 */
export function getUserPostsPage(userId: string, viewerId: string | null, cursor?: string | null) {
  return feedPage(`user:${userId}`, { userId, ...visiblePostWhere }, "new", cursor, viewerId);
}

/**
 * A community's posts in `sort` order, one batch at a time. With `flairId`
 * (#320) only posts with that flair, pins included.
 */
export function getCommunityPostsPage(
  communityId: string,
  sort: CommunityPostSort,
  viewerId: string | null,
  cursor?: string | null,
  flairId?: string | null
) {
  const scope = `community:${communityId}:${sort}${flairId ? `:${flairId}` : ""}`;
  return feedPage(scope, { communityId, ...(flairId ? { flairId } : {}), ...visiblePostWhere }, sort, cursor, viewerId, {
    pinnedFirst: true,
  });
}

/** First batch of a community's posts. */
export async function getCommunityPosts(
  communityId: string,
  sort: CommunityPostSort,
  viewerId: string | null,
  flairId?: string | null
): Promise<FeedPostData[]> {
  const page = await getCommunityPostsPage(communityId, sort, viewerId, null, flairId);
  return page.ok ? page.data.items : [];
}

/** One visible post, shaped for a PostCard; `null` if missing or removed. */
export async function getPost(postId: string, viewerId: string | null): Promise<FeedPostData | null> {
  const [post] = await findPostCards({ where: { id: postId, ...visiblePostWhere }, take: 1 }, viewerId, { full: true });
  return post ?? null;
}

/** One visible post as lists show it, with an excerpt instead of the full body; `null` if missing or removed. */
export async function getPostForList(postId: string, viewerId: string): Promise<FeedPostData | null> {
  const [post] = await findPostCards({ where: { id: postId, ...visiblePostWhere }, take: 1 }, viewerId);
  return post ?? null;
}

/**
 * The author of a visible post the viewer can't see because they blocked
 * them, so the post page can offer to unblock; `null` otherwise.
 */
export async function getBlockedPostAuthor(postId: string, viewerId: string | null) {
  if (!viewerId) return null;
  const post = await prisma.post.findUnique({
    where: { id: postId, ...visiblePostWhere, user: { blocksReceived: { some: { blockerId: viewerId } } } },
    select: { user: { select: { id: true, username: true, name: true } } },
  });
  return post ? { id: post.user.id, handle: displayName(post.user, "user") } : null;
}

/**
 * Whether the viewer may see a post, like `GET /posts/{id}`: "blocked" when
 * the viewer blocked its author (they may unblock), "missing" when it's
 * gone, removed, or its author blocked the viewer.
 */
export async function postAccess(postId: string, viewerId: string | null): Promise<"visible" | "blocked" | "missing"> {
  const visible = await prisma.post.findFirst({
    where: { id: postId, ...visiblePostWhere, ...(viewerId ? { user: noBlockWith(viewerId) } : {}) },
    select: { id: true },
  });
  if (visible) return "visible";
  return (await getBlockedPostAuthor(postId, viewerId)) ? "blocked" : "missing";
}

/**
 * The full body of the user's own post, for editing from a feed card:
 * lists only carry an excerpt (#206).
 */
export async function getOwnPostBody(
  userId: string,
  postId: string
): Promise<ServiceResult<{ content: RichTextDoc | null; body: string | null }>> {
  const post = await prisma.post.findUnique({
    where: { id: postId, ...visiblePostWhere },
    select: { userId: true, content: true, body: true },
  });
  if (!post || post.userId !== userId) return fail("NOT_FOUND", "Post could not be found.");
  return ok("", { content: (post.content as RichTextDoc | null) ?? null, body: post.body });
}

/** Where a visible post is: enough to build its canonical URL. */
export async function getPostLocation(postId: string) {
  return prisma.post.findUnique({
    where: { id: postId, ...visiblePostWhere },
    select: { id: true, title: true, flairId: true, community: { select: { id: true, name: true } } },
  });
}

// ─── Writes ───────────────────────────────────────────────────────────────────

/**
 * `content` is the editor's JSON document (object or JSON string); `body` is
 * accepted as plain text from clients without the editor. `media` is one
 * `PostMediaInput` (see validations/media.ts).
 */
export type CreatePostInput = {
  title: unknown;
  content?: unknown;
  body?: unknown;
  /** The body's plain-text length on the client; see BODY_LOST_MESSAGE. */
  bodyLength?: unknown;
  media?: unknown;
  communityId: unknown;
  /** One of the community's active flairs (#320), or null / left out for none. */
  flairId?: unknown;
  /** One per draft, so sending it again is safe (#369). */
  clientKey?: unknown;
};

/** Prisma needs DbNull, not null, to clear a JSON column. */
function jsonContent(content: RichTextDoc | null) {
  return content ? (content as Prisma.InputJsonValue) : Prisma.DbNull;
}

type NewPost = ReturnType<typeof CreatePostSchema.parse>;
type CreatedPost = { postId: string } & DraftChanged;
const POSTED = "Your post is now live in the feed.";

export async function createPost(userId: string, input: CreatePostInput): Promise<ServiceResult<CreatedPost>> {
  const validated = CreatePostSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Post could not be created.");
  const post = validated.data;
  return createOnce(
    post.clientKey,
    (key) => findSavedPost(userId, key, post),
    () => savePost(userId, post)
  );
}

/** The post an earlier try with this key saved (#369), and whether the draft changed since. */
async function findSavedPost(userId: string, clientKey: string, draft: NewPost): Promise<ServiceResult<CreatedPost> | null> {
  const saved = await prisma.post.findUnique({
    where: { userId_clientKey: { userId, clientKey } },
    select: {
      id: true,
      title: true,
      body: true,
      content: true,
      linkUrl: true,
      linkPreviewId: true,
      communityId: true,
      flairId: true,
      event: { select: { id: true } },
      media: { where: { purpose: "POST_IMAGE" }, orderBy: { position: "asc" }, select: { id: true, caption: true } },
    },
  });
  if (!saved) return null;
  if (saved.event) return keyInUse();
  if (!(await prisma.post.count({ where: { id: saved.id, ...visiblePostWhere } }))) return removedSince("post");

  const { media } = draft;
  const link = media?.kind === "link" ? media : null;
  const photos = media?.kind === "photos" ? media.uploadIds.map((id, i) => ({ id, caption: media.captions?.[i] || null })) : [];
  const same =
    saved.title === draft.title &&
    saved.body === (draft.body || null) &&
    sameJson(saved.content, draft.content) &&
    saved.communityId === draft.communityId &&
    saved.flairId === draft.flairId &&
    saved.linkUrl === (link?.url ?? null) &&
    // The author took the link's preview off since. (None may also mean it couldn't be requested.)
    !(link?.preview === false && saved.linkPreviewId) &&
    sameJson(saved.media, photos);
  return ok(POSTED, { postId: saved.id, ...(same ? {} : { draftChanged: true as const }) });
}

async function savePost(userId: string, draft: NewPost): Promise<ServiceResult<CreatedPost>> {
  const { title, content, body, previewText, media, communityId, flairId, clientKey } = draft;

  // Video processing is a follow-up of #31.
  if (media?.kind === "video") return fail("INVALID", "Video posts are coming soon.");
  // Photos were uploaded and processed beforehand (services/media.ts).
  if (media?.kind === "photos") {
    const problem = await checkPostImages(userId, media.uploadIds);
    if (problem) return fail("INVALID", problem);
  }

  return guard("createPost", "Something went wrong while saving the post.", async () => {
    // Only where the author is a member (#195): there is no fallback community.
    const membership = await prisma.communityMember.findUnique({
      where: { userId_communityId: { userId, communityId } },
      select: { userId: true },
    });
    if (!membership) return fail("FORBIDDEN", "You are not a member of that community.");
    const denied = await writeProblem(userId, communityId);
    if (denied) return denied;
    const flairProblem = await checkPostFlair(communityId, flairId);
    if (flairProblem) return flairProblem;

    // Link preview (#104): shared per URL and fetched by the worker. Posting
    // never waits for it or fails because of it.
    const linkPreviewId = await linkPreviewIdFor(media);

    // Interactive transaction so the self-vote and photos can reference the
    // new post. Self-vote does NOT count toward post karma (AC #58).
    let post: { id: string };
    try {
      post = await prisma.$transaction(async (tx) => {
        const created = await insertPost(tx, userId, {
          title,
          body: body || null,
          previewText,
          content: jsonContent(content),
          linkUrl: media?.kind === "link" ? media.url : null,
          linkPreviewId,
          communityId,
          flairId,
          clientKey,
        });
        if (media?.kind === "photos") {
          await attachPostImages(tx, userId, created.id, media.uploadIds, media.captions);
        }
        return created;
      });
    } catch (error) {
      if (error instanceof MediaAttachError) return fail("CONFLICT", error.message);
      throw error;
    }

    return ok(POSTED, { postId: post.id });
  });
}

/** Loads a live post and checks the user wrote it. */
async function findOwnPost(userId: string, postId: string, verb: "edit" | "delete") {
  if (!postId) return fail("NOT_FOUND", "Post could not be found.");
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { userId: true, isDeleted: true, communityId: true },
  });
  if (!post || post.isDeleted) return fail("NOT_FOUND", "Post could not be found.");
  if (post.userId !== userId) return fail("FORBIDDEN", `You are not allowed to ${verb} this post.`);
  // Deleting your own post still works in a closed community (#196) or while banned or muted (#400); editing doesn't.
  return verb === "edit" ? writeProblem(userId, post.communityId) : null;
}

/** Link preview row for a link post, or null (removed by the author, or none could be requested). */
async function linkPreviewIdFor(media: PostMediaInput | null | undefined): Promise<string | null> {
  if (media?.kind !== "link" || media.preview === false) return null;
  return ensureLinkPreview(media.url).then(
    (row) => row.id,
    (error) => {
      console.error("link preview: could not be requested", error);
      return null;
    }
  );
}

/**
 * Edits a post. Its media changes only when `media` is given: a link, the
 * full list of photos (kept ones by id, plus new uploads), or `null` for
 * none. Every edit records what the post said before (PostEditHistory);
 * removed photos become evidence (see replacePostImages).
 */
export async function updatePost(
  userId: string,
  postId: string,
  input: { title: unknown; content?: unknown; body?: unknown; bodyLength?: unknown; media?: unknown; flairId?: unknown }
): Promise<ServiceResult> {
  // Same order as before: a missing id wins over invalid fields.
  if (!postId) return fail("NOT_FOUND", "Post could not be found.");
  const validated = UpdatePostSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Post could not be updated.");

  const denied = await findOwnPost(userId, postId, "edit");
  if (denied) return denied;

  const { title, content, body, previewText, media, flairId } = validated.data;
  if (flairId !== undefined) {
    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { communityId: true, flairId: true } });
    const flairProblem = await checkPostFlair(post.communityId, flairId, post.flairId);
    if (flairProblem) return flairProblem;
  }
  const changesMedia = media !== undefined;
  if (changesMedia) {
    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { status: true, linkPreviewHiddenByMod: true } });
    if (post.status !== PostStatus.PUBLISHED) return fail("FORBIDDEN", "This post was removed, so its media can't be changed.");
    // A preview a moderator hid stays off (#104).
    if (post.linkPreviewHiddenByMod && media?.kind === "link") media.preview = false;
  }
  if (media?.kind === "video") return fail("INVALID", "Video posts are coming soon.");
  if (media?.kind === "photos") {
    const attached = await prisma.media.findMany({
      where: { postId, purpose: "POST_IMAGE", id: { in: media.uploadIds } },
      select: { id: true },
    });
    const kept = new Set(attached.map((m) => m.id));
    const added = media.uploadIds.filter((id) => !kept.has(id));
    const problem = added.length ? await checkPostImages(userId, added) : null;
    if (problem) return fail("INVALID", problem);
  }

  return guard("updatePost", "Something went wrong while updating the post.", async () => {
    const linkPreviewId = changesMedia ? await linkPreviewIdFor(media) : undefined;
    try {
      await prisma.$transaction(async (tx) => {
        const before = await tx.post.findUniqueOrThrow({
          where: { id: postId },
          select: { title: true, body: true, content: true, linkUrl: true },
        });
        await tx.postEditHistory.create({
          data: {
            postId,
            previousTitle: before.title,
            previousBody: before.body,
            previousContent: (before.content as Prisma.InputJsonValue | null) ?? Prisma.DbNull,
            previousLinkUrl: before.linkUrl,
          },
        });
        await recordOrigin(tx, "POST_EDIT", postId, userId);
        await tx.post.update({
          where: { id: postId },
          data: {
            title,
            body: body || null,
            previewText,
            content: jsonContent(content),
            ...(flairId !== undefined ? { flairId } : {}),
            ...(changesMedia ? { linkUrl: media?.kind === "link" ? media.url : null, linkPreviewId } : {}),
          },
        });
        if (media?.kind === "photos") await replacePostImages(tx, userId, postId, media.uploadIds, media.captions);
        else if (changesMedia) await removePostImages(tx, postId);
      });
    } catch (error) {
      if (error instanceof MediaAttachError) return fail("CONFLICT", error.message);
      throw error;
    }
    return ok("Post updated.");
  });
}

export async function deletePost(userId: string, postId: string): Promise<ServiceResult<{ communityName: string }>> {
  const denied = await findOwnPost(userId, postId, "delete");
  if (denied) return denied;

  return guard("deletePost", "Something went wrong while deleting the post.", async () => {
    // The author's own deletion: only global moderators may still see the photos.
    const { hidden, community } = await prisma.$transaction(async (tx) => {
      const { community } = await tx.post.update({
        where: { id: postId },
        data: { isDeleted: true, status: PostStatus.REMOVED },
        select: { community: { select: { name: true } } },
      });
      return { hidden: await restrictMedia(tx, { postId }, "ADMINS"), community };
    });
    requestMediaRelocation(hidden);
    return ok("Post deleted.", { communityName: community.name });
  });
}

/**
 * Sets the viewer's vote on a post (API #176, web #201): 1, -1 or 0 for
 * none. Idempotent: the same value twice changes nothing the second time.
 * Votes by one user on one post run one at a time, so a double-sent request
 * can't count twice. Posts the viewer can't see (removed, or a block either way) are
 * NOT_FOUND; the route turns a block by the viewer into FORBIDDEN, like GET.
 */
export async function setPostVote(
  userId: string,
  postId: string,
  value: VoteValue | 0
): Promise<ServiceResult<{ upvotes: number; downvotes: number; myVote: VoteValue | null }>> {
  const post = await prisma.post.findUnique({
    where: { id: postId, ...visiblePostWhere, user: noBlockWith(userId) },
    select: { userId: true, communityId: true, community: { select: { status: true } } },
  });
  if (!post) return fail("NOT_FOUND", "Post not found.");
  if (isClosed(post.community.status)) return closedFail();
  // A ban stops voting, but not taking a vote back (#401).
  const denied = value === 0 ? null : await banProblem(userId, post.communityId);
  if (denied) return denied;

  return guard("setPostVote", "Something went wrong.", () =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`post-vote:${userId}:${postId}`}))`;
      const key = { userId_postId: { userId, postId } };
      const existing = await tx.postVote.findUnique({ where: key, select: { voteValue: true } });
      const change = setVoteChange(existing?.voteValue, value);

      if (change) {
        if (change.kind === "create") await tx.postVote.create({ data: { userId, postId, voteValue: value } });
        else if (change.kind === "update") await tx.postVote.update({ where: key, data: { voteValue: value, votedAt: new Date() } });
        else await tx.postVote.delete({ where: key });
        // Self-votes never affect karma (AC #58).
        if (post.userId !== userId) {
          await tx.user.update({ where: { id: post.userId }, data: { postKarma: { increment: change.karma } } });
        }
      }
      const counts = await tx.post.update({
        where: { id: postId },
        data: change ? { upvotes: bump(change.up), downvotes: bump(change.down) } : {},
        select: { upvotes: true, downvotes: true },
      });
      return ok("Vote recorded.", { ...counts, myVote: value === 0 ? null : value });
    })
  );
}
