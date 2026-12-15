-- Search comments (#127). Same language-neutral matching as posts (#123):
-- the `aresocial_search` configuration, no stemming, accents ignored.
-- Comment."searchVector" existed since the init migration, but nothing
-- filled it.

CREATE OR REPLACE FUNCTION comment_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW."searchVector" := to_tsvector('public.aresocial_search', coalesce(NEW."body", ''));
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

-- Only when the text changes, so votes and pins don't rebuild the vector.
CREATE TRIGGER comment_search_vector_trigger
BEFORE INSERT OR UPDATE OF "body" ON "Comment"
FOR EACH ROW EXECUTE FUNCTION comment_search_vector_update();

-- Fill existing comments.
UPDATE "Comment" SET "searchVector" = to_tsvector('public.aresocial_search', coalesce("body", ''));

CREATE INDEX "comment_search_idx" ON "Comment" USING GIN ("searchVector");
