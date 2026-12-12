-- Media access levels, private vault and deletion evidence (#103).
ALTER TYPE "MediaBucket" ADD VALUE 'VAULT';
CREATE TYPE "MediaAccess" AS ENUM ('PUBLIC', 'MODERATORS', 'ADMINS');

ALTER TABLE "Media"
  ADD COLUMN "access" "MediaAccess" NOT NULL DEFAULT 'PUBLIC',
  ADD COLUMN "location" "MediaBucket" NOT NULL DEFAULT 'MEDIA';
CREATE INDEX "Media_access_location_idx" ON "Media"("access", "location");

CREATE TABLE "MediaEvidence" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "postId" UUID,
    "commentId" UUID,
    "purpose" "MediaPurpose" NOT NULL,
    "access" "MediaAccess" NOT NULL,
    "location" "MediaBucket" NOT NULL,
    "variants" JSONB,
    "sha256" TEXT,
    "detectedMime" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "altText" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL,
    "attachedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),
    "legalHold" BOOLEAN NOT NULL DEFAULT false,
    "legalHoldReason" TEXT,

    CONSTRAINT "MediaEvidence_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MediaEvidence_archivedAt_idx" ON "MediaEvidence"("archivedAt");
CREATE INDEX "MediaEvidence_deletedAt_idx" ON "MediaEvidence"("deletedAt");
CREATE INDEX "MediaEvidence_userId_idx" ON "MediaEvidence"("userId");
CREATE INDEX "MediaEvidence_sha256_idx" ON "MediaEvidence"("sha256");

CREATE TABLE "DeletedAccount" (
    "id" UUID NOT NULL,
    "username" TEXT,
    "email" TEXT,
    "name" TEXT,
    "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "legalHold" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "DeletedAccount_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DeletedAccount_deletedAt_idx" ON "DeletedAccount"("deletedAt");

-- Media delete: the source upload is always queued for deletion. A row that
-- was put to use becomes evidence (its renditions move to the vault and are
-- kept); anything else has its renditions queued for deletion from wherever
-- they are.
CREATE OR REPLACE FUNCTION "media_queue_object_deletion"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."sourceKey" <> '' THEN
    INSERT INTO "MediaDeletion" ("bucket", "key")
    VALUES ('UPLOAD'::"MediaBucket", OLD."sourceKey")
    ON CONFLICT DO NOTHING;
  END IF;

  IF OLD."attachedAt" IS NOT NULL AND OLD."status" = 'READY' THEN
    INSERT INTO "MediaEvidence" (
      "id", "userId", "postId", "commentId", "purpose", "access", "location",
      "variants", "sha256", "detectedMime", "width", "height", "altText",
      "uploadedAt", "attachedAt"
    ) VALUES (
      OLD."id", OLD."userId", OLD."postId", OLD."commentId", OLD."purpose", OLD."access", OLD."location",
      OLD."variants", OLD."sha256", OLD."detectedMime", OLD."width", OLD."height", OLD."altText",
      OLD."uploadedAt", OLD."attachedAt"
    )
    ON CONFLICT ("id") DO NOTHING;
  ELSIF jsonb_typeof(OLD."variants") = 'object' THEN
    INSERT INTO "MediaDeletion" ("bucket", "key")
    SELECT OLD."location", v.value ->> 'key'
    FROM jsonb_each(OLD."variants") AS v
    WHERE jsonb_typeof(v.value) = 'object' AND COALESCE(v.value ->> 'key', '') <> ''
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN OLD;
END;
$$;

-- User delete: remember who the account was, before cascades remove it.
CREATE FUNCTION "user_record_deleted_account"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "DeletedAccount" ("id", "username", "email", "name")
  VALUES (OLD."id", OLD."username", OLD."email", OLD."name")
  ON CONFLICT ("id") DO NOTHING;
  RETURN OLD;
END;
$$;

CREATE TRIGGER "User_record_deleted_account"
BEFORE DELETE ON "User"
FOR EACH ROW EXECUTE FUNCTION "user_record_deleted_account"();
