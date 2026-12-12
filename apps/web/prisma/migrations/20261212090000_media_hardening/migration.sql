-- Media hardening (#102): storage quota, blocked file hashes.

ALTER TABLE "Media" ADD COLUMN "storedBytes" INTEGER;

-- Backfill from the renditions already stored.
UPDATE "Media" m
SET "storedBytes" = s.total
FROM (
  SELECT "id", SUM((v.value ->> 'bytes')::bigint)::int AS total
  FROM "Media", jsonb_each("variants") AS v
  WHERE jsonb_typeof("variants") = 'object'
  GROUP BY "id"
) s
WHERE m."id" = s."id";

CREATE INDEX "Media_sha256_idx" ON "Media"("sha256");
CREATE INDEX "Media_userId_uploadedAt_idx" ON "Media"("userId", "uploadedAt");

CREATE TABLE "BlockedMediaHash" (
    "sha256" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "blockedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlockedMediaHash_pkey" PRIMARY KEY ("sha256")
);
