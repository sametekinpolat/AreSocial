-- Search (#123): matching that works in any language.
--
-- No stemming: a word matches whole or by its beginning, and accents are
-- ignored ("ogrenci" finds "öğrenci", "isik" finds "Işık"). Language-aware
-- stemming is held for later (#128).
--
-- Accents are removed before lowercasing, so "İstanbul" becomes "Istanbul"
-- and then "istanbul" whatever the database locale does with the Turkish i.
-- Note: the text-search parser needs a UTF-8 LC_CTYPE (not "C") to treat
-- letters outside ASCII (Turkish, Cyrillic, Arabic…) as parts of words.

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- unaccent() is only STABLE (it looks up its dictionary through search_path).
-- Naming the dictionary makes this safe to declare IMMUTABLE, which indexes
-- and generated values need.
CREATE OR REPLACE FUNCTION search_normalize(input text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $$
  SELECT lower(regexp_replace(public.unaccent('public.unaccent'::regdictionary, input), '\s+', ' ', 'g'))
$$;

-- "simple" (lowercase, no stemming) with accents removed first.
CREATE TEXT SEARCH CONFIGURATION public.aresocial_search (COPY = pg_catalog.simple);
ALTER TEXT SEARCH CONFIGURATION public.aresocial_search
  ALTER MAPPING FOR asciiword, asciihword, hword_asciipart, word, hword, hword_part, numword, numhword, hword_numpart
  WITH public.unaccent, pg_catalog.simple;

-- ─── Posts ──────────────────────────────────────────────────────────────────
-- The vector existed (init migration) with English stemming. Rebuild it with
-- the new configuration, and only when the text changes: the old trigger also
-- ran on every vote.

CREATE OR REPLACE FUNCTION post_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW."searchVector" :=
    setweight(to_tsvector('public.aresocial_search', coalesce(NEW."title", '')), 'A') ||
    setweight(to_tsvector('public.aresocial_search', coalesce(NEW."body", '')), 'B');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS post_search_vector_trigger ON "Post";
CREATE TRIGGER post_search_vector_trigger
BEFORE INSERT OR UPDATE OF "title", "body" ON "Post"
FOR EACH ROW EXECUTE FUNCTION post_search_vector_update();

UPDATE "Post" SET "searchVector" =
  setweight(to_tsvector('public.aresocial_search', coalesce("title", '')), 'A') ||
  setweight(to_tsvector('public.aresocial_search', coalesce("body", '')), 'B');

-- A later Prisma migration dropped the index the init migration made; the
-- schema now declares it, so it stays.
CREATE INDEX "post_search_idx" ON "Post" USING GIN ("searchVector");

-- ─── Communities and users: normalised text with trigram indexes ────────────
-- Short names suit trigram matching: substrings and small typos.

ALTER TABLE "Community" ADD COLUMN "searchText" text;
ALTER TABLE "User" ADD COLUMN "searchText" text;

CREATE OR REPLACE FUNCTION community_search_text_update() RETURNS trigger AS $$
BEGIN
  NEW."searchText" := search_normalize(NEW."name" || ' ' || coalesce(NEW."description", ''));
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER community_search_text_trigger
BEFORE INSERT OR UPDATE OF "name", "description" ON "Community"
FOR EACH ROW EXECUTE FUNCTION community_search_text_update();

-- Email is never searchable.
CREATE OR REPLACE FUNCTION user_search_text_update() RETURNS trigger AS $$
BEGIN
  NEW."searchText" := search_normalize(coalesce(NEW."username", '') || ' ' || coalesce(NEW."name", ''));
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER user_search_text_trigger
BEFORE INSERT OR UPDATE OF "username", "name" ON "User"
FOR EACH ROW EXECUTE FUNCTION user_search_text_update();

UPDATE "Community" SET "searchText" = search_normalize("name" || ' ' || coalesce("description", ''));
UPDATE "User" SET "searchText" = search_normalize(coalesce("username", '') || ' ' || coalesce("name", ''));

CREATE INDEX "community_search_trgm_idx" ON "Community" USING GIN ("searchText" gin_trgm_ops);
CREATE INDEX "user_search_trgm_idx" ON "User" USING GIN ("searchText" gin_trgm_ops);
