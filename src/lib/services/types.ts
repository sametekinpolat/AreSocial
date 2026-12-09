/**
 * Data shapes the services hand to clients (web pages today, the mobile app
 * later). Plain JSON — dates are ISO strings — and free of Prisma or React
 * imports so any client can share them.
 */

export type PostEventInfo = {
  id: string;
  startTime: string;
  endTime: string;
  participantCount: number;
  isParticipating: boolean;
};

export type PostCardData = {
  id: string;
  title: string;
  body: string | null;
  createdAt: string;
  upvotes: number;
  downvotes: number;
  myVote: 1 | -1 | null;
  commentCount: number;
  communityName: string;
  authorHandle: string;
  authorId: string;
  isPinned?: boolean;
  flair?: { name: string; colorHex: string | null } | null;
  event: PostEventInfo | null;
};

/** Feed items also carry the author's display name. */
export type FeedPostData = PostCardData & { authorName: string };
