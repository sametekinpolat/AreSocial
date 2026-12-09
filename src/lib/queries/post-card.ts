import { MediaType, Prisma, PostStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import type { FeedPostData, PostMedia } from "@/lib/services/types";
import type { RichTextDoc } from "@/lib/rich-text/schema";

/** Matches no user; keeps per-viewer relation filters valid for guests. */
export const NO_USER = "00000000-0000-0000-0000-000000000000";

/** Everything a PostCard needs, including the viewer's vote and RSVP. */
export function postCardInclude(viewerId?: string | null) {
  const viewer = viewerId || NO_USER;
  return {
    user: { select: { id: true, username: true, name: true, email: true } },
    community: { select: { name: true } },
    flair: { select: { name: true, colorHex: true } },
    media: { select: { id: true, mediaUrl: true, type: true }, orderBy: { uploadedAt: "asc" } },
    votes: { where: { userId: viewer }, select: { voteValue: true } },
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
 * One media kind per post: a link embed wins, then a video, then photos.
 * Link previews and photo sizes arrive with the media backend (#31).
 */
function toPostMedia(p: PostCardRow): PostMedia | null {
  if (p.linkUrl) return { kind: "link", url: p.linkUrl, preview: null };
  const video = p.media.find((m) => m.type === MediaType.VIDEO);
  if (video) return { kind: "video", video: { id: video.id, url: video.mediaUrl, posterUrl: null } };
  const photos = p.media.filter((m) => m.type === MediaType.IMAGE);
  if (photos.length) {
    return {
      kind: "photos",
      photos: photos.map((m) => ({ id: m.id, url: m.mediaUrl, alt: null, width: null, height: null })),
    };
  }
  return null;
}

export function toPostCardData(p: PostCardRow): FeedPostData {
  return {
    id: p.id,
    title: p.title,
    body: p.body,
    // Sanitized before it was stored (validations/post.ts).
    content: (p.content as RichTextDoc | null) ?? null,
    media: toPostMedia(p),
    createdAt: p.createdAt.toISOString(),
    upvotes: p.upvotes,
    downvotes: p.downvotes,
    myVote: (p.votes[0]?.voteValue ?? null) as 1 | -1 | null,
    commentCount: p._count.comments,
    communityName: p.community.name,
    authorId: p.userId,
    authorHandle: displayName(p.user, "anonymous"),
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

/** Fetch posts ready for PostCard. */
export async function findPostCards(
  args: Omit<Prisma.PostFindManyArgs, "include" | "select">,
  viewerId?: string | null
) {
  const rows = await prisma.post.findMany({ ...args, include: postCardInclude(viewerId) });
  return rows.map(toPostCardData);
}
