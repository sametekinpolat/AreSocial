-- Storage lifecycle (#103): deleting a Media row, by any path, queues its
-- storage objects for deletion in the same transaction.
CREATE TYPE "MediaBucket" AS ENUM ('UPLOAD', 'MEDIA');

CREATE TABLE "MediaDeletion" (
    "id" BIGSERIAL NOT NULL,
    "bucket" "MediaBucket" NOT NULL,
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaDeletion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MediaDeletion_bucket_key_key" ON "MediaDeletion"("bucket", "key");
CREATE INDEX "MediaDeletion_createdAt_idx" ON "MediaDeletion"("createdAt");

-- Media.variants is {"<rendition>": {"key": "...", ...}, ...}; see
-- MediaVariants in src/lib/media/keys.ts.
CREATE FUNCTION "media_queue_object_deletion"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."sourceKey" <> '' THEN
    INSERT INTO "MediaDeletion" ("bucket", "key")
    VALUES ('UPLOAD'::"MediaBucket", OLD."sourceKey")
    ON CONFLICT DO NOTHING;
  END IF;

  IF jsonb_typeof(OLD."variants") = 'object' THEN
    INSERT INTO "MediaDeletion" ("bucket", "key")
    SELECT 'MEDIA'::"MediaBucket", v.value ->> 'key'
    FROM jsonb_each(OLD."variants") AS v
    WHERE jsonb_typeof(v.value) = 'object' AND COALESCE(v.value ->> 'key', '') <> ''
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN OLD;
END;
$$;

CREATE TRIGGER "Media_queue_object_deletion"
AFTER DELETE ON "Media"
FOR EACH ROW EXECUTE FUNCTION "media_queue_object_deletion"();
