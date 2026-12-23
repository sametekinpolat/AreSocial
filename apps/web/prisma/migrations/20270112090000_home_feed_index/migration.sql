-- The home feed never used its index (#387): Prisma sends the status as a
-- cast from text, and Postgres can't match that to `status = 'PUBLISHED'` in
-- the index's condition. Without it the index fits the real query; the few
-- posts that aren't published are skipped while reading.

-- CreateIndex
CREATE INDEX "Post_not_deleted_createdAt_id_idx" ON "Post"("createdAt" DESC, "id" DESC) WHERE (NOT "isDeleted");

-- DropIndex
DROP INDEX "Post_visible_createdAt_id_idx";
