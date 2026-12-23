-- A community ban ends the membership (#401). Until now a ban left the
-- membership and RSVPs in place, so remove them for the people who are banned
-- today. Expired bans don't count. Owners, moderators and global moderators are
-- skipped: they can no longer be banned this way, and are handled by hand.
-- No schema changes. Community."memberCount" follows by trigger.
-- One statement, so it happens completely or not at all.

WITH banned AS (
  SELECT DISTINCT r."userId", r."communityId"
  FROM "CommunityRestriction" r
  JOIN "Community" c ON c."id" = r."communityId"
  WHERE r."type" = 'BAN'
    AND (r."expiresAt" IS NULL OR r."expiresAt" > (now() AT TIME ZONE 'UTC'))
    AND c."ownerId" IS DISTINCT FROM r."userId"
    AND NOT EXISTS (SELECT 1 FROM "CommunityModerator" m WHERE m."userId" = r."userId" AND m."communityId" = r."communityId")
    AND NOT EXISTS (SELECT 1 FROM "GlobalModerator" g WHERE g."userId" = r."userId")
), cancelled_rsvps AS (
  DELETE FROM "EventParticipant" p
  USING "Event" e, banned b
  WHERE p."eventId" = e."id"
    AND e."communityId" = b."communityId"
    AND p."userId" = b."userId"
    AND e."endTime" > (now() AT TIME ZONE 'UTC')
)
DELETE FROM "CommunityMember" m
USING banned b
WHERE m."userId" = b."userId" AND m."communityId" = b."communityId";
