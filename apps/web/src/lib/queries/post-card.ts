import { MediaAccess, MediaStatus, MediaType, Prisma, PostStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import { previewTextOf } from "@/lib/preview-text";
import { noBlockWith } from "@/lib/services/blocks";
import { displayVariant, srcSet } from "@/lib/media/keys";
import { toLinkPreview } from "@/lib/media/link-preview-store";
import { publicMediaUrl } from "@/lib/media/config";
import { postExcerpt, type FeedPostData, type PostMedia } from "@aresocial/shared/posts";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { autolinkDoc } from "@aresocial/shared/rich-text/autolink";
import { tidyDoc } from "@aresocial/shared/rich-text/tidy";
import { DELETED_AUTHOR, authorState, authorStateSelect, contentKeptSql, removesContentWhere, type AuthorStateFields } from "@/lib/queries/account-visibility";
import { staffBadgeOf, staffBadgeSelect } from "@/lib/queries/badges";

/** Matches no user; keeps per-viewer relation filters valid for guests. */
export const NO_USER = "00000000-0000-0000-0000-000000000000";

/**
 * What a PostCard needs from the post itself, including the viewer's vote and
 * RSVP. The comment and participant numbers come from `cardCounts`: a
 * `_count` here would count every comment on the site for each page (#387).
 */
export function postCardInclude(viewerId?: string | null) {
  const viewer = viewerId || NO_USER;
  return {
    user: { select: { id: true, username: true, name: true, image: true, ...authorStateSelect, ...staffBadgeSelect } },
    community: { select: { name: true } },
    flair: { select: { id: true, name: true, colorHex: true } },
    // Only processed, public uploads, in gallery order. Hidden media is only
    // ever shown through signed URLs (services/media getRemovedPostMedia).
    media: {
      where: { status: MediaStatus.READY, access: MediaAccess.PUBLIC },
      select: { id: true, type: true, purpose: true, variants: true, width: true, height: true, altText: true, caption: true },
      orderBy: [{ position: "asc" }, { uploadedAt: "asc" }],
    },
    linkPreview: { select: { status: true, title: true, siteName: true, imageVariants: true } },
    votes: { where: { userId: viewer }, select: { voteValue: true } },
    saves: { where: { userId: viewer }, select: { userId: true } },
    event: {
      select: {
        id: true,
        startTime: true,
        endTime: true,
        participants: { where: { userId: viewer }, select: { userId: true } },
      },
    },
  } satisfies Prisma.PostInclude;
}

export type PostCardRow = Prisma.PostGetPayload<{ include: ReturnType<typeof postCardInclude> }>;

/**
 * Visible posts only: published, not deleted, not removed with an account
 * waiting for deletion (#144), and not in a deleted community (#399). Under `NOT`, so callers can still
 * spread this and add their own `user` or `community` filter. Change
 * `isPostVisible` and `visiblePostSql` with it; a test compares them.
 */
export const visiblePostWhere = {
  status: PostStatus.PUBLISHED,
  isDeleted: false,
  NOT: [{ user: removesContentWhere }, { community: { deletedAt: { not: null } } }],
} satisfies Prisma.PostWhereInput;

/** Select these on a post to ask `isPostVisible`. */
export const postVisibilitySelect = {
  status: true,
  isDeleted: true,
  user: { select: authorStateSelect },
  community: { select: { deletedAt: true } },
} satisfies Prisma.PostSelect;

type PostVisibilityFields = { status: PostStatus; isDeleted: boolean; user: AuthorStateFields; community: { deletedAt: Date | null } };

/** `visiblePostWhere` for a post that is already loaded (#472). */
export function isPostVisible(post: PostVisibilityFields): boolean {
  return post.status === PostStatus.PUBLISHED && !post.isDeleted && authorState(post.user) !== "removed" && !post.community.deletedAt;
}

/** `visiblePostWhere` in SQL, for the post whose id is in `idColumn` (#472). */
export function visiblePostSql(idColumn: Prisma.Sql) {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM "Post" vp JOIN "Community" vc ON vc.id = vp."communityId"
    WHERE vp.id = ${idColumn} AND vp.status = 'PUBLISHED' AND NOT vp."isDeleted" AND vc."deletedAt" IS NULL
      AND ${contentKeptSql(Prisma.sql`vp."userId"`)}
  )`;
}

/**
 * Comments shown with their text: not deleted, and not removed with an
 * account waiting for deletion (#144). Others show as [removed] in threads.
 */
export const visibleCommentWhere = {
  isDeleted: false,
  NOT: { user: removesContentWhere },
} satisfies Prisma.CommentWhereInput;

/** Participants per event, for these events only (#387). Events nobody joined are missing. */
export async function participantCounts(eventIds: string[]): Promise<Map<string, number>> {
  if (eventIds.length === 0) return new Map();
  const rows = await prisma.eventParticipant.groupBy({
    by: ["eventId"],
    where: { eventId: { in: eventIds } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.eventId, r._count._all]));
}

/** Visible comments per post, for these posts only (#387). Posts without any are missing. */
async function commentCounts(postIds: string[]): Promise<Map<string, number>> {
  if (postIds.length === 0) return new Map();
  const rows = await prisma.comment.groupBy({
    by: ["postId"],
    where: { postId: { in: postIds }, ...visibleCommentWhere },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.postId, r._count._all]));
}

type CardCounts = { comments: Map<string, number>; participants: Map<string, number> };

/** The numbers on these posts' cards. */
async function cardCounts(rows: { id: string; event: { id: string } | null }[]): Promise<CardCounts> {
  const [comments, participants] = await Promise.all([
    commentCounts(rows.map((r) => r.id)),
    participantCounts(rows.flatMap((r) => (r.event ? [r.event.id] : []))),
  ]);
  return { comments, participants };
}

/** Most pinned posts a community shows on top of its feed (#202). */
export const MAX_PINNED_POSTS = 2;

/**
 * Pins that still count (#202): an event announcement stops being pinned
 * once its event has ended, without anything having to unpin it.
 */
export function activePinWhere(now = new Date()): Prisma.PostWhereInput {
  return { isPinned: true, OR: [{ event: { is: null } }, { event: { is: { endTime: { gt: now } } } }] };
}

function isActivePin(p: PostCardRow, now: Date): boolean {
  return p.isPinned && (!p.event || p.event.endTime > now);
}

/**
 * One media kind per post: a link embed wins, then photos. Videos render
 * once video processing lands (#31 follow-up). A link shows its preview once
 * the worker has fetched it (#104).
 */
function toPostMedia(p: PostCardRow): PostMedia | null {
  if (p.linkUrl) {
    const preview = toLinkPreview(p.linkPreview);
    return p.linkPreviewHiddenByMod
      ? { kind: "link", url: p.linkUrl, preview: null, previewHiddenByModerator: true }
      : { kind: "link", url: p.linkUrl, preview };
  }
  const photos = p.media.flatMap((m) => {
    if (m.type !== MediaType.IMAGE) return [];
    const variant = displayVariant("POST_IMAGE", m.variants);
    const url = variant && publicMediaUrl(variant.key);
    if (!variant || !url) return [];
    return [
      { id: m.id, url, srcSet: srcSet(m.variants), alt: m.altText, caption: m.caption, width: variant.width, height: variant.height },
    ];
  });
  return photos.length ? { kind: "photos", photos } : null;
}

/**
 * `full` sends the whole body (one post: its page, `GET /posts/{id}`).
 * Lists send only an excerpt (#206): a page of long posts was several
 * hundred KB, and cards only show three lines.
 */
function toPostCardData(
  p: PostCardRow,
  counts: CardCounts,
  { full = false, now = new Date() }: { full?: boolean; now?: Date } = {}
): FeedPostData {
  // An account waiting for deletion (#144): no name, link or id on its posts.
  const gone = authorState(p.user) !== "listed";
  return {
    id: p.id,
    title: p.title,
    body: full ? p.body : null,
    // Sanitized before it was stored (validations/post.ts). Tidied and autolinked
    // again for posts stored before those steps existed (#443, #148).
    content: full && p.content ? autolinkDoc(tidyDoc(p.content as RichTextDoc)) : null,
    excerpt: postExcerpt(previewTextOf(p)),
    media: toPostMedia(p),
    createdAt: p.createdAt.toISOString(),
    upvotes: p.upvotes,
    downvotes: p.downvotes,
    myVote: (p.votes[0]?.voteValue ?? null) as 1 | -1 | null,
    isSaved: p.saves.length > 0,
    commentCount: counts.comments.get(p.id) ?? 0,
    communityName: p.community.name,
    authorId: gone ? "" : p.userId,
    authorHandle: gone ? DELETED_AUTHOR : displayName(p.user, "anonymous"),
    authorUsername: gone ? null : p.user.username,
    authorImage: gone ? null : p.user.image,
    authorName: gone ? DELETED_AUTHOR : p.user.name || displayName(p.user, "Anonymous"),
    authorBadge: gone ? null : staffBadgeOf(p.user),
    isPinned: isActivePin(p, now),
    flair: p.flair ? { id: p.flair.id, name: p.flair.name, colorHex: p.flair.colorHex } : null,
    event: p.event
      ? {
          id: p.event.id,
          startTime: p.event.startTime.toISOString(),
          endTime: p.event.endTime.toISOString(),
          participantCount: counts.participants.get(p.event.id) ?? 0,
          isParticipating: p.event.participants.length > 0,
        }
      : null,
  };
}

/**
 * Fetch posts ready for PostCard. A signed-in viewer never gets posts by
 * someone they blocked or who blocked them (#89); moderation views query
 * posts directly instead.
 */
export async function findPostCards(
  args: Omit<Prisma.PostFindManyArgs, "include" | "select" | "omit">,
  viewerId?: string | null,
  { full = false }: { full?: boolean } = {}
) {
  const where = viewerId ? { AND: [args.where ?? {}, { user: noBlockWith(viewerId) }] } : args.where;
  const rows = await prisma.post.findMany({
    ...args,
    where,
    include: postCardInclude(viewerId),
    // Lists never read the editor JSON (#206).
    omit: full ? undefined : { content: true },
  });
  const cards = rows as PostCardRow[];
  const counts = await cardCounts(cards);
  const now = new Date();
  return cards.map((card) => toPostCardData(card, counts, { full, now }));
}
