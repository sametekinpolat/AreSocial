-- A post's edit history keeps its formatting too, like comments do (#434).
-- Earlier edits keep only their plain text.
ALTER TABLE "PostEditHistory" ADD COLUMN "previousContent" JSONB;
