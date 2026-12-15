-- Account deletion requests (#144): a 30-day grace period before the final deletion.
ALTER TYPE "ModActionType" ADD VALUE 'GLOBAL_MODERATOR_STEP_DOWN';
ALTER TYPE "MobileSessionEnd" ADD VALUE 'ACCOUNT_DELETION';

ALTER TABLE "User" ADD COLUMN "deletionScheduledAt" TIMESTAMP(3),
ADD COLUMN "deletionRemovesContent" BOOLEAN NOT NULL DEFAULT false;

-- The daily final-deletion job looks up accounts whose time has come.
CREATE INDEX "User_deletionScheduledAt_idx" ON "User"("deletionScheduledAt") WHERE "deletionScheduledAt" IS NOT NULL;
