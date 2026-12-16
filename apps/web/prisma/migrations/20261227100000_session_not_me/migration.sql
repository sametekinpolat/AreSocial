-- #266: "This wasn't me" links in new sign-in emails.
ALTER TYPE "SessionEnd" ADD VALUE 'NOT_ME';

ALTER TABLE "WebSession" ADD COLUMN "notMeTokenHash" TEXT, ADD COLUMN "notMeExpiresAt" TIMESTAMP(3);
ALTER TABLE "MobileSession" ADD COLUMN "notMeTokenHash" TEXT, ADD COLUMN "notMeExpiresAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "WebSession_notMeTokenHash_key" ON "WebSession"("notMeTokenHash");
CREATE UNIQUE INDEX "MobileSession_notMeTokenHash_key" ON "MobileSession"("notMeTokenHash");
