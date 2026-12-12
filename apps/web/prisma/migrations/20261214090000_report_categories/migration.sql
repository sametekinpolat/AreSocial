-- Reports (#113): site-wide categories with their own review status for
-- global moderators, and reports that belong to no community.

CREATE TYPE "ReportCategory" AS ENUM ('HARASSMENT', 'HATE', 'VIOLENCE', 'PERSONAL_INFO', 'SEXUAL_CONTENT', 'SELF_HARM', 'IMPERSONATION', 'SPAM', 'ILLEGAL', 'OTHER');

ALTER TABLE "Report"
  ADD COLUMN "category" "ReportCategory",
  ADD COLUMN "categoryDetail" TEXT,
  ADD COLUMN "platformStatus" "ReportStatus",
  ALTER COLUMN "communityId" DROP NOT NULL;

CREATE INDEX "Report_platformStatus_idx" ON "Report"("platformStatus");

ALTER TABLE "ModLog" ALTER COLUMN "communityId" DROP NOT NULL;
