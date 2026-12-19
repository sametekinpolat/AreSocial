import type { CommentData } from "@aresocial/shared/comments";
import type { FeedPostData } from "@aresocial/shared/posts";

/** A post as the API returns it, with overrides. */
export function makePost(overrides: Partial<FeedPostData> = {}): FeedPostData {
  return {
    id: "8a6c4e1e-2f3b-4c5d-9e8f-0a1b2c3d4e5f",
    title: "Study group tonight",
    body: "Bring your notes.",
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Bring your notes." }] }] },
    excerpt: "Bring your notes.",
    media: null,
    createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    upvotes: 12,
    downvotes: 2,
    myVote: null,
    isSaved: false,
    commentCount: 4,
    communityName: "cs_students",
    authorHandle: "maya",
    authorUsername: overrides.authorHandle ?? "maya",
    authorImage: null,
    authorId: "u1",
    authorName: "Maya",
    isPinned: false,
    flair: null,
    event: null,
    ...overrides,
  };
}

export function makeComment(overrides: Partial<CommentData> = {}): CommentData {
  return {
    id: "c1",
    body: "Nice post.",
    content: null,
    isPinned: false,
    isDeleted: false,
    removedByMod: false,
    upvotes: 1,
    downvotes: 0,
    createdAt: "2026-12-01T10:00:00.000Z",
    parentCommentId: null,
    authorId: "u-ada",
    authorHandle: "ada",
    authorUsername: overrides.authorHandle ?? "ada",
    authorImage: null,
    authorKarma: 10,
    myVote: null,
    isSaved: false,
    isHidden: false,
    isUnavailable: false,
    replyCount: 0,
    ...overrides,
  };
}

/** A verified staff title (#138), as the API sends it next to names. */
export const LECTURER_BADGE = { id: "b1", name: "Lecturer", description: "Verified university staff", icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" } as const;
