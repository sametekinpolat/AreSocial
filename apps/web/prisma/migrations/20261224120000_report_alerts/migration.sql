-- Moderators are told about new reports (#146).
ALTER TYPE "NotificationType" ADD VALUE 'REPORTS';
ALTER TYPE "NotificationType" ADD VALUE 'URGENT_REPORT';

ALTER TABLE "Notification" ADD COLUMN "communityId" UUID, ADD COLUMN "reportId" UUID;

CREATE INDEX "Notification_communityId_idx" ON "Notification"("communityId");
CREATE INDEX "Notification_reportId_idx" ON "Notification"("reportId");

ALTER TABLE "Notification" ADD CONSTRAINT "Notification_communityId_fkey"
  FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_reportId_fkey"
  FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;
