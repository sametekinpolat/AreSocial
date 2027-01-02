-- Handling a report looks for the unread report alerts (#479). Without this
-- index, that reads the whole notification table.

-- CreateIndex
CREATE INDEX "Notification_unread_reports_idx" ON "Notification"("communityId", "type") WHERE (NOT "isRead" AND type IN ('REPORTS', 'URGENT_REPORT'));
