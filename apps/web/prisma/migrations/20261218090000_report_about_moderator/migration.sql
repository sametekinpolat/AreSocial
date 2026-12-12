-- #142: reports about a community's owner or moderators also go to the
-- global moderators, and the reported moderator can't handle them.
ALTER TABLE "Report" ADD COLUMN "aboutModerator" BOOLEAN NOT NULL DEFAULT false;

-- Open reports filed before this change: flag the ones about a moderator or
-- the owner, and send them to the global queue too.
UPDATE "Report" r
SET "aboutModerator" = true,
    "platformStatus" = COALESCE(r."platformStatus", 'PENDING')
FROM "Community" c
WHERE r."communityId" = c."id"
  AND r."status" = 'PENDING'
  AND (
    r."reportedUserId" = c."ownerId"
    OR EXISTS (
      SELECT 1 FROM "CommunityModerator" m
      WHERE m."communityId" = c."id" AND m."userId" = r."reportedUserId"
    )
  );
