-- Post flairs (#320): moderators manage a community's flairs, authors pick one.
-- AlterEnum
ALTER TYPE "ModActionType" ADD VALUE 'CHANGE_POST_FLAIR';

-- AlterTable
ALTER TABLE "Community" ADD COLUMN "flairRequired" BOOLEAN NOT NULL DEFAULT false;

-- Only #RRGGBB colours are kept; anything else falls back to the community's colour.
UPDATE "PostFlair" SET "colorHex" = NULL WHERE "colorHex" IS NOT NULL AND "colorHex" !~ '^#[0-9A-Fa-f]{6}$';

-- AlterTable
ALTER TABLE "PostFlair" ALTER COLUMN "name" SET DATA TYPE CITEXT,
ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "displayOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "PostFlair_communityId_name_key" ON "PostFlair"("communityId", "name");

-- CreateIndex
CREATE INDEX "Post_flairId_idx" ON "Post"("flairId");
