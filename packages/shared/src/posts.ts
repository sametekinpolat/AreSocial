/**
 * Post shapes the services hand to clients (web pages and the mobile API).
 * Plain JSON — dates are ISO strings — and free of Prisma or React
 * imports so any client can share them.
 */

import type { BadgeDisplay } from "./badges";

import type { RichTextDoc } from "./rich-text/schema";

export type PostEventInfo = {
  id: string;
  startTime: string;
  endTime: string;
  participantCount: number;
  isParticipating: boolean;
};

/** Preview fetched for a link embed (#31). `null` until one exists. */
export type LinkPreview = {
  imageUrl: string | null;
  title: string | null;
  siteName: string | null;
};

export type PostPhoto = {
  id: string;
  url: string;
  /** Responsive renditions for `srcset`, when there is more than one. */
  srcSet?: string | null;
  alt: string | null;
  /** Shown under the photo and in the full-screen viewer. */
  caption?: string | null;
  width: number | null;
  height: number | null;
};

export type PostVideo = {
  id: string;
  url: string;
  posterUrl: string | null;
};

/** A post carries at most one kind of media. */
export type PostMedia =
  | {
      kind: "link";
      url: string;
      preview: LinkPreview | null;
      /** A moderator hid this post's preview (#104); the author can't turn it back on. */
      previewHiddenByModerator?: boolean;
    }
  | { kind: "photos"; photos: PostPhoto[] }
  | { kind: "video"; video: PostVideo };

/** Longest feed-card excerpt, in characters (#206). */
export const POST_EXCERPT_LENGTH = 300;

/** The start of a plain-text body for a card: whitespace folded, cut at a word. */
export function postExcerpt(body: string | null | undefined, max = POST_EXCERPT_LENGTH): string {
  const text = (body ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : text.slice(0, max)).trimEnd()}…`;
}

export type PostCardData = {
  id: string;
  title: string;
  /**
   * Plain text derived from `content` (search, previews, fallbacks). Only
   * sent for one post (`GET /posts/{id}`, the post page); `null` in lists.
   */
  body: string | null;
  /** Rich text body; rendered by RichTextContent. Only sent for one post, like `body`. */
  content: RichTextDoc | null;
  /**
   * The start of the body as plain text, for feed cards (#206): at most
   * `POST_EXCERPT_LENGTH` characters, cut at a word and ending in "…" when
   * there is more. Empty when the post has no body.
   */
  excerpt: string;
  media: PostMedia | null;
  createdAt: string;
  upvotes: number;
  downvotes: number;
  myVote: 1 | -1 | null;
  /** Whether the viewer saved the post (#108); `false` for guests. */
  isSaved: boolean;
  commentCount: number;
  communityName: string;
  /** How to show the author: username, display name or generated nickname (#168). */
  authorHandle: string;
  /** The author's username, for "u/" and the profile link; `null` if they have none yet (#168). */
  authorUsername: string | null;
  /** The author's profile photo (#265); `null` without one, or when the author is hidden. */
  authorImage: string | null;
  authorId: string;
  /** The author's university staff title (#138), the only badge shown next to a name. */
  authorBadge?: BadgeDisplay | null;
  isPinned?: boolean;
  /** The post's flair (#320); a retired one still shows. */
  flair?: { id: string; name: string; colorHex: string | null } | null;
  event: PostEventInfo | null;
};

/** Feed items also carry the author's display name. */
export type FeedPostData = PostCardData & { authorName: string };
