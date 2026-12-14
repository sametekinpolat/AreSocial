-- Community member and post counts as columns (#207). The directory,
-- community header, post sidebar and profiles used to run COUNT(*) per
-- community on every view.
--
-- Triggers keep them right for every write path (joins, leaves, invites,
-- cascades when a user is deleted, posts created, removed by a moderator,
-- deleted, restored), so no service has to remember to update them.
-- `postCount` counts visible posts only: published and not deleted.

ALTER TABLE "Community" ADD COLUMN "memberCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Community" ADD COLUMN "postCount" INTEGER NOT NULL DEFAULT 0;

-- ─── Members ────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION community_member_count_update() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE "Community" SET "memberCount" = "memberCount" + 1 WHERE "id" = NEW."communityId";
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE "Community" SET "memberCount" = "memberCount" - 1 WHERE "id" = OLD."communityId";
  ELSIF NEW."communityId" IS DISTINCT FROM OLD."communityId" THEN
    UPDATE "Community" SET "memberCount" = "memberCount" - 1 WHERE "id" = OLD."communityId";
    UPDATE "Community" SET "memberCount" = "memberCount" + 1 WHERE "id" = NEW."communityId";
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER community_member_count_trigger
AFTER INSERT OR DELETE OR UPDATE OF "communityId" ON "CommunityMember"
FOR EACH ROW EXECUTE FUNCTION community_member_count_update();

-- ─── Visible posts ──────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION community_post_count_update() RETURNS trigger AS $$
DECLARE
  was_visible boolean := TG_OP <> 'INSERT' AND OLD."status" = 'PUBLISHED' AND NOT OLD."isDeleted";
  is_visible  boolean := TG_OP <> 'DELETE' AND NEW."status" = 'PUBLISHED' AND NOT NEW."isDeleted";
BEGIN
  IF was_visible AND (NOT is_visible OR NEW."communityId" IS DISTINCT FROM OLD."communityId") THEN
    UPDATE "Community" SET "postCount" = "postCount" - 1 WHERE "id" = OLD."communityId";
  END IF;
  IF is_visible AND (NOT was_visible OR NEW."communityId" IS DISTINCT FROM OLD."communityId") THEN
    UPDATE "Community" SET "postCount" = "postCount" + 1 WHERE "id" = NEW."communityId";
  END IF;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER community_post_count_trigger
AFTER INSERT OR DELETE OR UPDATE OF "status", "isDeleted", "communityId" ON "Post"
FOR EACH ROW EXECUTE FUNCTION community_post_count_update();

-- ─── Backfill ───────────────────────────────────────────────────────────────

UPDATE "Community" AS c SET
  "memberCount" = (SELECT count(*) FROM "CommunityMember" m WHERE m."communityId" = c."id"),
  "postCount" = (
    SELECT count(*) FROM "Post" p
    WHERE p."communityId" = c."id" AND p."status" = 'PUBLISHED' AND NOT p."isDeleted"
  );

-- ─── Directory orders ───────────────────────────────────────────────────────

CREATE INDEX "Community_createdAt_id_idx" ON "Community"("createdAt" DESC, "id" DESC);
CREATE INDEX "Community_memberCount_id_idx" ON "Community"("memberCount" DESC, "id" DESC);
