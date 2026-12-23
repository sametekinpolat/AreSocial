import { MediaAccess, MediaStatus, MediaType, Prisma, PostStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import { noBlockWith } from "@/lib/services/blocks";
import { displayVariant, srcSet } from "@/lib/media/keys";
import { toLinkPreview } from "@/lib/media/link-preview-store";
import { publicMediaUrl } from "@/lib/media/config";
import { postExcerpt, type FeedPostData, type PostMedia } from "@aresocial/shared/posts";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { autolinkDoc } from "@aresocial/shared/rich-text/autolink";
import { DELETED_AUTHOR, authorState, authorStateSelect, removesContentWhere } from "@/lib/queries/account-visibility";
import { staffBadgeOf, staffBadgeSelect } from "@/lib/queries/badges";

/** Matches no user; keeps per-viewer relation filters valid for guests. */
export const NO_USER = "00000000-0000-0000-0000-000000000000";

/** Everything a PostCard needs, including the viewer's vote and RSVP. */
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
    _count: { select: { comments: { where: visibleCommentWhere } } },
    event: {
      select: {
        id: true,
        startTime: true,
        endTime: true,
        _count: { select: { participants: true } },
        participants: { where: { userId: viewer }, select: { userId: true } },
      },
    },
  } satisfies Prisma.PostInclude;
}

export type PostCardRow = Prisma.PostGetPayload<{ include: ReturnType<typeof postCardInclude> }>;

/**
 * Visible posts only: published, not deleted, not removed with an account
 * waiting for deletion (#144), and not in a deleted community (#399). Under `NOT`, so callers can still
 * spread this and add their own `user` or `community` filter.
 */
export const visiblePostWhere = {
  status: PostStatus.PUBLISHED,
  isDeleted: false,
  NOT: [{ user: removesContentWhere }, { community: { deletedAt: { not: null } } }],
} satisfies Prisma.PostWhereInput;

/**
 * Comments shown with their text: not deleted, and not removed with an
 * account waiting for deletion (#144). Others show as [removed] in threads.
 */
export const visibleCommentWhere = {
  isDeleted: false,
  NOT: { user: removesContentWhere },
} satisfies Prisma.CommentWhereInput;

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
export function toPostCardData(p: PostCardRow, { full = false, now = new Date() }: { full?: boolean; now?: Date } = {}): FeedPostData {
  // An account waiting for deletion (#144): no name, link or id on its posts.
  const gone = authorState(p.user) !== "listed";
  return {
    id: p.id,
    title: p.title,
    body: full ? p.body : null,
    // Sanitized before it was stored (validations/post.ts). Autolinked again so
    // posts stored before autolinking existed get clickable URLs too.
    content: full && p.content ? autolinkDoc(p.content as RichTextDoc) : null,
    excerpt: postExcerpt(p.body),
    media: toPostMedia(p),
    createdAt: p.createdAt.toISOString(),
    upvotes: p.upvotes,
    downvotes: p.downvotes,
    myVote: (p.votes[0]?.voteValue ?? null) as 1 | -1 | null,
    isSaved: p.saves.length > 0,
    commentCount: p._count.comments,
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
          participantCount: p.event._count.participants,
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
  const now = new Date();
  return rows.map((row) => toPostCardData(row as PostCardRow, { full, now }));
}
