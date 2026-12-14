/**
 * Post shapes the services hand to clients (web pages and the mobile API).
 * Plain JSON — dates are ISO strings — and free of Prisma or React
 * imports so any client can share them.
 */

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
  | { kind: "link"; url: string; preview: LinkPreview | null }
  | { kind: "photos"; photos: PostPhoto[] }
  | { kind: "video"; video: PostVideo };

export type PostCardData = {
  id: string;
  title: string;
  /** Plain text derived from `content` (search, previews, fallbacks). */
  body: string | null;
  /** Rich text body; rendered by RichTextContent. */
  content: RichTextDoc | null;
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
  authorId: string;
  isPinned?: boolean;
  flair?: { name: string; colorHex: string | null } | null;
  event: PostEventInfo | null;
};

/** Feed items also carry the author's display name. */
export type FeedPostData = PostCardData & { authorName: string };
