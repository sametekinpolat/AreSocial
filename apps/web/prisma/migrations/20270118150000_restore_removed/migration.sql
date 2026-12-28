-- Restoring a removed post or comment (#454): who removed it, and when.
CREATE TYPE "RemovalLevel" AS ENUM ('COMMUNITY', 'PLATFORM');

ALTER TYPE "ModActionType" ADD VALUE 'RESTORE_POST';
ALTER TYPE "ModActionType" ADD VALUE 'RESTORE_COMMENT';

ALTER TABLE "Post" ADD COLUMN "removalLevel" "RemovalLevel",
ADD COLUMN "removedAt" TIMESTAMP(3),
ADD COLUMN "removedById" UUID;

ALTER TABLE "Comment" ADD COLUMN "removalLevel" "RemovalLevel",
ADD COLUMN "removedAt" TIMESTAMP(3),
ADD COLUMN "removedById" UUID;

-- Existing removals, from the mod log. A removal was the AreSocial team's when
-- it came from a site-wide report, or from a global moderator who isn't on the
-- community's own team (decidedByTeam in lib/services/moderation-notices.ts).
-- What someone deleted with their account stays empty: it can't be restored.
UPDATE "Post" p
SET "removalLevel" = l."level", "removedAt" = l."createdAt", "removedById" = l."moderatorId"
FROM (
  SELECT DISTINCT ON (m."targetPostId")
    m."targetPostId", m."createdAt", m."moderatorId",
    (CASE
      WHEN m."details" ->> 'via' = 'platform_report' THEN 'PLATFORM'
      WHEN EXISTS (SELECT 1 FROM "GlobalModerator" g WHERE g."userId" = m."moderatorId")
        AND NOT EXISTS (SELECT 1 FROM "Community" c WHERE c."id" = m."communityId" AND c."ownerId" = m."moderatorId")
        AND NOT EXISTS (SELECT 1 FROM "CommunityModerator" cm WHERE cm."communityId" = m."communityId" AND cm."userId" = m."moderatorId")
        THEN 'PLATFORM'
      ELSE 'COMMUNITY'
    END)::"RemovalLevel" AS "level"
  FROM "ModLog" m
  WHERE m."action" = 'REMOVE_POST' AND m."targetPostId" IS NOT NULL
  ORDER BY m."targetPostId", m."createdAt" DESC
) l
WHERE p."id" = l."targetPostId" AND p."isDeleted"
  AND NOT EXISTS (SELECT 1 FROM "User" u WHERE u."id" = p."userId" AND u."deletedAt" IS NOT NULL AND u."deletionRemovesContent");

-- Comments the same way, except those removed by resolving a community report:
-- that used to log a removal even when the author had deleted the comment
-- first, so nobody can tell which ones were theirs to keep deleted.
UPDATE "Comment" t
SET "removalLevel" = l."level", "removedAt" = l."createdAt", "removedById" = l."moderatorId"
FROM (
  SELECT DISTINCT ON (m."targetCommentId")
    m."targetCommentId", m."createdAt", m."moderatorId",
    (CASE
      WHEN m."details" ->> 'via' = 'platform_report' THEN 'PLATFORM'
      WHEN EXISTS (SELECT 1 FROM "GlobalModerator" g WHERE g."userId" = m."moderatorId")
        AND NOT EXISTS (SELECT 1 FROM "Community" c WHERE c."id" = m."communityId" AND c."ownerId" = m."moderatorId")
        AND NOT EXISTS (SELECT 1 FROM "CommunityModerator" cm WHERE cm."communityId" = m."communityId" AND cm."userId" = m."moderatorId")
        THEN 'PLATFORM'
      ELSE 'COMMUNITY'
    END)::"RemovalLevel" AS "level"
  FROM "ModLog" m
  WHERE m."action" = 'REMOVE_COMMENT' AND m."targetCommentId" IS NOT NULL
  ORDER BY m."targetCommentId", m."createdAt" DESC
) l
WHERE t."id" = l."targetCommentId" AND t."isDeleted" AND t."removedByMod"
  AND NOT EXISTS (
    SELECT 1 FROM "ModLog" r
    WHERE r."targetCommentId" = t."id" AND r."action" = 'REMOVE_COMMENT' AND r."details" ->> 'via' = 'report_resolve'
  )
  AND NOT EXISTS (SELECT 1 FROM "User" u WHERE u."id" = t."userId" AND u."deletedAt" IS NOT NULL AND u."deletionRemovesContent");

-- The Removed list of the mod tools, latest removal first.
CREATE INDEX "Post_removed_idx" ON "Post"("communityId", "removedAt" DESC, "id" DESC) WHERE ("removalLevel" IS NOT NULL);
CREATE INDEX "Comment_removed_idx" ON "Comment"("removedAt" DESC, "id" DESC) WHERE ("removalLevel" IS NOT NULL);
