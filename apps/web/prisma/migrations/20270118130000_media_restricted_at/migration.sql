-- When a photo was hidden, so that hidden photos expire too (#455), and the
-- uploaded size of deleted ones, so that a day's uploads can still be counted.
ALTER TABLE "Media" ADD COLUMN "restrictedAt" TIMESTAMP(3);
ALTER TABLE "MediaEvidence" ADD COLUMN "declaredSize" INTEGER;
CREATE INDEX "Media_restrictedAt_idx" ON "Media"("restrictedAt");

-- A trigger, so that every way of hiding a photo is covered, also by the
-- version of the site that is still running during the deploy. Stricter
-- hiding later (MODERATORS to ADMINS) keeps the first date.
CREATE FUNCTION "media_set_restricted_at"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."access" = 'PUBLIC' THEN
    NEW."restrictedAt" := NULL;
  ELSE
    NEW."restrictedAt" := COALESCE(NEW."restrictedAt", CURRENT_TIMESTAMP);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "Media_set_restricted_at"
BEFORE INSERT OR UPDATE OF "access" ON "Media"
FOR EACH ROW EXECUTE FUNCTION "media_set_restricted_at"();

-- Photos hidden before this: their real date isn't stored, so their retention
-- period starts now. They can stay longer than they should, never shorter.
UPDATE "Media" SET "restrictedAt" = CURRENT_TIMESTAMP WHERE "access" <> 'PUBLIC';

-- As in 20261211170000_post_edit_media, except that evidence:
--   - counts from the day the photo was hidden, not for a second full period;
--   - counts as archived when its files are in the vault already;
--   - keeps the uploaded size.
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
      "caption", "uploadedAt", "attachedAt", "declaredSize",
      "deletedAt", "archivedAt"
    ) VALUES (
      OLD."id", OLD."userId", OLD."postId", OLD."commentId", OLD."purpose", OLD."access", OLD."location",
      OLD."variants", OLD."sha256", OLD."detectedMime", OLD."width", OLD."height", OLD."altText",
      OLD."caption", OLD."uploadedAt", OLD."attachedAt", OLD."declaredSize",
      COALESCE(OLD."restrictedAt", CURRENT_TIMESTAMP),
      CASE WHEN OLD."location" = 'VAULT' THEN CURRENT_TIMESTAMP END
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
