-- Previews without spoilers (#418): `body` with each spoiler replaced by
-- "[spoiler]", or NULL when there is none.
ALTER TABLE "Post" ADD COLUMN "previewText" TEXT;
ALTER TABLE "Comment" ADD COLUMN "previewText" TEXT;

-- Hide existing spoilers right away. The whole preview becomes the marker
-- until scripts/fill-preview-text.ts works out the real text.
UPDATE "Post" SET "previewText" = '[spoiler]'
WHERE jsonb_path_exists("content", '$.**.marks[*] ? (@.type == "spoiler")');
UPDATE "Comment" SET "previewText" = '[spoiler]'
WHERE jsonb_path_exists("content", '$.**.marks[*] ? (@.type == "spoiler")');
