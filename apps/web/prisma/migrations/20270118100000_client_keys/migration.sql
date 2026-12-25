-- Safe retries (#369): a key from the writer's device, one per draft. Sending
-- the same draft again finds the first row instead of creating a second one.
-- Existing rows and older app versions have none, and NULLs never collide.
ALTER TABLE "Post" ADD COLUMN "clientKey" UUID;
ALTER TABLE "Comment" ADD COLUMN "clientKey" UUID;
ALTER TABLE "Message" ADD COLUMN "clientKey" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "Post_userId_clientKey_key" ON "Post"("userId", "clientKey");
CREATE UNIQUE INDEX "Comment_userId_clientKey_key" ON "Comment"("userId", "clientKey");
CREATE UNIQUE INDEX "Message_senderId_clientKey_key" ON "Message"("senderId", "clientKey");
