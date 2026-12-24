-- The final account deletion now deletes badges, staff titles and the staff
-- address behind them (#413). This clears what earlier deletions left.
-- Accounts still in their 30-day grace period have no "deletedAt" and keep theirs.
DELETE FROM "UserBadge" b
USING "User" u
WHERE u.id = b."userId" AND u."deletedAt" IS NOT NULL;

-- The same for the push addresses of their phones.
DELETE FROM "PushToken" t
USING "MobileSession" s, "User" u
WHERE s.id = t."mobileSessionId" AND u.id = s."userId" AND u."deletedAt" IS NOT NULL;
