-- Unanswered community invites expire (#459).
ALTER TYPE "InviteStatus" ADD VALUE 'EXPIRED';

-- Whether a declined or expired invite counts towards the ones after which
-- new invites to that person are silent.
ALTER TABLE "CommunityInvite" ADD COLUMN "countsAsRefused" BOOLEAN NOT NULL DEFAULT true;

-- Joining settles invites from now on. People who are members already: their
-- pending invite counts as accepted, its notification as read, and earlier
-- ones no longer count. Old pending invites of others are closed by the
-- daily clean-up.
UPDATE "Notification" AS n
SET "isRead" = true
FROM "CommunityInvite" AS i
JOIN "CommunityMember" AS m ON m."communityId" = i."communityId" AND m."userId" = i."inviteeId"
WHERE n."inviteId" = i.id AND n."userId" = i."inviteeId" AND i."status" = 'PENDING' AND NOT n."isRead";

UPDATE "CommunityInvite" AS i
SET "status" = CASE WHEN i."status" = 'PENDING' THEN 'ACCEPTED'::"InviteStatus" ELSE i."status" END,
    "countsAsRefused" = false
FROM "CommunityMember" AS m
WHERE m."communityId" = i."communityId" AND m."userId" = i."inviteeId";
