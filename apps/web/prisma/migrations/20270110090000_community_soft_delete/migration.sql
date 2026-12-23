-- Deleting a community hides it instead of erasing it (#399).

ALTER TABLE "Community" ADD COLUMN "deletedAt" TIMESTAMP(3),
ADD COLUMN "deletedById" UUID;

ALTER TABLE "Community" ADD CONSTRAINT "Community_deletedById_fkey"
  FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- The database refuses to erase a community that still has posts, reports or a mod log.
ALTER TABLE "ModLog" DROP CONSTRAINT "ModLog_communityId_fkey";
ALTER TABLE "ModLog" ADD CONSTRAINT "ModLog_communityId_fkey"
  FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Post" DROP CONSTRAINT "Post_communityId_fkey";
ALTER TABLE "Post" ADD CONSTRAINT "Post_communityId_fkey"
  FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Report" DROP CONSTRAINT "Report_communityId_fkey";
ALTER TABLE "Report" ADD CONSTRAINT "Report_communityId_fkey"
  FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Links to posts and comments that had no index (missed in #197).
CREATE INDEX "ModLog_targetPostId_idx" ON "ModLog"("targetPostId");
CREATE INDEX "ModLog_targetCommentId_idx" ON "ModLog"("targetCommentId");
CREATE INDEX "Report_postId_idx" ON "Report"("postId");
CREATE INDEX "Report_commentId_idx" ON "Report"("commentId");
CREATE INDEX "Media_commentId_idx" ON "Media"("commentId");
