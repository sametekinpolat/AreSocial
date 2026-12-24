import { PostStatus, type Prisma } from "@/generated/prisma/client";
import { recordOrigin } from "@/lib/services/content-origin";

/**
 * Publishes a post inside the caller's transaction: the post, the author's
 * self-vote and the record of where it came from (#267, #412). Every post
 * goes through here, so none can miss its record; a unit test
 * (insert-post.test.ts) refuses other inserts.
 */
export async function insertPost(
  tx: Prisma.TransactionClient,
  userId: string,
  data: Omit<Prisma.PostUncheckedCreateInput, "userId" | "status" | "upvotes">
): Promise<{ id: string }> {
  const post = await tx.post.create({
    data: { ...data, userId, status: PostStatus.PUBLISHED, upvotes: 1 }, // author self-vote
    select: { id: true },
  });
  await tx.postVote.create({ data: { userId, postId: post.id, voteValue: 1 } });
  await recordOrigin(tx, "POST_CREATE", post.id, userId);
  return post;
}
