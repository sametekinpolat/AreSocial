-- Media uploads (#31): Media becomes the upload record with its lifecycle.
CREATE TYPE "MediaStatus" AS ENUM ('PENDING', 'PROCESSING', 'READY', 'FAILED');
CREATE TYPE "MediaPurpose" AS ENUM ('POST_IMAGE', 'POST_VIDEO', 'AVATAR', 'BANNER');

ALTER TABLE "Media"
  ADD COLUMN "purpose" "MediaPurpose" NOT NULL DEFAULT 'POST_IMAGE',
  ADD COLUMN "status" "MediaStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "sourceKey" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "declaredMime" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "declaredSize" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "detectedMime" TEXT,
  ADD COLUMN "sha256" TEXT,
  ADD COLUMN "width" INTEGER,
  ADD COLUMN "height" INTEGER,
  ADD COLUMN "variants" JSONB,
  ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "altText" TEXT,
  ADD COLUMN "failureReason" TEXT,
  ADD COLUMN "processedAt" TIMESTAMP(3),
  ADD COLUMN "attachedAt" TIMESTAMP(3);

-- Uploads were never enabled, so any older rows only held external URLs that
-- the new pipeline did not produce. Mark them failed: they stop rendering
-- and the cleanup job removes them.
UPDATE "Media" SET "status" = 'FAILED', "failureReason" = 'Legacy row';

ALTER TABLE "Media" DROP COLUMN "mediaUrl";

-- Defaults were only for existing rows; the app always sets these.
ALTER TABLE "Media"
  ALTER COLUMN "purpose" DROP DEFAULT,
  ALTER COLUMN "sourceKey" DROP DEFAULT,
  ALTER COLUMN "declaredMime" DROP DEFAULT,
  ALTER COLUMN "declaredSize" DROP DEFAULT;

CREATE INDEX "Media_userId_status_idx" ON "Media"("userId", "status");
CREATE INDEX "Media_postId_position_idx" ON "Media"("postId", "position");
CREATE INDEX "Media_status_uploadedAt_idx" ON "Media"("status", "uploadedAt");
