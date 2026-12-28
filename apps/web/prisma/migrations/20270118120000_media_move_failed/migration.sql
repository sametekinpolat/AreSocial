-- When an item's last move between the buckets failed (#476), so it is tried
-- after the others. Null: never failed, or moved since.
ALTER TABLE "Media" ADD COLUMN "moveFailedAt" TIMESTAMP(3);
ALTER TABLE "MediaEvidence" ADD COLUMN "moveFailedAt" TIMESTAMP(3);
