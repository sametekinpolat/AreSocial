-- Comments get the compact editor's document (#156). `body` stays and holds
-- the plain text derived from it; older comments keep their Markdown body.
ALTER TABLE "Comment" ADD COLUMN "content" JSONB;
ALTER TABLE "CommentEditHistory" ADD COLUMN "previousContent" JSONB;
