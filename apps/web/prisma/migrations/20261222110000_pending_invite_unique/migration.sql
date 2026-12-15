-- One pending invite per person and community (#212). Before this, two quick
-- requests could both pass the "already pending" check.
--
-- Older duplicates are closed first (the newest pending invite stays), so
-- the unique index can be built. `updatedAt` is left alone on purpose: these
-- weren't declined by the invitee and must not start the re-invite cooldown.
UPDATE "CommunityInvite" AS i
SET "status" = 'REJECTED'
WHERE i."status" = 'PENDING'
  AND EXISTS (
    SELECT 1 FROM "CommunityInvite" AS newer
    WHERE newer."communityId" = i."communityId"
      AND newer."inviteeId" = i."inviteeId"
      AND newer."status" = 'PENDING'
      AND (newer."createdAt", newer."id") > (i."createdAt", i."id")
  );

-- CreateIndex
CREATE UNIQUE INDEX "CommunityInvite_one_pending_key" ON "CommunityInvite"("communityId", "inviteeId") WHERE (status = 'PENDING');
