import { randomUUID } from "node:crypto";
import { COMMUNITY, USERS } from "./data";
import { idOf, query } from "./db";

/** A post by the member in the seeded community, with one comment of theirs. */
export async function makePost() {
  const [communityId, userId] = await Promise.all([idOf("Community", "name", COMMUNITY.name), idOf("User", "username", USERS.member.username)]);
  const post = { id: randomUUID(), title: `Drafts ${randomUUID().slice(0, 8)}` };
  await query(
    `INSERT INTO "Post" (id, "communityId", "userId", title, body, status, "updatedAt") VALUES ($1, $2, $3, $4, 'Text.', 'PUBLISHED', now())`,
    [post.id, communityId, userId, post.title]
  );
  await query(`INSERT INTO "Comment" (id, "postId", "userId", body, "updatedAt") VALUES ($1, $2, $3, 'First comment', now())`, [
    randomUUID(),
    post.id,
    userId,
  ]);
  return post;
}
