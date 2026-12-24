-- A community the global moderators closed stays closed until they reopen it (#408).
-- Communities already closed count as closed by their owner.
ALTER TABLE "Community" ADD COLUMN "closedByPlatform" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "platformCloseReason" TEXT;
