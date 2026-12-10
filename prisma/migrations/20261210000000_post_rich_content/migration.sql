-- Rich text post body (editor JSON). `body` keeps the derived plain text.
ALTER TABLE "Post" ADD COLUMN "content" JSONB;
