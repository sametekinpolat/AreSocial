-- People are told about moderation decisions and community roles (#537).
ALTER TYPE "NotificationType" ADD VALUE 'MODERATION';
ALTER TYPE "NotificationType" ADD VALUE 'COMMUNITY_ROLE';

-- What was done, for the types above.
ALTER TABLE "Notification" ADD COLUMN "details" JSONB;
