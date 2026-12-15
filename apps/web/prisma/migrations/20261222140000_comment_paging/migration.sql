-- Comment pages (#205): a post's top-level comments, and one comment's
-- replies, oldest first. The second index also serves the foreign key, so it
-- replaces the old one on "parentCommentId" alone.

-- CreateIndex
CREATE INDEX "Comment_top_level_idx" ON "Comment"("postId", "createdAt", "id") WHERE ("parentCommentId" IS NULL);

-- CreateIndex
CREATE INDEX "Comment_parentCommentId_createdAt_id_idx" ON "Comment"("parentCommentId", "createdAt", "id");

-- DropIndex
DROP INDEX "Comment_parentCommentId_idx";
