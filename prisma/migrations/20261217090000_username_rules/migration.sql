-- #140: usernames are lowercase a–z, 0–9 and _, and unique ignoring case.
-- Community names are unique ignoring case too, but keep the case they were
-- typed in. Both columns become citext, so lookups ignore case as well.
--
-- Existing accounts are never renamed for good: an account whose username
-- breaks the rules is flagged with "mustChooseUsername" and picks a new name
-- at its next request (see auth.config.ts). Reserved names only apply to new
-- names: existing holders keep them.

CREATE EXTENSION IF NOT EXISTS citext;

ALTER TABLE "User" ADD COLUMN "mustChooseUsername" BOOLEAN NOT NULL DEFAULT false;

-- ─── Users ──────────────────────────────────────────────────────────────────

-- 1. Case clashes ("Ayse_K" and "ayse_k"): the oldest account keeps the name,
--    the others get a unique placeholder until they choose a new one.
WITH ranked AS (
  SELECT "id",
         row_number() OVER (PARTITION BY lower("username") ORDER BY "createdAt", "id") AS n
  FROM "User"
  WHERE "username" IS NOT NULL
)
UPDATE "User" u
SET "username" = 'renamed_' || substr(replace(u."id"::text, '-', ''), 1, 16),
    "mustChooseUsername" = true
FROM ranked r
WHERE u."id" = r."id" AND r.n > 1;

-- 2. Names that are valid apart from capitals are simply lowercased: the
--    handle reads the same, and no other account has it after step 1.
UPDATE "User"
SET "username" = lower("username")
WHERE "username" IS NOT NULL
  AND "username" <> lower("username")
  AND lower("username") ~ '^[a-z0-9_]{2,30}$';

-- 3. Everything else that breaks the rules must choose a new name.
UPDATE "User"
SET "mustChooseUsername" = true
WHERE "username" IS NOT NULL
  AND "username" !~ '^[a-z0-9_]{2,30}$';

-- ─── Communities ────────────────────────────────────────────────────────────

-- Case clashes: the oldest keeps the name, the others get a short suffix
-- (still within 21 characters and the community name rules).
WITH ranked AS (
  SELECT "id",
         row_number() OVER (PARTITION BY lower("name") ORDER BY "createdAt", "id") AS n
  FROM "Community"
)
UPDATE "Community" c
SET "name" = left(c."name", 14) || '_' || substr(md5(c."id"::text), 1, 6)
FROM ranked r
WHERE c."id" = r."id" AND r.n > 1;

-- ─── citext ─────────────────────────────────────────────────────────────────

-- The search triggers list these columns, which blocks a type change: drop
-- them, change the type, and create them again (same definitions as in
-- 20261215090000_search).
DROP TRIGGER IF EXISTS user_search_text_trigger ON "User";
DROP TRIGGER IF EXISTS community_search_text_trigger ON "Community";

ALTER TABLE "User" ALTER COLUMN "username" SET DATA TYPE CITEXT;
ALTER TABLE "Community" ALTER COLUMN "name" SET DATA TYPE CITEXT;

CREATE TRIGGER community_search_text_trigger
BEFORE INSERT OR UPDATE OF "name", "description" ON "Community"
FOR EACH ROW EXECUTE FUNCTION community_search_text_update();

CREATE TRIGGER user_search_text_trigger
BEFORE INSERT OR UPDATE OF "username", "name" ON "User"
FOR EACH ROW EXECUTE FUNCTION user_search_text_update();

-- Step 2 changed usernames while the trigger was in place, so searchText is
-- already current.
