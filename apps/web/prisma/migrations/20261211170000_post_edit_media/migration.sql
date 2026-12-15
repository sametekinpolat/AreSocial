-- Editing a post's media (#104).
--
-- Photos removed in an edit are deleted rows, which the deletion trigger
-- turns into evidence; it now keeps their caption too. Each edit records the
-- link the post had before.

ALTER TABLE "PostEditHistory" ADD COLUMN "previousLinkUrl" TEXT;
ALTER TABLE "MediaEvidence" ADD COLUMN "caption" TEXT;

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
      "caption", "uploadedAt", "attachedAt"
    ) VALUES (
      OLD."id", OLD."userId", OLD."postId", OLD."commentId", OLD."purpose", OLD."access", OLD."location",
      OLD."variants", OLD."sha256", OLD."detectedMime", OLD."width", OLD."height", OLD."altText",
      OLD."caption", OLD."uploadedAt", OLD."attachedAt"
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
