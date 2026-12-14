-- A lost refresh reply no longer ends the session (#208): keep the hash of
-- the refresh token the current one replaced, and when.

-- AlterTable
ALTER TABLE "MobileSession" ADD COLUMN "previousRefreshTokenHash" TEXT,
ADD COLUMN "rotatedAt" TIMESTAMP(3);
