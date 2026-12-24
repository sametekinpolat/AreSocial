-- The moderation queues read reports by status, in date order (#410). Both
-- indexes start with the column of the one they replace.
CREATE INDEX "Report_communityId_status_createdAt_id_idx" ON "Report"("communityId", "status", "createdAt", "id");
CREATE INDEX "Report_platformStatus_createdAt_id_idx" ON "Report"("platformStatus", "createdAt", "id");
DROP INDEX "Report_communityId_idx";
DROP INDEX "Report_platformStatus_idx";
