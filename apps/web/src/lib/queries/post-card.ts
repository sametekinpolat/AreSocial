import { MediaAccess, MediaStatus, MediaType, Prisma, PostStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import { noBlockWith } from "@/lib/services/blocks";
import { displayVariant, srcSet } from "@/lib/media/keys";
import { toLinkPreview } from "@/lib/media/link-preview-store";
import { publicMediaUrl } from "@/lib/media/config";
import type { FeedPostData, PostMedia } from "@aresocial/shared/posts";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { autolinkDoc } from "@aresocial/shared/rich-text/autolink";

/** Matches no user; keeps per-viewer relation filters valid for guests. */
export const NO_USER = "00000000-0000-0000-0000-000000000000";

/** Everything a PostCard needs, including the viewer's vote and RSVP. */
export function postCardInclude(viewerId?: string | null) {
  const viewer = viewerId || NO_USER;
  return {
    user: { select: { id: true, username: true, name: true } },
    community: { select: { name: true } },
    flair: { select: { name: true, colorHex: true } },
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
    _count: { select: { comments: { where: { isDeleted: false } } } },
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

/** Visible posts only (published, not deleted). */
export const visiblePostWhere = {
  status: PostStatus.PUBLISHED,
  isDeleted: false,
} satisfies Prisma.PostWhereInput;

/**
 * One media kind per post: a link embed wins, then photos. Videos render
 * once video processing lands (#31 follow-up). A link shows its preview once
 * the worker has fetched it (#104).
 */
function toPostMedia(p: PostCardRow): PostMedia | null {
  if (p.linkUrl) return { kind: "link", url: p.linkUrl, preview: toLinkPreview(p.linkPreview) };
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

export function toPostCardData(p: PostCardRow): FeedPostData {
  return {
    id: p.id,
    title: p.title,
    body: p.body,
    // Sanitized before it was stored (validations/post.ts). Autolinked again so
    // posts stored before autolinking existed get clickable URLs too.
    content: p.content ? autolinkDoc(p.content as RichTextDoc) : null,
    media: toPostMedia(p),
    createdAt: p.createdAt.toISOString(),
    upvotes: p.upvotes,
    downvotes: p.downvotes,
    myVote: (p.votes[0]?.voteValue ?? null) as 1 | -1 | null,
    isSaved: p.saves.length > 0,
    commentCount: p._count.comments,
    communityName: p.community.name,
    authorId: p.userId,
    authorHandle: displayName(p.user, "anonymous"),
    authorUsername: p.user.username,
    authorName: p.user.name || displayName(p.user, "Anonymous"),
    isPinned: p.isPinned,
    flair: p.flair ? { name: p.flair.name, colorHex: p.flair.colorHex } : null,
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
  args: Omit<Prisma.PostFindManyArgs, "include" | "select">,
  viewerId?: string | null
) {
  const where = viewerId ? { AND: [args.where ?? {}, { user: noBlockWith(viewerId) }] } : args.where;
  const rows = await prisma.post.findMany({ ...args, where, include: postCardInclude(viewerId) });
  return rows.map(toPostCardData);
}
