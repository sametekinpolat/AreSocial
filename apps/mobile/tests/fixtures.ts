import type { FeedPostData } from "@aresocial/shared/posts";

/** A post as the API returns it, with overrides. */
export function makePost(overrides: Partial<FeedPostData> = {}): FeedPostData {
  return {
    id: "8a6c4e1e-2f3b-4c5d-9e8f-0a1b2c3d4e5f",
    title: "Study group tonight",
    body: "Bring your notes.",
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Bring your notes." }] }] },
    media: null,
    createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    upvotes: 12,
    downvotes: 2,
    myVote: null,
    commentCount: 4,
    communityName: "cs_students",
    authorHandle: "maya",
    authorId: "u1",
    authorName: "Maya",
    isPinned: false,
    flair: null,
    event: null,
    ...overrides,
  };
}
