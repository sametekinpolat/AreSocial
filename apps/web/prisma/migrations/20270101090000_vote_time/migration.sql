-- When a vote was cast, for the data export (#318). Existing votes stay null:
-- adding the column with its default would stamp them all with today.
ALTER TABLE "PostVote" ADD COLUMN "votedAt" TIMESTAMP(3);
ALTER TABLE "PostVote" ALTER COLUMN "votedAt" SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "CommentVote" ADD COLUMN "votedAt" TIMESTAMP(3);
ALTER TABLE "CommentVote" ALTER COLUMN "votedAt" SET DEFAULT CURRENT_TIMESTAMP;
